from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, model_validator

from .games import GameBoard
from .security import Input


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Summary(ORM):
    id: str
    title: str
    minutes: int
    module_id: str


class PathSummary(ORM):
    id: str
    title: str
    description: str
    role: str
    lessons: list[Summary]


class CourseSummary(ORM):
    id: str
    title: str
    level: int
    lessons: list[Summary]


class ModuleSummary(ORM):
    id: str
    title: str
    course_id: str


class Reference(Input):
    name: str
    url: HttpUrl


class Section(Input):
    heading: str
    text: str = Field(min_length=50)


class Content(Input):
    objective: str = Field(min_length=20)
    prerequisite: str
    sections: list[Section] = Field(min_length=2)
    practice: str = Field(min_length=50)
    hint: str
    terms: dict[str, str] = Field(min_length=2)
    reference: Reference
    visual: Literal["tcp", "dns"] | None = None


class Choice(ORM):
    id: str
    label: str


class Prompt(BaseModel):
    id: str
    prompt: str
    options: list[Choice]


class LessonView(Summary):
    content: Content
    games: list[GameBoard]
    questions: list[Prompt]


class TCPSettings(Input):
    client: Literal[100, 400, 700]
    server: Literal[300, 900, 1200]


class DNSSettings(Input):
    model: Literal["dns"]
    ttl: int = Field(strict=True, ge=30, le=120)
    elapsed: int = Field(strict=True, ge=0, le=180, multiple_of=15)
    position: int = Field(strict=True, ge=0, le=16)

    @model_validator(mode="after")
    def valid_trace(self):
        if self.ttl not in (30, 60, 120):
            raise ValueError("Unknown TTL setting")
        if self.elapsed < self.ttl and self.position > 10:
            raise ValueError("The cached trace ends at step ten")
        return self


class State(Input):
    step: int | None = Field(default=None, ge=0, le=3)
    simulation: TCPSettings | DNSSettings | None = None
    bookmark: bool | None = None
    note: str | None = Field(default=None, max_length=5000)


class Submit(Input):
    answers: dict[str, str] = Field(min_length=1, max_length=20)


class Result(BaseModel):
    score: int
    total: int
    hints: dict[str, str]
    awarded: int


class Record(ORM):
    lesson_id: str
    completed_at: datetime | None
    updated_at: datetime
    step: int
    simulation: TCPSettings | DNSSettings | None


class Day(BaseModel):
    date: str
    completions: int
    attempts: int


Skill = Literal["New", "Some practice", "Confident"]


class Preferences(Input):
    experience: Skill
    networking: Skill
    programming: Skill
    linux: Skill
    interest: Literal["Explore the basics", "Defend systems", "Review security"]
    job: str = Field(min_length=1, max_length=80)
    goal: str = Field(min_length=1, max_length=200)
    hours: int = Field(ge=1, le=40)
    placement: int | None = Field(default=None, ge=0, le=3)


class ProfileData(Preferences):
    model_config = ConfigDict(from_attributes=True, extra="forbid")
    path_id: str


class MachineCredit(ORM):
    machine: str
    objective: int
    created_at: datetime


class LabActivity(ORM):
    machine: str
    starts: int
    submissions: int
    updated_at: datetime


class LabProgress(BaseModel):
    total_flags: int
    total_machines: int
    completed_machines: int
    activity: list[LabActivity]


class Star(ORM):
    lesson_id: str
    game: str
    created_at: datetime


class Dashboard(BaseModel):
    stars: list[Star]
    game_counts: dict[str, int]
    profile: ProfileData | None
    records: list[Record]
    machine_solves: list[MachineCredit]
    labs: LabProgress
    bookmarks: list[str]
    notes: dict[str, str]
    week: list[Day]
    xp: int
    streak: int
    attempts: int
