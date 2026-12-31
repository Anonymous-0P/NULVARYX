"""Owner-only in-app reminders and completion updates, derived when requested."""

from datetime import UTC, date, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, StrictBool
from sqlalchemy import and_, literal, or_, select
from sqlalchemy.dialects.postgresql import insert

from .activity import badges_for
from .models import Lesson, PlannedLesson, Progress, User
from .notification_models import NotificationPreference, NotificationState
from .planner import is_student
from .security import DB, Input, Me, Message, digest, now

router = APIRouter(prefix="/notifications", tags=["Notifications"])
Kind = Literal["upcoming", "today", "overdue", "completed", "badge"]
Disposition = Literal["unread", "read", "archived"]


class NotificationPreferences(Input):
    reminders: StrictBool
    completions: StrictBool
    badges: StrictBool


class NotificationChange(Input):
    state: Disposition


class Notification(BaseModel):
    id: str
    lesson_id: str | None
    badge_id: str | None
    title: str
    kind: Kind
    day: date
    state: Disposition

    @property
    def source_key(self) -> str:
        if self.badge_id:
            return f"badge:{self.badge_id}"
        return f"lesson:{self.lesson_id}"


class NotificationCenter(BaseModel):
    items: list[Notification]
    preferences: NotificationPreferences
    unread: int


@router.get("")
def notification_center(db: DB, user: Me) -> NotificationCenter:
    choices = db.get(NotificationPreference, user.id)
    preferences = NotificationPreferences(
        reminders=choices.reminders if choices else True,
        completions=choices.completions if choices else True,
        badges=choices.badges if choices else True,
    )
    states = {
        row.event_id: row.state
        for row in db.scalars(
            select(NotificationState).where(NotificationState.user_id == user.id)
        )
    }
    items: list[Notification] = []

    def add(
        key: str,
        title: str,
        kind: Kind,
        day: date,
        revision: datetime,
    ) -> None:
        # A new target, due stage or first pass replaces the previous event.
        ident = digest(f"{user.id}/{key}/{kind}/{day}/{revision.isoformat()}")
        state = states.get(ident, "unread")
        if state != "deleted":
            items.append(
                Notification.model_validate(
                    {
                        "id": ident,
                        "lesson_id": key if kind != "badge" else None,
                        "badge_id": key if kind == "badge" else None,
                        "title": title,
                        "kind": kind,
                        "day": day,
                        "state": state,
                    }
                )
            )

    today = now().date()
    reminders = preferences.reminders and is_student(db, user)
    # A single projection keeps a concurrent first pass from appearing as both a
    # reminder and a completion in the same response or bulk update.
    query = (
        select(Lesson, PlannedLesson, Progress.completed_at)
        .outerjoin(
            PlannedLesson,
            and_(
                literal(reminders),
                PlannedLesson.user_id == user.id,
                PlannedLesson.lesson_id == Lesson.id,
            ),
        )
        .outerjoin(Progress, and_(Progress.user_id == user.id, Progress.lesson_id == Lesson.id))
        .where(
            Lesson.published.is_(True),
            or_(
                and_(
                    Progress.completed_at.is_(None),
                    PlannedLesson.day <= today + timedelta(days=7),
                ),
                and_(literal(preferences.completions), Progress.completed_at.is_not(None)),
            ),
        )
        .order_by(Progress.completed_at.desc().nulls_first(), PlannedLesson.day, Lesson.id)
    )
    for lesson, plan, completed in db.execute(query):
        kind: Kind
        revision: datetime
        if completed:
            kind = "completed"
            revision = completed.astimezone(UTC)
            day = revision.date()
        else:
            day = plan.day
            kind = "overdue" if day < today else "today" if day == today else "upcoming"
            revision = plan.updated_at.astimezone(UTC)
        add(lesson.id, lesson.title, kind, day, revision)
    if preferences.badges:
        for badge in badges_for(db, user.id):
            if badge.earned_at:
                at = badge.earned_at.astimezone(UTC)
                add(badge.id, badge.title, "badge", at.date(), at)
    return NotificationCenter(
        items=items,
        preferences=preferences,
        unread=sum(item.state == "unread" for item in items),
    )


def lock_owner(db: DB, user: Me) -> None:
    # Serialize mark-all with individual changes, including concurrent deletions.
    if not db.scalar(select(User.id).where(User.id == user.id).with_for_update()):
        raise HTTPException(401, "Sign in to continue.")


@router.put("/preferences")
def choose(body: NotificationPreferences, db: DB, user: Me) -> Message:
    lock_owner(db, user)
    values = body.model_dump()
    db.execute(
        insert(NotificationPreference)
        .values(user_id=user.id, **values)
        .on_conflict_do_update(index_elements=["user_id"], set_=values)
    )
    db.commit()
    return Message(message="Notification preferences saved.")


def store(
    db: DB, user: Me, items: list[Notification], state: Disposition | Literal["deleted"]
) -> None:
    if items:
        rows = [
            {
                "user_id": user.id,
                "source_key": item.source_key,
                "event_id": item.id,
                "state": state,
            }
            for item in items
        ]
        stmt = insert(NotificationState).values(rows)
        db.execute(
            stmt.on_conflict_do_update(
                index_elements=["user_id", "source_key"],
                set_={"state": state, "event_id": stmt.excluded.event_id},
            )
        )
    db.commit()


@router.post("/read-all")
def read_all(body: Input, db: DB, user: Me) -> Message:
    lock_owner(db, user)
    items = notification_center(db, user).items
    store(db, user, [item for item in items if item.state == "unread"], "read")
    return Message(message="All inbox notifications marked as read.")


def find(ident: str, db: DB, user: Me) -> Notification:
    lock_owner(db, user)
    for item in notification_center(db, user).items:
        if item.id == ident:
            return item
    raise HTTPException(404, "Notification unavailable. Refresh your inbox.")


@router.patch("/{ident}")
def update(ident: str, body: NotificationChange, db: DB, user: Me) -> Message:
    store(db, user, [find(ident, db, user)], body.state)
    return Message(message="Notification updated.")


@router.delete("/{ident}")
def remove(ident: str, body: Input, db: DB, user: Me) -> Message:
    store(db, user, [find(ident, db, user)], "deleted")
    return Message(message="Notification deleted.")
