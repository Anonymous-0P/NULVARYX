"""Private lesson dates. Passing a check is the only source of completion."""

import re
from datetime import date, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from .education import lookup
from .models import Lesson, PlannedLesson, Progress, User, UserRole
from .security import DB, Input, Me, Message, now

router = APIRouter(prefix="/study-plan", tags=["Study plan"])


class TargetDay(Input):
    day: date = Field(
        ge=date(2000, 1, 1),
        le=date(2100, 12, 31),
        description="Calendar date (YYYY-MM-DD) from 2000-01-01 through 2100-12-31.",
    )

    @field_validator("day", mode="before")
    @classmethod
    def calendar_day(cls, value: object) -> str:
        # Disallow timestamp coercion and midnight datetimes.
        if not isinstance(value, str) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value):
            raise ValueError("Expected a calendar date.")
        return value


class PlanEntry(BaseModel):
    lesson_id: str
    day: date
    completed_at: datetime | None
    updated_at: datetime


class StudyPlan(BaseModel):
    items: list[PlanEntry]


def is_student(db: DB, user: Me) -> bool:
    return db.get(UserRole, (user.id, "student")) is not None


def require_student(db: DB, user: Me) -> User:
    if not is_student(db, user):
        raise HTTPException(403, "Student access required.")
    return user


Student = Annotated[User, Depends(require_student)]


@router.get("")
def study_plan(db: DB, user: Student) -> StudyPlan:
    rows = db.execute(
        select(PlannedLesson, Progress.completed_at)
        .join(Lesson, Lesson.id == PlannedLesson.lesson_id)
        .outerjoin(
            Progress,
            (Progress.user_id == PlannedLesson.user_id)
            & (Progress.lesson_id == PlannedLesson.lesson_id),
        )
        .where(PlannedLesson.user_id == user.id, Lesson.published.is_(True))
        .order_by(PlannedLesson.day, PlannedLesson.lesson_id)
    )
    return StudyPlan(
        items=[
            PlanEntry(
                lesson_id=entry.lesson_id,
                day=entry.day,
                completed_at=completed_at,
                updated_at=entry.updated_at,
            )
            for entry, completed_at in rows
        ]
    )


@router.put("/{lesson_id}")
def schedule(lesson_id: str, body: TargetDay, db: DB, user: Student) -> Message:
    lookup(db, lesson_id)
    db.execute(
        insert(PlannedLesson)
        .values(user_id=user.id, lesson_id=lesson_id, day=body.day)
        .on_conflict_do_update(
            index_elements=["user_id", "lesson_id"],
            set_={"day": body.day, "updated_at": now()},
            where=PlannedLesson.day != body.day,
        )
    )
    db.commit()
    return Message(message="Lesson scheduled.")


@router.delete("/{lesson_id}")
def unschedule(lesson_id: str, body: Input, db: DB, user: Student) -> Message:
    db.execute(
        delete(PlannedLesson).where(
            PlannedLesson.user_id == user.id, PlannedLesson.lesson_id == lesson_id
        )
    )
    db.commit()
    return Message(message="Lesson removed from your plan.")
