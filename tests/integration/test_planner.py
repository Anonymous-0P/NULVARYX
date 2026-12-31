from concurrent.futures import ThreadPoolExecutor

import pytest
from alembic import command
from alembic.config import Config
from nx.db import SessionLocal
from nx.models import Lesson, Option, PlannedLesson, Question, UserRole
from nx.security import COOKIE
from sqlalchemy import select
from test_academy import account, browser, pword, tcp

url = "study-plan/" + tcp
target = {"day": "2028-02-29"}


def test_plans_are_private_and_use_real_check_completion():
    client, user = account()
    other, _ = account()
    assert client.get("study-plan").json() == {"items": []}
    assert client.put(url, json=target).status_code == 200
    assert client.put("study-plan/first-byte", json={"day": "2000-01-01"}).status_code == 200
    response = client.get("study-plan")
    assert response.headers["cache-control"] == "private, no-store"
    rows = response.json()["items"]
    assert [r["lesson_id"] for r in rows] == ["first-byte", tcp]
    assert set(rows[1]) == {"lesson_id", "day", "completed_at", "updated_at"}
    assert rows[1]["completed_at"] is None
    assert rows[1]["day"] == target["day"]
    assert client.get("progress").json()["records"] == []
    assert other.get("study-plan").json() == {"items": []}
    assert other.request("DELETE", url, json={}).status_code == 200
    assert other.put(url, json={"day": "2100-12-31"}).status_code == 200
    assert client.get("study-plan").json()["items"] == rows
    with SessionLocal() as db:
        choices = db.scalars(
            select(Option).join(Question).where(Question.quiz_id == tcp, Option.correct.is_(True))
        )
        answers = {o.question_id: o.id for o in choices}
    assert client.post(f"quizzes/{tcp}/attempts", json={"answers": answers}).status_code == 200
    progress = client.get("progress").json()
    completed = progress["records"][0]["completed_at"]
    assert completed and client.get("study-plan").json()["items"][1]["completed_at"] == completed
    assert other.get("study-plan").json()["items"][0]["completed_at"] is None
    assert client.request("DELETE", "users/me", json={"password": pword}).status_code == 200
    with SessionLocal() as db:
        assert not db.scalar(select(PlannedLesson).where(PlannedLesson.user_id == user["id"]))
    assert other.get("study-plan").json()["items"][0]["day"] == "2100-12-31"
    for _ in range(2):
        assert other.request("DELETE", url, json={}).status_code == 200
    assert other.get("study-plan").json() == {"items": []}


def test_planner_rejects_untrusted_changes_and_invalid_dates():
    client, user = account()
    for day in ["2027-02-29", "1999-12-31", "2101-01-01", "2028-02-29T00:00:00Z", 1728000000]:
        assert client.put(url, json={"day": day}).status_code == 422
    for extra in [{"user_id": "another"}, {"completed_at": None}]:
        assert client.put(url, json={**target, **extra}).status_code == 422
        assert client.request("DELETE", url, json=extra).status_code == 422
    assert client.put("study-plan/unknown", json=target).status_code == 404
    for method, body in [("PUT", target), ("DELETE", {})]:
        for headers in [{"origin": "https://untrusted.example"}, {"X-Nulvaryx": ""}]:
            assert client.request(method, url, json=body, headers=headers).status_code == 403
    assert client.get("study-plan").json() == {"items": []}
    with SessionLocal.begin() as db:
        db.delete(db.get(UserRole, (user["id"], "student")))
    for viewer, status in [(browser(), 401), (client, 403)]:
        assert viewer.get("study-plan").status_code == status
        assert viewer.put(url, json=target).status_code == status
        assert viewer.request("DELETE", url, json={}).status_code == status


def test_learning_export_binds_all_records_to_the_session():
    path = "users/me/export"
    assert browser().get(path).status_code == 401
    client, user = account()
    other, stranger = account()
    assert client.put(url, json=target).status_code == 200
    assert client.put(f"lessons/{tcp}/state", json={"note": "Review flow"}).status_code == 200
    response = client.get(path)
    assert response.headers["cache-control"] == "private, no-store"
    assert response.json() == {
        "account": user,
        "learning": client.get("progress").json(),
        "study_plan": client.get("study-plan").json(),
        "workspace": client.get("users/me/workspace").json(),
        "notifications": client.get("notifications").json(),
    }
    separate = other.get(path, params={"user_id": user["id"]}).json()
    assert separate["account"] == stranger
    assert separate["learning"]["notes"] == {} and separate["study_plan"] == {"items": []}
    with SessionLocal.begin() as db:
        db.delete(db.get(UserRole, (user["id"], "student")))
    limited = client.get(path).json()
    assert limited["learning"]["notes"] == {tcp: "Review flow"}
    assert limited["study_plan"] == {"items": []}
    assert client.request("DELETE", "users/me", json={"password": pword}).status_code == 200
    assert client.get(path).status_code == 401


def test_concurrent_scheduling_and_safe_rollback():
    client, _ = account()
    raw = client.cookies[COOKIE]

    def schedule(_):
        with browser() as tab:
            tab.cookies.set(COOKIE, raw)
            return tab.put(url, json=target).status_code

    with ThreadPoolExecutor(max_workers=4) as pool:
        assert list(pool.map(schedule, range(4))) == [200] * 4
    initial = client.get("study-plan").json()["items"]
    assert len(initial) == 1
    assert client.put(url, json=target).status_code == 200
    assert client.get("study-plan").json()["items"] == initial
    with pytest.raises(RuntimeError, match="Preserve study plans"):
        command.downgrade(Config("alembic.ini"), "0007")
    assert client.get("study-plan").json()["items"] == initial
    with SessionLocal.begin() as db:
        db.get(Lesson, tcp).published = False
    try:
        assert client.get("study-plan").json() == {"items": []}
        assert client.put(url, json=target).status_code == 404
    finally:
        with SessionLocal.begin() as db:
            db.get(Lesson, tcp).published = True
    assert client.put(url, json={"day": "2030-01-01"}).status_code == 200
    moved = client.get("study-plan").json()["items"]
    assert len(moved) == 1 and moved[0]["day"] == "2030-01-01"
    assert moved[0]["updated_at"] != initial[0]["updated_at"]
    assert client.request("DELETE", url, json={}).status_code == 200
