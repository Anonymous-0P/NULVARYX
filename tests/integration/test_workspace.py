from concurrent.futures import ThreadPoolExecutor

import pytest
from alembic import command
from alembic.config import Config
from nx.db import SessionLocal
from nx.models import Audit, WorkspacePreference
from nx.security import COOKIE
from sqlalchemy import func, select
from test_academy import account, browser, pword

url = "users/me/workspace"
layout = {
    "widgets": ["activity", "skills", "study"],
    "start_tab": "bookmarks",
    "calendar_view": "month",
    "revision": 0,
}


def test_workspace_private_preferences_and_recovery():
    client, owner = account()
    other, _ = account()
    initial = client.get(url)
    assert initial.headers["cache-control"] == "private, no-store"
    assert initial.json()["revision"] == 0
    assert client.put(url, json=initial.json()).json() == initial.json()
    assert client.put(url, json=layout).json() == {**layout, "revision": 1}
    saved = client.get(url).json()
    assert client.put(url, json=saved).json() == saved
    assert client.put(url, json={**layout, "widgets": ["record"]}).status_code == 409
    assert other.get(url, params={"user_id": owner["id"]}).json() == initial.json()
    assert client.get("users/me/export").json()["workspace"] == saved
    assert client.get("progress").json()["xp"] == 0
    with SessionLocal() as db:
        assert (
            db.scalar(
                select(func.count(Audit.id)).where(
                    Audit.user_id == owner["id"], Audit.action == "workspace.updated"
                )
            )
            == 1
        )
    with pytest.raises(RuntimeError, match="Preserve workspace preferences"):
        command.downgrade(Config("alembic.ini"), "0009")
    assert client.get(url).json() == saved
    assert client.request("DELETE", "users/me", json={"password": pword}).status_code == 200
    with SessionLocal() as db:
        assert db.get(WorkspacePreference, owner["id"]) is None


def test_workspace_rejects_invalid_layouts_and_foreign_requests():
    assert browser().get(url).status_code == 401
    assert browser().put(url, json=layout).status_code == 401
    client, owner = account()
    for bad in (
        {"revision": True},
        {"revision": -1},
        {"user_id": owner["id"]},
        {"calendar_view": "hour"},
        {"start_tab": "user"},
        {"widgets": []},
        {"widgets": ["study", "study"]},
        {"widgets": ["admin"]},
    ):
        assert client.put(url, json={**layout, **bad}).status_code == 422
    for headers in ({"origin": "https://other.example"}, {"X-Nulvaryx": ""}):
        assert client.put(url, json=layout, headers=headers).status_code == 403
    assert client.get(url).json()["revision"] == 0
    assert client.post("auth/logout", json={}).status_code == 200
    assert client.put(url, json=layout).status_code == 401


def test_workspace_concurrent_first_write():
    client, _ = account()
    raw = client.cookies[COOKIE]

    def save(tab):
        with browser() as device:
            device.cookies.set(COOKIE, raw)
            return device.put(url, json={**layout, "start_tab": tab}).status_code

    try:
        with ThreadPoolExecutor(max_workers=2) as pool:
            assert sorted(pool.map(save, ["recent", "path"])) == [200, 409]
        assert client.get(url).json()["revision"] == 1
    finally:
        client.request("DELETE", "users/me", json={"password": pword})
