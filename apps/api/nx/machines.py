"""Local practice machines. The API handles leases, boot data and grading only."""

import secrets
from collections import Counter
from datetime import datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import Field, StrictBool, field_validator
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .db import settings
from .guest import initrd, match_flag
from .lab_catalog import CASES, TOTAL_FLAGS, PublicCase
from .models import MachineActivity, MachineRun, MachineSolve, User
from .schemas import LabActivity, LabProgress, MachineCredit
from .security import DB, Input, Me, Message, audit, limit, now, permission

router = APIRouter(prefix="/machines", tags=["Browser machines"])
MINUTES = 20


class Start(Input):
    machine: str = Field(max_length=32, json_schema_extra={"enum": list(CASES)})
    accept_policy: StrictBool

    @field_validator("machine")
    @classmethod
    def available(cls, value: str) -> str:
        if value not in CASES:
            raise ValueError("Unknown machine")
        return value


class Submission(Input):
    flag: str = Field(min_length=1, max_length=100, repr=False)


class Run(Input):
    id: str
    machine: str
    expires_at: datetime


class MachineState(Input):
    enabled: bool
    minutes: int
    server_time: datetime
    active: Run | None
    solves: list[MachineCredit]
    labs: LabProgress


class Grade(Input):
    objective: int | None
    newly_solved: bool


def enabled() -> bool:
    return settings().app_env != "production" and settings().local_machines


def learner(db: DB, user: Me) -> User:
    if not permission(db, user.id, "machines.use"):
        raise HTTPException(403, "Student access required.")
    return user


Student = Annotated[User, Depends(learner)]


def ensure_enabled() -> None:
    if not enabled():
        raise HTTPException(403, "Local machines are disabled.")


def require_run(db: Session, user: User, run_id: str) -> MachineRun:
    run = db.scalar(
        select(MachineRun)
        .where(MachineRun.user_id == user.id, MachineRun.id == run_id)
        .with_for_update()
    )
    if not run:
        raise HTTPException(404, "Machine session not found.")
    if run.expires_at <= now():
        raise HTTPException(409, "Session expired. Start a new machine.")
    return run


def activity(db: Session, user_id: str, machine: str, *, start: bool = False) -> None:
    change = insert(MachineActivity).values(
        user_id=user_id, machine=machine, starts=int(start), submissions=int(not start)
    )
    db.execute(
        change.on_conflict_do_update(
            index_elements=["user_id", "machine"],
            set_={
                "starts": MachineActivity.starts + change.excluded.starts,
                "submissions": MachineActivity.submissions + change.excluded.submissions,
                "updated_at": now(),
            },
        )
    )


def lab_progress(db: Session, user_id: str) -> tuple[list[MachineCredit], LabProgress]:
    rows = db.scalars(
        select(MachineSolve)
        .where(MachineSolve.user_id == user_id)
        .order_by(MachineSolve.created_at)
    )
    solves = [MachineCredit.model_validate(row) for row in rows]
    counts = Counter(row.machine for row in solves)
    history = db.scalars(
        select(MachineActivity)
        .where(MachineActivity.user_id == user_id)
        .order_by(MachineActivity.updated_at.desc())
    )
    return solves, LabProgress(
        total_flags=TOTAL_FLAGS,
        total_machines=len(CASES),
        completed_machines=sum(
            counts[key] == len(case.objectives) for key, case in CASES.items()
        ),
        activity=[LabActivity.model_validate(row) for row in history],
    )


@router.get("/catalog")
def catalog() -> list[PublicCase]:
    return [case.public() for case in CASES.values()]


@router.get("")
def machines(db: DB, user: Student) -> MachineState:
    run = db.get(MachineRun, user.id)
    solves, labs = lab_progress(db, user.id)
    at = now()
    return MachineState(
        enabled=enabled(),
        minutes=MINUTES,
        server_time=at,
        active=Run.model_validate(run, from_attributes=True)
        if enabled() and run and run.expires_at > at
        else None,
        solves=solves,
        labs=labs,
    )


@router.post("/start", status_code=201)
def start(db: DB, user: Student, body: Start) -> Run:
    ensure_enabled()
    if not body.accept_policy:
        raise HTTPException(403, "Accept the machine use policy first.")
    limit(db, "machine-start:" + user.id, 12, 300)
    # Serialize even two first launches for the same account.
    db.execute(select(User.id).where(User.id == user.id).with_for_update())
    at = now()
    db.execute(
        delete(MachineRun).where(MachineRun.user_id == user.id, MachineRun.expires_at <= at)
    )
    if db.get(MachineRun, user.id):
        raise HTTPException(409, "Stop your active machine before starting another.")
    run = MachineRun(
        user_id=user.id,
        machine=body.machine,
        seed=secrets.token_hex(32),
        expires_at=at + timedelta(minutes=MINUTES),
    )
    db.add(run)
    activity(db, user.id, body.machine, start=True)
    audit(db, user.id, "machine.policy-accepted", run.machine)
    audit(db, user.id, "machine.started", run.machine)
    db.commit()
    return Run.model_validate(run, from_attributes=True)


@router.post(
    "/{run_id}/boot",
    response_class=Response,
    responses={
        200: {
            "content": {
                "application/octet-stream": {"schema": {"type": "string", "format": "binary"}}
            }
        }
    },
)
def boot(db: DB, user: Student, run_id: str, body: Input) -> Response:
    ensure_enabled()
    limit(db, "machine-boot:" + user.id, 12, 60)
    run = require_run(db, user, run_id)
    media = initrd(run)
    audit(db, user.id, "machine.media-issued", run.machine)
    db.commit()
    return Response(content=media, media_type="application/octet-stream")


@router.post("/{run_id}/flags")
def submit(db: DB, user: Student, run_id: str, body: Submission) -> Grade:
    ensure_enabled()
    limit(db, "machine-flag:" + user.id, 20, 60)
    run = require_run(db, user, run_id)
    objective = match_flag(run, body.flag)
    activity(db, user.id, run.machine)
    credited = False
    if objective is not None:
        credited = (
            db.scalar(
                insert(MachineSolve)
                .values(user_id=user.id, machine=run.machine, objective=objective)
                .on_conflict_do_nothing()
                .returning(MachineSolve.objective)
            )
            is not None
        )
    result = "solved" if credited else "repeat" if objective else "miss"
    audit(db, user.id, "machine." + result, run.machine)
    db.commit()
    return Grade(objective=objective, newly_solved=credited)


@router.delete("/{run_id}")
def stop(db: DB, user: Student, run_id: str) -> Message:
    run = require_run(db, user, run_id)
    db.delete(run)
    audit(db, user.id, "machine.stopped", run.machine)
    db.commit()
    return Message(message="Machine stopped.")
