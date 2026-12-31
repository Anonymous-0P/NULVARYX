from datetime import UTC, date, datetime, time
from re import fullmatch

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, func, select

from .models import Audit, Lesson, LessonVersion, LoginSession, Progress, User, UserRole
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


class AuditSearch(Input):
    page: int = Field(default=1, ge=1, le=10000, strict=True)
    action: str | None = Field(default=None, pattern=r"^[a-z0-9.-]+$", max_length=80)
    actor_id: str | None = Field(default=None, pattern=r"^[a-f0-9]{32}$")
    subject: str | None = Field(default=None, pattern=r"^[a-zA-Z0-9_-]+$", max_length=80)
    start: date | None = None
    end: date | None = None

    @field_validator("start", "end", mode="before")
    @classmethod
    def calendar_day(cls, value: object) -> object:
        # Pydantic also accepts numeric timestamps by default.
        if value is not None and (
            not isinstance(value, str) or not fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value)
        ):
            raise ValueError("Expected YYYY-MM-DD.")
        return value


class AuditPage(BaseModel):
    items: list[Event]
    has_next: bool
    actions: list[str]


class Revision(BaseModel):
    version: int
    created_at: datetime
    sections: int
    visual: str | None
    previous: int | None
    changes: list[str]


class LessonHistory(BaseModel):
    id: str
    title: str
    published: bool
    version: int
    revisions: list[Revision]


class HistoryPage(BaseModel):
    items: list[LessonHistory]
    total: int


@router.get("/lessons/history")
def history(
    user: Admin, db: DB, q: str = Query("", max_length=80), page: int = Query(1, ge=1, le=10000)
) -> HistoryPage:
    """Show stored revision metadata only. Keep authored bodies and grading data private."""
    condition = Lesson.title.icontains(q, autoescape=True) | Lesson.id.icontains(
        q, autoescape=True
    )
    lessons = db.scalars(
        select(Lesson)
        .where(condition)
        .order_by(Lesson.title, Lesson.id)
        .offset((page - 1) * 10)
        .limit(10)
    ).all()
    items = {
        row.id: LessonHistory(
            id=row.id, title=row.title, published=row.published, version=row.version, revisions=[]
        )
        for row in lessons
    }
    fields = (
        "objective",
        "prerequisite",
        "sections",
        "practice",
        "hint",
        "terms",
        "reference",
        "visual",
    )
    previous: LessonVersion | None = None
    for row in db.scalars(
        select(LessonVersion)
        .where(LessonVersion.lesson_id.in_(items.keys()))
        .order_by(LessonVersion.lesson_id, LessonVersion.version)
    ):
        prior = previous if previous and row.lesson_id == previous.lesson_id else None
        content = row.content
        items[row.lesson_id].revisions.append(
            Revision(
                version=row.version,
                created_at=row.created_at,
                sections=len(content.get("sections", [])),
                visual=content.get("visual") if content.get("visual") in ("tcp", "dns") else None,
                previous=prior.version if prior else None,
                changes=[
                    field
                    for field in fields
                    if prior and prior.content.get(field) != content.get(field)
                ],
            )
        )
        previous = row
    for item in items.values():
        item.revisions.reverse()
    return HistoryPage(
        items=list(items.values()),
        total=db.scalar(select(func.count(Lesson.id)).where(condition)) or 0,
    )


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
    return event_page(db, AuditSearch(page=page))[0]


def event_page(db: DB, filters: AuditSearch) -> tuple[list[Event], bool]:
    if filters.start and filters.end and filters.start > filters.end:
        raise HTTPException(422, "Choose an end date on or after the start date.")
    query = select(Audit)
    if filters.actor_id:
        query = query.where(Audit.user_id == filters.actor_id)
    if filters.subject:
        query = query.where(Audit.subject == filters.subject)
    if filters.action:
        query = query.where(Audit.action == filters.action)
    if filters.start:
        query = query.where(Audit.created_at >= datetime.combine(filters.start, time.min, UTC))
    if filters.end:
        query = query.where(Audit.created_at <= datetime.combine(filters.end, time.max, UTC))
    rows = db.scalars(
        query.order_by(Audit.created_at.desc(), Audit.id)
        .offset((filters.page - 1) * 20)
        .limit(21)
    ).all()
    return (
        [Event.model_validate(row, from_attributes=True) for row in rows[:20]],
        len(rows) > 20 and filters.page < 10000,
    )


@router.post("/audit/search")
def search_audit(body: AuditSearch, user: Admin, db: DB) -> AuditPage:
    """Search by exact identifiers and inclusive UTC dates without putting IDs in URLs."""
    items, has_next = event_page(db, body)
    actions = db.scalars(select(Audit.action).distinct().order_by(Audit.action))
    return AuditPage(items=items, has_next=has_next, actions=list(actions))
