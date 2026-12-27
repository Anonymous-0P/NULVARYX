"""Reviewed practice games. Only GameBoard crosses the public lesson boundary."""

from functools import cache
from typing import Literal, Self

from pydantic import BaseModel, Field, StrictBool, StrictInt, TypeAdapter, model_validator

from .db import ROOT
from .security import Input


class Dial(Input):
    min: int
    max: int
    unit: str = Field(min_length=1)


class GameBoard(Input):
    id: str = Field(pattern="^[a-z0-9-]{1,40}$")
    section: str = Field(min_length=1)
    kind: Literal["match", "order", "sort", "collect", "dial"]
    title: str = Field(min_length=1)
    instruction: str = Field(min_length=10)
    items: list[str] = Field(max_length=8)
    slots: list[str] = Field(max_length=8)
    dial: Dial | None = None


class GameTurn(Input):
    moves: list[StrictInt] = Field(min_length=1, max_length=8)
    save: StrictBool


class GameResult(BaseModel):
    solved: bool
    awarded: bool
    feedback: str


class Game(GameBoard):
    solution: list[StrictInt]
    hint: str = Field(min_length=10)
    explanation: str = Field(min_length=10)

    def accepts(self, moves: list[int]) -> bool:
        count = len(self.items)
        if self.kind == "dial":
            return (
                self.dial is not None
                and len(moves) == 1
                and self.dial.min <= moves[0] <= self.dial.max
            )
        if self.kind == "sort":
            return len(moves) == count and all(0 <= i < len(self.slots) for i in moves)
        if self.kind == "collect":
            return (
                0 < len(moves) < count
                and len(set(moves)) == len(moves)
                and all(0 <= i < count for i in moves)
            )
        return sorted(moves) == list(range(count))

    @model_validator(mode="after")
    def playable(self) -> Self:
        for labels in (self.items, self.slots):
            if len(labels) != len(set(labels)) or not all(s.strip() for s in labels):
                raise ValueError("Each board needs distinct, nonempty labels")
        valid = len(self.items) >= 2 and self.dial is None
        if self.kind == "dial":
            valid = bool(self.dial and self.dial.min < self.dial.max and not self.items)
        if self.kind == "match":
            valid = valid and len(self.slots) == len(self.items)
        elif self.kind == "sort":
            valid = valid and len(self.slots) >= 2
        else:
            valid = valid and not self.slots
        if not valid or not self.accepts(self.solution):
            raise ValueError("Invalid game configuration")
        return self

    def solved(self, moves: list[int]) -> bool:
        if self.kind == "collect":
            return set(moves) == set(self.solution)
        return moves == self.solution

    def public(self) -> GameBoard:
        return GameBoard.model_validate(self.model_dump(include=set(GameBoard.model_fields)))


class GameSet(Input):
    version: int = Field(ge=1)
    games: list[Game] = Field(min_length=2)

    def verify(self, version: int, headings: list[str]) -> None:
        if (
            version != self.version
            or [g.section for g in self.games] != headings
            or len({g.id for g in self.games}) != len(headings)
        ):
            raise ValueError("Expected one unique game per section of this revision")


@cache
def catalog() -> dict[str, GameSet]:
    path = ROOT / "content/courses/games.json"
    try:
        return TypeAdapter(dict[str, GameSet]).validate_json(path.read_bytes())
    except ValueError:
        # Validation errors may include private grading material.
        raise ValueError("Review the private practice game catalog") from None


def games_for(key: str, version: int) -> list[Game]:
    entry = catalog().get(key)
    return entry.games if entry and entry.version == version else []
