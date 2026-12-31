"""Show each published skill once, even when multiple paths share the lesson."""

from collections import defaultdict
from datetime import datetime

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import select

from .games import games_for
from .models import Course, GameStar, Lesson, LessonVersion, Module, PathModule, Profile, Progress
from .schemas import Summary
from .security import DB, Me

router = APIRouter(tags=["Academy"])

# Links suggest related background only. Lesson prerequisites remain authoritative.
SKILLS: dict[str, tuple[str, str | None]] = {
    "first-byte": ("File storage", None),
    "ip-addresses": ("IP addressing", "first-byte"),
    "dns": ("DNS lookups", "ip-addresses"),
    "tcp-handshake": ("TCP connections", "ip-addresses"),
    "access": ("Access control", "first-byte"),
    "log-review": ("Event logs", "access"),
    "triage": ("Alert triage", "log-review"),
    "handoff": ("Incident handoff", "triage"),
    "scope": ("Review scope", "access"),
    "boundaries": ("Trust boundaries", "scope"),
    "report": ("Remediation", "boundaries"),
}


class SkillNode(Summary):
    name: str
    course_id: str
    course: str
    level: int
    objective: str
    prerequisite: str
    previous_id: str | None
    started: bool
    completed_at: datetime | None
    stars: int
    games: int


class SkillTree(BaseModel):
    recommended_id: str | None
    items: list[SkillNode]


@router.get("/progress/skills")
def skills(db: DB, user: Me) -> SkillTree:
    """Current lesson revision, course and private evidence for each available skill."""
    earned: dict[str, set[str]] = defaultdict(set)
    for lesson_id, game in db.execute(
        select(GameStar.lesson_id, GameStar.game).where(GameStar.user_id == user.id)
    ):
        earned[lesson_id].add(game)

    rows = db.execute(
        select(
            Lesson,
            Course,
            LessonVersion.content["objective"].as_string(),
            LessonVersion.content["prerequisite"].as_string(),
            Progress.updated_at,
            Progress.completed_at,
            PathModule.position,
        )
        .select_from(Lesson)
        .join(Module, Module.id == Lesson.module_id)
        .join(Course, Course.id == Module.course_id)
        .join(
            LessonVersion,
            (LessonVersion.lesson_id == Lesson.id) & (LessonVersion.version == Lesson.version),
        )
        .outerjoin(Progress, (Progress.lesson_id == Lesson.id) & (Progress.user_id == user.id))
        .outerjoin(Profile, Profile.user_id == user.id)
        .outerjoin(
            PathModule,
            (PathModule.module_id == Module.id) & (PathModule.path_id == Profile.path_id),
        )
        .where(Lesson.published.is_(True))
        .order_by(Course.level, Course.id, Module.position, Lesson.position)
    ).all()
    available = {row[0].id for row in rows}
    nodes: list[SkillNode] = []
    # Prefer the active path in teaching order, then use stable catalog order.
    choices: list[tuple[bool, int, int, str]] = []
    for lesson, course, goal, prior, updated, done, position in rows:
        name, previous = SKILLS.get(lesson.id, (lesson.title, None))
        games = games_for(lesson.id, lesson.version)
        if not done:
            choices.append((position is None, position or 0, len(nodes), lesson.id))
        nodes.append(
            SkillNode(
                **Summary.model_validate(lesson).model_dump(),
                name=name,
                course_id=course.id,
                course=course.title,
                level=course.level,
                objective=goal,
                prerequisite=prior,
                previous_id=previous if previous in available else None,
                started=updated is not None,
                completed_at=done,
                stars=sum(game.id in earned[lesson.id] for game in games),
                games=len(games),
            )
        )
    return SkillTree(items=nodes, recommended_id=min(choices)[-1] if choices else None)
