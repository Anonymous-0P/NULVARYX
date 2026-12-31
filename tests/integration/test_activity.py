from datetime import UTC, datetime, timedelta

from nx.db import SessionLocal
from nx.models import Attempt, GameStar, MachineSolve, Option, Question
from sqlalchemy import select
from test_academy import account, browser, tcp

url = "progress/activity"


def test_activity_privacy_retry_and_badge_notification():
    assert browser().get(url).status_code == 401
    client, user = account()
    other, _ = account()
    initial = client.get(url)
    assert "no-store" in initial.headers["cache-control"]
    empty = initial.json()
    assert empty["level"] == 1 and empty["next_level_xp"] == 100
    assert all(not b["earned_at"] for b in empty["badges"])
    assert client.post(url, json={"xp": 500}).status_code == 405
    with SessionLocal() as db:
        answers = {
            o.question_id: o.id
            for o in db.scalars(
                select(Option)
                .join(Question)
                .where(Question.quiz_id == tcp, Option.correct.is_(True))
            )
        }
    for _ in range(2):
        assert client.post("quizzes/" + tcp + "/attempts", json={"answers": answers}).is_success
    earned = client.get(url).json()
    assert earned["xp"] == 100 and earned["level"] == 2
    assert earned["days"][-1]["passes"] == earned["days"][-1]["attempts"] == 2
    assert [m["current"] for m in earned["daily"]] == [1, 1]
    assert [m["current"] for m in earned["weekly"]] == [1, 1]
    badges = [b for b in earned["badges"] if b["earned_at"]]
    assert len(badges) == 1 and badges[0]["id"] == "first-pass"
    completed = client.get("progress").json()["records"][0]["completed_at"]
    assert datetime.fromisoformat(badges[0]["earned_at"]) == datetime.fromisoformat(completed)
    assert other.get(url, params={"user_id": user["id"]}).json() == empty
    items = client.get("notifications").json()["items"]
    assert [i["kind"] for i in items] == ["completed", "badge"]
    assert items[1]["badge_id"] == "first-pass" and items[1]["lesson_id"] is None
    assert other.get("notifications").json()["unread"] == 0
    assert client.post("auth/logout", json={}).is_success
    assert client.get(url).status_code == 401


def test_activity_utc_boundaries_and_distinct_credits(monkeypatch):
    client, user = account()
    today = datetime(2028, 1, 5, 13, tzinfo=UTC)
    monkeypatch.setattr("nx.activity.now", lambda: today)
    monday = datetime(2028, 1, 3, tzinfo=UTC)
    first = monday - timedelta(weeks=12)
    with SessionLocal.begin() as db:
        for date in [
            first - timedelta(microseconds=1),
            first,
            monday - timedelta(microseconds=1),
            monday,
        ]:
            db.add(Attempt(user_id=user["id"], quiz_id=tcp, score=1, total=3, created_at=date))
        db.add(
            GameStar(
                user_id=user["id"],
                lesson_id=tcp,
                game="test",
                created_at=monday + timedelta(days=1),
            )
        )
        db.add(MachineSolve(user_id=user["id"], machine="atlas", objective=1, created_at=today))
    data = client.get(url).json()
    assert len(data["days"]) == 87 and data["days"][0]["attempts"] == 1
    assert sum(d["attempts"] for d in data["days"]) == 3
    assert data["days"][-2]["stars"] == 1 and data["days"][-1]["flags"] == 1
    assert [m["current"] for m in data["weekly"]] == [3, 0]
    assert {b["id"] for b in data["badges"] if b["earned_at"]} == {"first-star", "first-flag"}
    assert data["xp"] == 0
    monkeypatch.setattr("nx.activity.now", lambda: monday + timedelta(weeks=1))
    assert [m["current"] for m in client.get(url).json()["weekly"]] == [0, 0]
