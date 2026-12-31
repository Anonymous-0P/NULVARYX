from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pytest
from alembic import command
from alembic.config import Config
from nx.db import SessionLocal
from nx.models import UserRole
from nx.notification_models import NotificationPreference, NotificationState
from nx.security import COOKIE, now
from sqlalchemy import select
from test_academy import account, browser, pword, tcp

feed = "notifications"
prefs = feed + "/preferences"
bulk = feed + "/read-all"
settings = {"reminders": True, "completions": True, "badges": True}


def target(client, days=0, lesson=tcp):
    day = now().date() + timedelta(days=days)
    assert client.put(f"study-plan/{lesson}", json={"day": day.isoformat()}).is_success


def test_notifications_are_owner_scoped_and_reject_invalid_writes():
    anon = browser()
    assert anon.get(feed).status_code == 401
    client, user = account()
    other, _ = account()
    target(client)
    target(other)
    item = client.get(feed).json()["items"][0]
    assert item["kind"] == "today"
    url = feed + "/" + item["id"]
    for method, path, body in [
        ("PUT", prefs, settings),
        ("PATCH", url, {"state": "archived"}),
        ("DELETE", url, {}),
        ("POST", bulk, {}),
    ]:
        assert anon.request(method, path, json=body).status_code == 401
        for headers in [{"origin": "https://foreign.example"}, {"X-Nulvaryx": ""}]:
            assert client.request(method, path, headers=headers, json=body).status_code == 403
        assert (
            client.request(method, path, json={**body, "user_id": user["id"]}).status_code == 422
        )
    assert other.patch(url, json={"state": "read"}).status_code == 404
    assert other.request("DELETE", url, json={}).status_code == 404
    assert client.patch(url, json={"state": "deleted"}).status_code == 422
    assert client.put(prefs, json={**settings, "badges": 1}).status_code == 422
    assert client.get(feed).json()["unread"] == 1
    with SessionLocal.begin() as db:
        db.delete(db.get(UserRole, (user["id"], "student")))
    assert client.get(feed).json()["items"] == []
    assert client.patch(url, json={"state": "read"}).status_code == 404
    assert other.get(feed).json()["unread"] == 1
    for viewer in (client, other):
        viewer.request("DELETE", "users/me", json={"password": pword})


def test_notification_lifecycle_bulk_preferences_and_rollback():
    client, owner = account()
    try:
        assert client.get(feed).json() == {"unread": 0, "preferences": settings, "items": []}
        target(client, 8)
        assert client.get(feed).json()["items"] == []
        target(client, 7)
        target(client, -2, "first-byte")
        result = client.get(feed)
        assert "no-store" in result.headers["cache-control"]
        assert [i["kind"] for i in result.json()["items"]] == ["overdue", "upcoming"]
        old = feed + "/" + result.json()["items"][0]["id"]
        assert client.patch(old, json={"state": "archived"}).is_success
        assert client.post(bulk, json={}).is_success
        result = client.get(feed).json()
        assert result["unread"] == 0
        assert [i["state"] for i in result["items"]] == ["archived", "read"]
        assert client.patch(old, json={"state": "unread"}).is_success
        assert client.put(prefs, json={**settings, "reminders": False}).is_success
        assert client.get(feed).json()["items"] == []
        assert client.put(prefs, json=settings).is_success
        assert client.get(feed).json()["unread"] == 1
        assert client.request("DELETE", old, json={}).is_success
        assert len(client.get(feed).json()["items"]) == 1
        target(client, 1, "first-byte")
        assert client.patch(old, json={"state": "unread"}).status_code == 404
        assert client.get(feed).json()["unread"] == 1
        token = client.cookies[COOKIE]

        def mark(_):
            with browser() as viewer:
                viewer.cookies.set(COOKIE, token)
                return viewer.post(bulk, json={}).status_code

        with ThreadPoolExecutor(max_workers=3) as pool:
            assert list(pool.map(mark, range(3))) == [200] * 3
        assert client.get(feed).json()["unread"] == 0
        with pytest.raises(RuntimeError, match="Preserve notification choices"):
            command.downgrade(Config("alembic.ini"), "0008")
        assert client.get("users/me/export").json()["notifications"] == client.get(feed).json()
    finally:
        client.request("DELETE", "users/me", json={"password": pword})
    with SessionLocal() as db:
        assert db.get(NotificationPreference, owner["id"]) is None
        assert (
            db.scalar(select(NotificationState).where(NotificationState.user_id == owner["id"]))
            is None
        )
