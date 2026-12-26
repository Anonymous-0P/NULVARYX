from datetime import datetime

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import delete, func, select

from .models import Audit, Lesson, LoginSession, Progress, User, UserRole
from .security import DB, Admin, Input, Message, audit, now, permission

router = APIRouter(prefix="/admin", tags=["Administration"])


class Overview(BaseModel):
    users: int
    sessions: int
    lessons: int
    completed: int


class Entry(BaseModel):
    id: str
    name: str
    email: str
    verified: bool
    disabled: bool
    roles: list[str]
    created_at: datetime


class Accounts(BaseModel):
    total: int
    items: list[Entry]


class Access(Input):
    disabled: bool


class Event(BaseModel):
    id: str
    action: str
    user_id: str | None
    subject: str | None
    created_at: datetime


@router.get("/overview")
def overview(user: Admin, db: DB) -> Overview:
    return Overview(
        users=db.scalar(select(func.count(User.id))) or 0,
        sessions=db.scalar(
            select(func.count(LoginSession.id)).where(LoginSession.expires_at > now())
        )
        or 0,
        lessons=db.scalar(select(func.count(Lesson.id)).where(Lesson.published.is_(True))) or 0,
        completed=db.scalar(select(func.count(Progress.completed_at))) or 0,
    )


@router.get("/users")
def accounts(
    user: Admin, db: DB, q: str = Query("", max_length=80), page: int = Query(1, ge=1, le=10000)
) -> Accounts:
    condition = User.email.icontains(q, autoescape=True) | User.name.icontains(q, autoescape=True)
    people = db.scalars(
        select(User)
        .where(condition)
        .order_by(User.created_at.desc(), User.id)
        .offset((page - 1) * 10)
        .limit(10)
    ).all()
    roles: dict[str, list[str]] = {u.id: [] for u in people}
    for r in db.scalars(select(UserRole).where(UserRole.user_id.in_(roles.keys()))):
        roles[r.user_id].append(r.role_id)
    return Accounts(
        total=db.scalar(select(func.count(User.id)).where(condition)) or 0,
        items=[
            Entry(
                id=u.id,
                name=u.name,
                email=u.email,
                verified=u.verified,
                disabled=u.disabled,
                roles=roles[u.id],
                created_at=u.created_at,
            )
            for u in people
        ],
    )


@router.patch("/users/{target}")
def access(target: str, body: Access, user: Admin, db: DB) -> Message:
    subject = db.get(User, target, with_for_update=True)
    if not subject:
        raise HTTPException(404, "Account not found.")
    if target == user.id or permission(db, target, "platform.manage"):
        raise HTTPException(403, "Administrator accounts are protected.")
    subject.disabled = body.disabled
    if body.disabled:
        db.execute(delete(LoginSession).where(LoginSession.user_id == target))
    audit(db, user.id, "access.disabled" if body.disabled else "access.enabled", target)
    db.commit()
    return Message(message="Access updated.")


@router.get("/audit")
def events(user: Admin, db: DB, page: int = Query(1, ge=1, le=10000)) -> list[Event]:
    return [
        Event.model_validate(e, from_attributes=True)
        for e in db.scalars(
            select(Audit)
            .order_by(Audit.created_at.desc(), Audit.id)
            .offset((page - 1) * 20)
            .limit(20)
        )
    ]
