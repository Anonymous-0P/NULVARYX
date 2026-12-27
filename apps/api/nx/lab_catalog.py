"""Validated machine templates and their public projection."""

import re
from typing import Literal

from pydantic import Field, TypeAdapter, model_validator

from .db import ROOT
from .security import Input


class Details(Input):
    name: str = Field(pattern="^[A-Z][a-z]{2,23}$")
    topic: str = Field(min_length=3, max_length=48)
    level: Literal["Beginner", "Intermediate", "Advanced"]
    brief: str = Field(min_length=12, max_length=300)


class PublicCase(Details):
    id: str
    objectives: list[tuple[str, str]]


class Case(Details):
    # The first element is the private record reference, never projected.
    objectives: list[tuple[str, str, str]] = Field(min_length=2, max_length=4)
    files: dict[str, str] = Field(min_length=1, max_length=32)

    @model_validator(mode="after")
    def check_material(self):
        # The guest serial console and newc writer use printable ASCII.
        if not self.brief.isascii() or not self.brief.isprintable():
            raise ValueError("Invalid guest brief")
        markers = []
        for path, body in self.files.items():
            parts = path.split("/")
            if parts[0] == "README" or not re.fullmatch(r"[.a-zA-Z0-9_/-]{1,100}", path):
                raise ValueError("Invalid exercise path")
            if any(part in {"", ".", ".."} for part in parts):
                raise ValueError("Expected a relative file below /case")
            if any("/".join(parts[:i]) in self.files for i in range(1, len(parts))):
                raise ValueError("A directory cannot also be a file")
            if not body.isascii() or not body.strip() or len(body) > 4096 or "\0" in body:
                raise ValueError("Invalid exercise file")
            markers.extend(re.findall(r"@([a-z])@", body))
        if len(markers) != len(set(markers)):
            raise ValueError("Each receipt must occur only once")
        seen = set()
        titles = set()
        for slot, title, hint in self.objectives:
            if slot not in markers or slot in seen or not title.strip() or not hint.strip():
                raise ValueError("Every challenge needs its own receipt, name and hint")
            if title in titles or not title.isascii() or not title.isprintable():
                raise ValueError("Invalid or repeated challenge name")
            seen.add(slot)
            titles.add(title)
        if len(markers) <= len(seen):
            raise ValueError("Include a distractor")
        return self

    def public(self) -> PublicCase:
        return PublicCase(
            id=self.name.lower(),
            name=self.name,
            level=self.level,
            topic=self.topic,
            brief=self.brief,
            objectives=[(title, hint) for _, title, hint in self.objectives],
        )


def load_cases() -> dict[str, Case]:
    items = TypeAdapter(list[Case]).validate_json((ROOT / "content/labs/cases.json").read_bytes())
    cases = {item.name.lower(): item for item in items}
    if not cases or len(cases) != len(items):
        raise ValueError("Expected unique machine names")
    return cases


CASES = load_cases()
TOTAL_FLAGS = sum(len(case.objectives) for case in CASES.values())
