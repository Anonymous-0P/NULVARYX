"""Explicit operator actions. Run from the repository root with apps/api on PYTHONPATH."""

import argparse
import json
import re
from time import time

from pydantic import Field, model_validator
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from .db import ROOT, SessionLocal
from .games import catalog as game_catalog
from .models import (
    Course,
    EmailToken,
    Lesson,
    LessonVersion,
    LoginSession,
    MachineRun,
    Module,
    Option,
    PathModule,
    Pathway,
    Permission,
    Question,
    Quiz,
    RateLimit,
    Role,
    RolePermission,
    User,
    UserRole,
)
from .schemas import Content
from .security import Input, audit, now


class Key(Input):
    prompt: str
    options: list[str] = Field(min_length=2)
    correct: int = Field(ge=0)
    hint: str

    @model_validator(mode="after")
    def valid(self):
        if (
            self.correct >= len(self.options)
            or len(set(self.options)) != len(self.options)
            or not self.prompt
            or not self.hint
        ):
            raise ValueError("Each question needs distinct options, one key and a hint")
        return self


class Article(Input):
    id: str = Field(pattern="^[a-z0-9-]{1,50}$")
    title: str
    minutes: int = Field(ge=1)
    version: int = Field(ge=1)
    content: Content
    questions: list[Key] = Field(min_length=2)


class SourceCourse(Input):
    id: str = Field(pattern=r"^[a-z0-9-]{1,80}$")
    title: str
    level: int = Field(ge=0)
    lessons: list[Article] = Field(min_length=1)


class SourcePath(Input):
    id: str = Field(pattern=r"^[a-z0-9-]{1,80}$")
    title: str
    description: str
    role: str
    modules: list[str] = Field(min_length=1)


class Catalog(Input):
    courses: list[SourceCourse] = Field(min_length=1)
    paths: list[SourcePath] = Field(min_length=1)


def plain(value: object) -> None:
    if isinstance(value, dict):
        for key, item in value.items():
            plain(key)
            plain(item)
    elif isinstance(value, list):
        for item in value:
            plain(item)
    elif isinstance(value, str) and (
        not value.strip()
        or re.search(r"<\s*(?:[a-zA-Z!/?]|>)|[\x00-\x08\x0b\x0c\x0e-\x1f]", value)
    ):
        raise ValueError("Expected nonempty plain text")


def review() -> Catalog:
    """Validate the operator's source files without printing private fields."""
    try:
        raw = json.loads((ROOT / "content/courses/catalog.json").read_text(encoding="utf8"))
        plain(raw)
        source = Catalog.model_validate(raw, strict=True)
        games = game_catalog()
        for entry in games.values():
            plain(entry.model_dump(mode="json"))
    except (ValueError, OSError, RecursionError):
        raise ValueError("Check the private catalog structure and plain text fields.") from None
    if len({course.id for course in source.courses}) != len(source.courses):
        raise ValueError("Duplicate course identifier")
    if len({path.id for path in source.paths}) != len(source.paths):
        raise ValueError("Duplicate path identifier")
    seen: set[str] = set()
    for course in source.courses:
        for article in course.lessons:
            key = article.id
            ref = article.content.reference.url
            if key in seen or ref.scheme != "https" or ref.username or ref.password:
                raise ValueError(f"Check identifier and HTTPS reference for {key}")
            seen.add(key)
            if key not in games:
                raise ValueError(f"Missing practice games for {key}")
            games[key].verify(article.version, [s.heading for s in article.content.sections])
    for path in source.paths:
        if len(set(path.modules)) != len(path.modules) or not set(path.modules) <= seen:
            raise ValueError(f"Check lesson references for {path.id}")
    if seen != {key for path in source.paths for key in path.modules}:
        raise ValueError("Each published lesson needs a learning path")
    return source


def publish(db: Session):
    catalog = review()
    for role in [
        "student",
        "instructor",
        "author",
        "lab-developer",
        "university-admin",
        "moderator",
        "operator",
        "platform-admin",
    ]:
        db.merge(Role(id=role))
    db.merge(Permission(id="platform.manage"))
    db.merge(Permission(id="machines.use"))
    db.flush()
    db.merge(RolePermission(role_id="platform-admin", permission_id="platform.manage"))
    db.merge(RolePermission(role_id="student", permission_id="machines.use"))
    db.execute(update(Lesson).values(published=False))
    for course in catalog.courses:
        db.merge(Course(**course.model_dump(exclude={"lessons"})))
        db.flush()
        for position, article in enumerate(course.lessons):
            key = article.id
            db.merge(Module(id=key, course_id=course.id, position=position, title=article.title))
            db.flush()
            db.merge(
                Lesson(
                    id=key,
                    title=article.title,
                    module_id=key,
                    position=0,
                    minutes=article.minutes,
                    version=article.version,
                    published=True,
                )
            )
            db.flush()
            content = article.content.model_dump(mode="json")
            previous = db.get(LessonVersion, (key, article.version))
            if previous and previous.content != content:
                raise ValueError(f"Increment {key}'s content version before publishing changes")
            if not previous:
                db.add(LessonVersion(lesson_id=key, version=article.version, content=content))
            existing = db.get(Quiz, key)
            if existing:
                prompts = db.scalars(
                    select(Question).where(Question.quiz_id == key).order_by(Question.id)
                ).all()
                keys = []
                for item in prompts:
                    choices = db.scalars(
                        select(Option).where(Option.question_id == item.id).order_by(Option.id)
                    ).all()
                    keys.append(
                        Key(
                            prompt=item.prompt,
                            hint=item.hint,
                            options=[o.label for o in choices],
                            correct=next(i for i, o in enumerate(choices) if o.correct),
                        )
                    )
                if keys != article.questions:
                    raise ValueError(
                        f"Use a new slug or reviewed migration for {key}'s assessment"
                    )
                continue
            db.add(Quiz(id=key))
            db.flush()
            for i, q in enumerate(article.questions):
                qid = f"{key}-{i:02}"
                db.add(Question(id=qid, quiz_id=key, prompt=q.prompt, hint=q.hint))
                db.flush()
                for j, option in enumerate(q.options):
                    db.add(
                        Option(
                            id=f"{qid}-{j:02}",
                            question_id=qid,
                            label=option,
                            correct=j == q.correct,
                        )
                    )
    for index, path in enumerate(catalog.paths):
        db.merge(Pathway(position=index, **path.model_dump(exclude={"modules"})))
        db.flush()
        db.execute(delete(PathModule).where(PathModule.path_id == path.id))
        for position, module in enumerate(path.modules):
            db.add(PathModule(path_id=path.id, module_id=module, position=position))
    audit(db, None, "catalog.published", str(sum(len(c.lessons) for c in catalog.courses)))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["review", "publish", "promote", "demote", "prune"])
    parser.add_argument("email", nargs="?")
    args = parser.parse_args()
    if args.action == "review":
        source = review()
        count = sum(len(c.lessons) for c in source.courses)
        print(f"Source checks passed for {count} lessons and {len(source.paths)} paths.")
        return
    with SessionLocal.begin() as db:
        if args.action == "publish":
            publish(db)
        elif args.action == "prune":
            db.execute(delete(MachineRun).where(MachineRun.expires_at <= now()))
            db.execute(delete(LoginSession).where(LoginSession.expires_at <= now()))
            db.execute(delete(EmailToken).where(EmailToken.expires_at <= now()))
            db.execute(delete(RateLimit).where(RateLimit.expiration <= int(time())))
        else:
            user = db.scalar(
                select(User).where(
                    User.email == (args.email or "").lower(),
                    User.verified.is_(True),
                    User.disabled.is_(False),
                )
            )
            if not user:
                parser.error("Provide an active, verified account email")
            if args.action == "promote":
                db.merge(UserRole(user_id=user.id, role_id="platform-admin"))
            else:
                db.execute(
                    delete(UserRole).where(
                        UserRole.user_id == user.id, UserRole.role_id == "platform-admin"
                    )
                )
            db.execute(delete(LoginSession).where(LoginSession.user_id == user.id))
            audit(db, None, "operator." + args.action, user.id)
    print(args.action, "complete")


if __name__ == "__main__":
    main()
