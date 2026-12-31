from datetime import date, datetime
from typing import Annotated
from uuid import uuid4

from sqlalchemy import (
    JSON,
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


def uid() -> str:
    return uuid4().hex


Id = Annotated[str, mapped_column(String(32), primary_key=True, default=uid)]
Slug = Annotated[str, mapped_column(String(80), primary_key=True)]
Time = Annotated[datetime, mapped_column(DateTime(timezone=True))]
Created = Annotated[datetime, mapped_column(DateTime(timezone=True), server_default=func.now())]
Owner = Annotated[str, mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)]
UserKey = Annotated[
    str, mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
]
LessonKey = Annotated[
    str, mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"), primary_key=True)
]


class User(Base):
    __tablename__ = "users"
    id: Mapped[Id]
    email: Mapped[str] = mapped_column(String(254), unique=True)
    name: Mapped[str] = mapped_column(String(60))
    password_hash: Mapped[str | None]
    firebase_uid: Mapped[str | None] = mapped_column(String(128), unique=True)
    firebase_password_time: Mapped[int | None] = mapped_column(BigInteger)
    verified: Mapped[bool] = mapped_column(default=False)
    disabled: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[Created]


class Profile(Base):
    __tablename__ = "user_profiles"
    user_id: Mapped[UserKey]
    path_id: Mapped[str] = mapped_column(ForeignKey("learning_paths.id"))
    experience: Mapped[str]
    networking: Mapped[str]
    programming: Mapped[str]
    linux: Mapped[str]
    interest: Mapped[str]
    job: Mapped[str]
    hours: Mapped[int]
    goal: Mapped[str]
    placement: Mapped[int | None]
    __table_args__ = (CheckConstraint("hours BETWEEN 1 AND 40"),)


class WorkspacePreference(Base):
    __tablename__ = "workspace_preferences"
    user_id: Mapped[UserKey]
    widgets: Mapped[list[str]] = mapped_column(JSON)
    start_tab: Mapped[str] = mapped_column(String(16))
    calendar_view: Mapped[str] = mapped_column(String(8))
    revision: Mapped[int]
    __table_args__ = (
        CheckConstraint("revision > 0"),
        CheckConstraint("start_tab IN ('path', 'bookmarks', 'recent')"),
        CheckConstraint("calendar_view IN ('week', 'month')"),
    )


class Role(Base):
    __tablename__ = "roles"
    id: Mapped[Slug]


class Permission(Base):
    __tablename__ = "permissions"
    id: Mapped[Slug]


class UserRole(Base):
    __tablename__ = "user_roles"
    user_id: Mapped[UserKey]
    role_id: Mapped[str] = mapped_column(ForeignKey("roles.id"), primary_key=True)


class RolePermission(Base):
    __tablename__ = "role_permissions"
    role_id: Mapped[str] = mapped_column(ForeignKey("roles.id"), primary_key=True)
    permission_id: Mapped[str] = mapped_column(ForeignKey("permissions.id"), primary_key=True)


class LoginSession(Base):
    __tablename__ = "sessions"
    id: Mapped[Id]
    user_id: Mapped[Owner]
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    device: Mapped[str]
    created_at: Mapped[Created]
    expires_at: Mapped[Time] = mapped_column(index=True)


class EmailToken(Base):
    __tablename__ = "email_tokens"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[Owner]
    purpose: Mapped[str]
    expires_at: Mapped[Time] = mapped_column(index=True)
    __table_args__ = (UniqueConstraint("user_id", "purpose"),)


class Organization(Base):
    __tablename__ = "organizations"
    id: Mapped[Id]
    name: Mapped[str]
    created_at: Mapped[Created]


class Inquiry(Base):
    __tablename__ = "inquiries"
    id: Mapped[Id]
    email: Mapped[str] = mapped_column(String(254))
    category: Mapped[str]
    message: Mapped[str]
    created_at: Mapped[Created] = mapped_column(index=True)


class Member(Base):
    __tablename__ = "organization_members"
    organization_id: Mapped[str] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[UserKey]
    role: Mapped[str]


class Audit(Base):
    __tablename__ = "audit_logs"
    id: Mapped[Id]
    user_id: Mapped[str | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    action: Mapped[str]
    subject: Mapped[str | None]
    created_at: Mapped[Created] = mapped_column(index=True)


class RateLimit(Base):
    __tablename__ = "rate_limits"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    expiration: Mapped[int] = mapped_column(BigInteger, index=True)
    hits: Mapped[int]


class Pathway(Base):
    __tablename__ = "learning_paths"
    id: Mapped[Slug]
    title: Mapped[str]
    description: Mapped[str]
    role: Mapped[str]
    position: Mapped[int]


class Course(Base):
    __tablename__ = "courses"
    id: Mapped[Slug]
    title: Mapped[str]
    level: Mapped[int]


class Module(Base):
    __tablename__ = "modules"
    id: Mapped[Slug]
    course_id: Mapped[str] = mapped_column(ForeignKey("courses.id"), index=True)
    title: Mapped[str]
    position: Mapped[int]
    __table_args__ = (UniqueConstraint("course_id", "position"),)


class PathModule(Base):
    __tablename__ = "learning_path_modules"
    path_id: Mapped[str] = mapped_column(ForeignKey("learning_paths.id"), primary_key=True)
    module_id: Mapped[str] = mapped_column(ForeignKey("modules.id"), primary_key=True)
    position: Mapped[int]
    __table_args__ = (UniqueConstraint("path_id", "position"),)


class Enrollment(Base):
    __tablename__ = "enrollments"
    user_id: Mapped[UserKey]
    path_id: Mapped[str] = mapped_column(ForeignKey("learning_paths.id"), primary_key=True)
    created_at: Mapped[Created]


class Lesson(Base):
    __tablename__ = "lessons"
    id: Mapped[Slug]
    module_id: Mapped[str] = mapped_column(ForeignKey("modules.id"), index=True)
    title: Mapped[str]
    position: Mapped[int]
    version: Mapped[int]
    minutes: Mapped[int]
    published: Mapped[bool]
    __table_args__ = (UniqueConstraint("module_id", "position"), CheckConstraint("minutes > 0"))


class LessonVersion(Base):
    __tablename__ = "lesson_versions"
    lesson_id: Mapped[LessonKey]
    version: Mapped[int] = mapped_column(primary_key=True)
    content: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[Created]


class Quiz(Base):
    __tablename__ = "quizzes"
    id: Mapped[str] = mapped_column(ForeignKey("lessons.id"), primary_key=True)


class Question(Base):
    __tablename__ = "questions"
    id: Mapped[Slug]
    quiz_id: Mapped[str] = mapped_column(ForeignKey("quizzes.id"), index=True)
    prompt: Mapped[str]
    hint: Mapped[str]


class Option(Base):
    __tablename__ = "question_options"
    id: Mapped[Slug]
    question_id: Mapped[str] = mapped_column(ForeignKey("questions.id"), index=True)
    label: Mapped[str]
    correct: Mapped[bool]


class Attempt(Base):
    __tablename__ = "quiz_attempts"
    id: Mapped[Id]
    user_id: Mapped[Owner]
    quiz_id: Mapped[str] = mapped_column(ForeignKey("quizzes.id"), index=True)
    score: Mapped[int]
    total: Mapped[int]
    created_at: Mapped[Created]


class Answer(Base):
    __tablename__ = "quiz_responses"
    attempt_id: Mapped[str] = mapped_column(
        ForeignKey("quiz_attempts.id", ondelete="CASCADE"), primary_key=True
    )
    question_id: Mapped[str] = mapped_column(ForeignKey("questions.id"), primary_key=True)
    option_id: Mapped[str] = mapped_column(ForeignKey("question_options.id"))


class Progress(Base):
    __tablename__ = "lesson_progress"
    user_id: Mapped[UserKey]
    lesson_id: Mapped[LessonKey]
    step: Mapped[int] = mapped_column(default=0)
    simulation: Mapped[dict | None] = mapped_column(JSON)
    updated_at: Mapped[Created]
    completed_at: Mapped[Time | None]
    __table_args__ = (Index("ix_progress_recency", "user_id", "updated_at"),)


class PlannedLesson(Base):
    __tablename__ = "planned_lessons"
    user_id: Mapped[UserKey]
    lesson_id: Mapped[LessonKey]
    day: Mapped[date]
    updated_at: Mapped[Created]
    __table_args__ = (CheckConstraint("day BETWEEN DATE '2000-01-01' AND DATE '2100-12-31'"),)


class GameStar(Base):
    __tablename__ = "game_stars"
    user_id: Mapped[UserKey]
    lesson_id: Mapped[LessonKey]
    game: Mapped[str] = mapped_column(String(40), primary_key=True)
    created_at: Mapped[Created]


class Note(Base):
    __tablename__ = "student_notes"
    user_id: Mapped[UserKey]
    lesson_id: Mapped[LessonKey]
    body: Mapped[str]
    updated_at: Mapped[Created]


class Bookmark(Base):
    __tablename__ = "bookmarks"
    user_id: Mapped[UserKey]
    lesson_id: Mapped[LessonKey]
    created_at: Mapped[Created]


class MachineRun(Base):
    __tablename__ = "machine_runs"
    user_id: Mapped[UserKey]
    id: Mapped[str] = mapped_column(String(32), default=uid, unique=True)
    machine: Mapped[str] = mapped_column(String(32))
    seed: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[Time] = mapped_column(index=True)
    created_at: Mapped[Created]


class MachineSolve(Base):
    __tablename__ = "machine_solves"
    user_id: Mapped[UserKey]
    machine: Mapped[str] = mapped_column(String(32), primary_key=True)
    objective: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[Created]
    __table_args__ = (
        CheckConstraint("objective BETWEEN 1 AND 4", name="machine_solves_objective_check"),
    )


class MachineActivity(Base):
    __tablename__ = "machine_activity"
    user_id: Mapped[UserKey]
    machine: Mapped[str] = mapped_column(String(32), primary_key=True)
    starts: Mapped[int]
    submissions: Mapped[int]
    updated_at: Mapped[Created]
    __table_args__ = (CheckConstraint("starts >= 0 AND submissions >= 0"),)
