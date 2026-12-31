"""Private milestones and practice calendar derived from recorded learning events."""

from collections import defaultdict
from datetime import UTC, date, datetime, time, timedelta

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import func, literal, select, union_all

from .models import Attempt, GameStar, MachineSolve, Progress
from .security import DB, Me, now

router = APIRouter(tags=["Academy"])

_LEVELS = (0, 100, 300, 600, 1000)


class ActivityDay(BaseModel):
    day: date
    attempts: int = 0
    passes: int = 0
    stars: int = 0
    flags: int = 0


class Mission(BaseModel):
    id: str
    title: str
    current: int
    target: int


class Badge(Mission):
    description: str
    earned_at: datetime | None


class ActivityOverview(BaseModel):
    today: date
    days: list[ActivityDay]
    daily: list[Mission]
    weekly: list[Mission]
    badges: list[Badge]
    xp: int
    level: int
    next_level_xp: int | None


def _credits(db: DB, owner: str) -> dict[str, list[datetime]]:
    # Only first credits are unique. Retain the learner's historic achievements
    # across path changes and catalog revisions without exposing archived lessons.
    events = union_all(
        select(literal("lesson").label("kind"), Progress.completed_at.label("at")).where(
            Progress.user_id == owner, Progress.completed_at.is_not(None)
        ),
        select(literal("star"), GameStar.created_at).where(GameStar.user_id == owner),
        select(literal("flag"), MachineSolve.created_at).where(MachineSolve.user_id == owner),
    ).subquery()
    result: dict[str, list[datetime]] = defaultdict(list)
    for kind, at in db.execute(select(events).order_by(events.c.at)):
        result[kind].append(at.astimezone(UTC))
    return result


def _badges(credits: dict[str, list[datetime]]) -> list[Badge]:
    milestones = (
        ("first-pass", "First steps", "Pass a lesson check.", "lesson", 1),
        ("first-star", "Rising star", "Earn a concept game star.", "star", 1),
        ("first-flag", "Flag finder", "Capture a lab flag.", "flag", 1),
        ("three-lessons", "Knowledge collector", "Complete three lessons.", "lesson", 3),
        ("five-stars", "Problem solver", "Earn five different game stars.", "star", 5),
        ("five-flags", "Lab explorer", "Capture five different lab flags.", "flag", 5),
    )
    result = []
    for key, title, description, kind, target in milestones:
        earned = credits[kind]
        result.append(
            Badge(
                id=key,
                title=title,
                description=description,
                target=target,
                current=min(len(earned), target),
                earned_at=earned[target - 1] if len(earned) >= target else None,
            )
        )
    return result


def badges_for(db: DB, owner: str) -> list[Badge]:
    """Return the same milestones for private notices without loading the calendar."""
    return _badges(_credits(db, owner))


@router.get("/progress/activity")
def activity(db: DB, user: Me) -> ActivityOverview:
    """Thirteen UTC calendar weeks through today and all-time first-credit badges."""
    today = now().date()
    monday = today - timedelta(days=today.weekday())
    start = monday - timedelta(weeks=12)
    days = {
        day: ActivityDay(day=day)
        for day in (start + timedelta(days=i) for i in range((today - start).days + 1))
    }
    credits = _credits(db, user.id)
    for instant in credits["star"]:
        if instant.date() in days:
            days[instant.date()].stars += 1
    for instant in credits["flag"]:
        if instant.date() in days:
            days[instant.date()].flags += 1

    # Aggregate on the server. Correct retries count as practice, never as new XP.
    utc_day = func.date(func.timezone("UTC", Attempt.created_at))
    query = (
        select(
            utc_day,
            Attempt.quiz_id,
            func.count(),
            func.count().filter(Attempt.score == Attempt.total),
        )
        .where(
            Attempt.user_id == user.id,
            Attempt.created_at >= datetime.combine(start, time.min, UTC),
            Attempt.created_at < datetime.combine(today + timedelta(days=1), time.min, UTC),
        )
        .group_by(utc_day, Attempt.quiz_id)
    )
    passed_this_week: set[str] = set()
    for day, quiz, attempts, passes in db.execute(query):
        days[day].attempts += attempts
        days[day].passes += passes
        if day >= monday and passes:
            passed_this_week.add(quiz)
    active_days = sum(
        1 for d in days.values() if d.day >= monday and (d.attempts or d.stars or d.flags)
    )
    xp = 100 * len(credits["lesson"])
    level = sum(xp >= threshold for threshold in _LEVELS)
    return ActivityOverview(
        today=today,
        days=list(days.values()),
        daily=[
            Mission(
                id="attempt",
                title="Take a knowledge check",
                current=min(days[today].attempts, 1),
                target=1,
            ),
            Mission(
                id="pass",
                title="Pass a knowledge check",
                current=min(days[today].passes, 1),
                target=1,
            ),
        ],
        weekly=[
            Mission(
                id="practice",
                title="Practice on three days",
                current=min(active_days, 3),
                target=3,
            ),
            Mission(
                id="variety",
                title="Pass checks in three different lessons",
                current=min(len(passed_this_week), 3),
                target=3,
            ),
        ],
        badges=_badges(credits),
        xp=xp,
        level=level,
        next_level_xp=_LEVELS[level] if level < len(_LEVELS) else None,
    )
