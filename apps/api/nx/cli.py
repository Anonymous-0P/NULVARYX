"""Explicit operator actions. Run from the repository root with apps/api on PYTHONPATH."""

import argparse
import json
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


def publish(db: Session):
    catalog = json.loads((ROOT / "content/courses/catalog.json").read_text(encoding="utf8"))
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
    seen: set[str] = set()
    for course in catalog["courses"]:
        articles = course.pop("lessons")
        db.merge(Course(**course))
        db.flush()
        for position, raw in enumerate(articles):
            article = Article.model_validate(raw)
            key = article.id
            if key in seen or article.content.reference.url.scheme != "https":
                raise ValueError(f"Invalid lesson {key}")
            seen.add(key)
            entry = game_catalog().get(key)
            if not entry:
                raise ValueError(f"Missing practice games for {key}")
            entry.verify(article.version, [s.heading for s in article.content.sections])
            db.merge(
                Module(id=key, course_id=course["id"], position=position, title=article.title)
            )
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
    for index, path in enumerate(catalog["paths"]):
        modules = path.pop("modules")
        if not modules or not set(modules) <= seen:
            raise ValueError("Unknown or empty learning path")
        db.merge(Pathway(position=index, **path))
        db.flush()
        db.execute(delete(PathModule).where(PathModule.path_id == path["id"]))
        for position, module in enumerate(modules):
            db.add(PathModule(path_id=path["id"], module_id=module, position=position))
    audit(db, None, "catalog.published", str(len(seen)))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["publish", "promote", "demote", "prune"])
    parser.add_argument("email", nargs="?")
    args = parser.parse_args()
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
