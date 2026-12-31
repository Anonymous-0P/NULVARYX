from collections import Counter, defaultdict
from datetime import datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import delete, func, select, update
from sqlalchemy.dialects.postgresql import insert

from .games import GameResult, GameTurn, games_for
from .machines import lab_progress
from .models import (
    Answer,
    Attempt,
    Bookmark,
    Course,
    Enrollment,
    GameStar,
    Lesson,
    LessonVersion,
    Module,
    Note,
    Option,
    PathModule,
    Pathway,
    Profile,
    Progress,
    Question,
    User,
)
from .schemas import (
    Choice,
    CourseSummary,
    Dashboard,
    Day,
    DNSSettings,
    LessonView,
    ModuleSummary,
    PathSummary,
    Preferences,
    ProfileData,
    Prompt,
    Record,
    Result,
    Star,
    State,
    Submit,
    Summary,
)
from .security import DB, Input, Me, Message, Person, limit, now, optional_user, person

router = APIRouter(tags=["Academy"])
published = Lesson.published.is_(True)


def lookup(db: DB, key: str) -> Lesson:
    lesson = db.scalar(select(Lesson).where(Lesson.id == key, published))
    if not lesson:
        raise HTTPException(404, "Lesson unavailable.")
    return lesson


@router.get("/learning-paths")
def paths(db: DB) -> list[PathSummary]:
    lessons: dict[str, list[Summary]] = defaultdict(list)
    for key, lesson in db.execute(
        select(PathModule.path_id, Lesson)
        .join(Lesson, Lesson.module_id == PathModule.module_id)
        .where(published)
        .order_by(PathModule.position, Lesson.position)
    ):
        lessons[key].append(Summary.model_validate(lesson))
    return [
        PathSummary(
            id=p.id, title=p.title, description=p.description, role=p.role, lessons=lessons[p.id]
        )
        for p in db.scalars(select(Pathway).order_by(Pathway.position))
        if lessons[p.id]
    ]


@router.get("/courses")
def courses(db: DB) -> list[CourseSummary]:
    items: dict[str, list[Summary]] = defaultdict(list)
    for key, lesson in db.execute(
        select(Module.course_id, Lesson)
        .join(Lesson)
        .where(published)
        .order_by(Module.position, Lesson.position)
    ):
        items[key].append(Summary.model_validate(lesson))
    return [
        CourseSummary(id=c.id, title=c.title, level=c.level, lessons=items[c.id])
        for c in db.scalars(select(Course).order_by(Course.level, Course.id))
        if items[c.id]
    ]


@router.get("/modules")
def modules(db: DB) -> list[ModuleSummary]:
    return [
        ModuleSummary.model_validate(m)
        for m in db.scalars(
            select(Module)
            .join(Lesson)
            .where(published)
            .distinct()
            .order_by(Module.course_id, Module.position)
        )
    ]


@router.get("/lessons")
def lessons(db: DB) -> list[Summary]:
    return [
        Summary.model_validate(l)
        for l in db.scalars(select(Lesson).where(published).order_by(Lesson.title))
    ]


@router.get("/lessons/{key}")
def article(key: str, db: DB) -> LessonView:
    lesson = lookup(db, key)
    version = db.get(LessonVersion, (key, lesson.version))
    if not version:
        raise HTTPException(404, "This revision is unavailable.")
    choices: dict[str, list[Choice]] = defaultdict(list)
    for o in db.scalars(
        select(Option).join(Question).where(Question.quiz_id == key).order_by(Option.id)
    ):
        choices[o.question_id].append(Choice.model_validate(o))
    prompts = [
        Prompt(id=q.id, prompt=q.prompt, options=choices[q.id])
        for q in db.scalars(select(Question).where(Question.quiz_id == key).order_by(Question.id))
    ]
    return LessonView(
        **Summary.model_validate(lesson).model_dump(),
        content=version.content,
        questions=prompts,
        games=[g.public() for g in games_for(key, lesson.version)],
    )


@router.get("/visualizations")
def visuals(db: DB) -> list[Summary]:
    return [
        Summary.model_validate(l)
        for l in db.scalars(
            select(Lesson)
            .join(LessonVersion)
            .where(
                published,
                LessonVersion.version == Lesson.version,
                LessonVersion.content["visual"].as_string().is_not(None),
            )
        )
    ]


class Placement(Input):
    responses: tuple[str, str, str]


@router.post("/learning-paths/placement")
def placement(body: Placement, user: Me, db: DB) -> dict[str, int]:
    limit(db, "placement:" + user.id, 10)
    key = ("RAM", "DNS", "Authorization")
    return {
        "score": sum(
            answer == expected for answer, expected in zip(body.responses, key, strict=True)
        )
    }


@router.post("/learning-paths/recommend")
def recommend(body: Preferences) -> dict[str, str]:
    interest = body.interest
    key = "foundations"
    reason = "Build a base in computing and networking before specializing."
    if body.experience != "New" or (body.placement or 0) >= 2 or body.networking == "Confident":
        if interest == "Defend systems" or (
            interest == "Explore the basics" and body.job == "SOC analyst"
        ):
            key = "defense"
            reason = (
                "Your network background and interest in defense fit an investigation-led path."
            )
        elif interest == "Review security" or body.job == "Security assessor":
            key = "assessment"
            reason = "Start with access decisions and use them in an authorized review."
    return {"path_id": key, "reason": reason}


@router.put("/users/me/profile")
def enroll(body: ProfileData, user: Me, db: DB) -> Person:
    if body.path_id not in {p.id for p in paths(db)}:
        raise HTTPException(422, "Choose a published path.")
    values = body.model_dump()
    db.execute(
        insert(Profile)
        .values(user_id=user.id, **values)
        .on_conflict_do_update(index_elements=["user_id"], set_=values)
    )
    db.execute(
        insert(Enrollment).values(user_id=user.id, path_id=body.path_id).on_conflict_do_nothing()
    )
    db.commit()
    return person(db, user)


@router.get("/progress")
def dashboard(db: DB, user: Me) -> Dashboard:
    profile = db.get(Profile, user.id)
    records = [
        Record.model_validate(p)
        for p in db.scalars(
            select(Progress)
            .where(Progress.user_id == user.id)
            .order_by(Progress.updated_at.desc())
        )
    ]
    notes = {n.lesson_id: n.body for n in db.scalars(select(Note).where(Note.user_id == user.id))}
    bookmarks = list(
        db.scalars(
            select(Bookmark.lesson_id)
            .where(Bookmark.user_id == user.id)
            .order_by(Bookmark.created_at.desc())
        )
    )
    today = now().date()
    completed = Counter(
        p.completed_at.astimezone(now().tzinfo).date() for p in records if p.completed_at
    )
    utc_date = func.date(func.timezone("UTC", Attempt.created_at))
    attempts = {
        day: count
        for day, count in db.execute(
            select(utc_date, func.count()).where(Attempt.user_id == user.id).group_by(utc_date)
        )
    }
    streak = 0
    day = today if today in attempts else today - timedelta(days=1)
    while day in attempts:
        streak += 1
        day -= timedelta(days=1)
    week = [
        Day(date=d.isoformat(), completions=completed[d], attempts=attempts.get(d, 0))
        for d in (today - timedelta(days=i) for i in range(6, -1, -1))
    ]
    solves, labs = lab_progress(db, user.id)
    available = {
        key: {g.id for g in games_for(key, version)}
        for key, version in db.execute(select(Lesson.id, Lesson.version).where(published))
    }
    stars = [
        Star.model_validate(row)
        for row in db.scalars(
            select(GameStar).where(GameStar.user_id == user.id).order_by(GameStar.created_at)
        )
        if row.game in available.get(row.lesson_id, set())
    ]
    return Dashboard(
        stars=stars,
        game_counts={key: len(ids) for key, ids in available.items()},
        machine_solves=solves,
        labs=labs,
        profile=ProfileData.model_validate(profile) if profile else None,
        records=records,
        notes=notes,
        bookmarks=bookmarks,
        week=week,
        xp=sum(completed.values()) * 100,
        streak=streak,
        attempts=sum(attempts.values()),
    )


class CheckScore(BaseModel):
    score: int
    total: int
    created_at: datetime


class LessonChecks(BaseModel):
    lesson_id: str
    title: str
    attempts: int
    recent: list[CheckScore]


@router.get("/progress/checks")
def check_history(db: DB, user: Me) -> list[LessonChecks]:
    """Return the five most recent scores per published lesson, newest first."""
    ranked = (
        select(
            Attempt.quiz_id,
            Attempt.score,
            Attempt.total,
            Attempt.created_at,
            func.count().over(partition_by=Attempt.quiz_id).label("attempts"),
            func.row_number()
            .over(
                partition_by=Attempt.quiz_id,
                order_by=(Attempt.created_at.desc(), Attempt.id.desc()),
            )
            .label("position"),
        )
        .where(Attempt.user_id == user.id)
        .subquery()
    )
    rows = db.execute(
        select(Lesson.title, ranked)
        .join_from(Lesson, ranked, Lesson.id == ranked.c.quiz_id)
        .where(published, ranked.c.position <= 5)
        .order_by(ranked.c.created_at.desc(), ranked.c.quiz_id, ranked.c.position)
    )
    results: dict[str, LessonChecks] = {}
    for row in rows:
        if row.quiz_id not in results:
            results[row.quiz_id] = LessonChecks(
                lesson_id=row.quiz_id, title=row.title, attempts=row.attempts, recent=[]
            )
        results[row.quiz_id].recent.append(
            CheckScore(score=row.score, total=row.total, created_at=row.created_at)
        )
    return list(results.values())


def touch(db: DB, owner: str, key: str, state: State | None = None):
    changes: dict[str, object] = {"updated_at": now()}
    if state and state.step is not None:
        changes["step"] = state.step
    if state and state.simulation is not None:
        changes["simulation"] = state.simulation.model_dump()
    db.execute(
        insert(Progress)
        .values(user_id=owner, lesson_id=key, **changes)
        .on_conflict_do_update(index_elements=["user_id", "lesson_id"], set_=changes)
    )


@router.post("/lessons/{key}/games/{game_id}")
def play(
    key: str,
    game_id: str,
    body: GameTurn,
    request: Request,
    db: DB,
    user: Annotated[User | None, Depends(optional_user)],
) -> GameResult:
    if body.save and not user:
        raise HTTPException(401, "Sign in again to save your star.")
    peer = request.client.host if request.client else "local"
    limit(db, "game:" + (user.id if user else "guest:" + peer), 120, 60)
    lesson = lookup(db, key)
    game = next((g for g in games_for(key, lesson.version) if g.id == game_id), None)
    if not game:
        raise HTTPException(404, "Game unavailable.")
    if not game.accepts(body.moves):
        raise HTTPException(422, "Complete the board before checking it.")
    solved = game.solved(body.moves)
    awarded = False
    if solved and body.save and user:
        awarded = (
            db.scalar(
                insert(GameStar)
                .values(user_id=user.id, lesson_id=key, game=game.id)
                .on_conflict_do_nothing()
                .returning(GameStar.game)
            )
            is not None
        )
        if awarded:
            touch(db, user.id, key)
        db.commit()
    return GameResult(
        solved=solved, awarded=awarded, feedback=game.explanation if solved else game.hint
    )


@router.put("/lessons/{key}/state")
def save(key: str, body: State, user: Me, db: DB) -> Message:
    lesson = lookup(db, key)
    if body.simulation is not None or body.step is not None:
        version = db.get(LessonVersion, (key, lesson.version))
        visual = version.content["visual"] if version else None
        if isinstance(body.simulation, DNSSettings):
            if visual != "dns" or body.step is not None:
                raise HTTPException(422, "Invalid DNS model state for this lesson.")
        elif visual != "tcp":
            raise HTTPException(422, "This lesson has no TCP model.")
    touch(db, user.id, key, body)
    if body.note is not None:
        if body.note.strip():
            db.execute(
                insert(Note)
                .values(user_id=user.id, lesson_id=key, body=body.note)
                .on_conflict_do_update(
                    index_elements=["user_id", "lesson_id"],
                    set_={"body": body.note, "updated_at": now()},
                )
            )
        else:
            db.execute(delete(Note).where(Note.user_id == user.id, Note.lesson_id == key))
    if body.bookmark:
        db.execute(
            insert(Bookmark).values(user_id=user.id, lesson_id=key).on_conflict_do_nothing()
        )
    elif body.bookmark is False:
        db.execute(delete(Bookmark).where(Bookmark.user_id == user.id, Bookmark.lesson_id == key))
    db.commit()
    return Message(message="Saved")


@router.post("/quizzes/{key}/attempts")
def grade(key: str, body: Submit, user: Me, db: DB) -> Result:
    limit(db, "grade:" + user.id, 40, 60)
    lookup(db, key)
    questions = {q.id: q for q in db.scalars(select(Question).where(Question.quiz_id == key))}
    selected = {
        o.question_id: o
        for o in db.scalars(
            select(Option).where(
                Option.id.in_(list(body.answers.values())),
                Option.question_id.in_(questions.keys()),
            )
        )
    }
    if questions.keys() != body.answers.keys() or any(
        q not in selected or selected[q].id != option for q, option in body.answers.items()
    ):
        raise HTTPException(422, "Select one valid answer for each question.")
    hints = {k: questions[k].hint for k, o in selected.items() if not o.correct}
    score = len(questions) - len(hints)
    attempt = Attempt(user_id=user.id, quiz_id=key, score=score, total=len(questions))
    db.add(attempt)
    db.flush()
    for q, option in body.answers.items():
        db.add(Answer(attempt_id=attempt.id, question_id=q, option_id=option))
    touch(db, user.id, key)
    awarded = 0
    if not hints:
        first = db.scalar(
            update(Progress)
            .where(
                Progress.lesson_id == key,
                Progress.user_id == user.id,
                Progress.completed_at.is_(None),
            )
            .values(completed_at=now())
            .returning(Progress.lesson_id)
        )
        awarded = 100 if first else 0
    db.commit()
    return Result(score=score, total=len(questions), hints=hints, awarded=awarded)
