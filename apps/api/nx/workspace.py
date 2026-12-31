"""Personal dashboard layout. Revision zero represents the unsaved defaults."""

from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import Field, field_validator
from sqlalchemy import select

from .models import User, WorkspacePreference
from .security import DB, Input, Me, audit

router = APIRouter(prefix="/users/me/workspace", tags=["Workspace"])
Widget = Literal["study", "games", "labs", "record", "activity", "skills"]


class Workspace(Input):
    widgets: list[Widget] = Field(min_length=1, max_length=6)
    start_tab: Literal["path", "bookmarks", "recent"]
    calendar_view: Literal["week", "month"]
    revision: int = Field(ge=0, le=2147483647, strict=True)

    @field_validator("widgets")
    @classmethod
    def unique(cls, widgets: list[Widget]) -> list[Widget]:
        if len(widgets) != len(set(widgets)):
            raise ValueError("Choose each widget once.")
        return widgets


@router.get("")
def workspace(db: DB, user: Me) -> Workspace:
    row = db.get(WorkspacePreference, user.id)
    if row is not None:
        return Workspace.model_validate(row, from_attributes=True)
    return Workspace(
        widgets=["study", "games", "labs", "record", "activity", "skills"],
        start_tab="path",
        calendar_view="week",
        revision=0,
    )


@router.put("")
def personalize(body: Workspace, db: DB, user: Me) -> Workspace:
    # Lock the owner even on the first save, when no preference row exists yet.
    owner = db.scalar(
        select(User.id).where(User.id == user.id, User.disabled.is_(False)).with_for_update()
    )
    if not owner:
        raise HTTPException(401, "Sign in again.")
    current = workspace(db, user)
    if body.revision != current.revision:
        raise HTTPException(409, "Your workspace changed in another tab. Load the latest layout.")
    if body == current:
        return current
    updated = body.model_copy(update={"revision": current.revision + 1})
    db.merge(WorkspacePreference(user_id=owner, **updated.model_dump()))
    audit(db, owner, "workspace.updated")
    db.commit()
    return updated
