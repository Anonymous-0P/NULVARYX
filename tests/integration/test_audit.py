from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from nx.db import SessionLocal
from nx.main import app
from nx.models import Audit, User, UserRole

origin = "http://localhost:3000"
route = "/api/v1/admin/audit/search"


@pytest.fixture
def account():
    client = TestClient(app, base_url=origin, headers={"Origin": origin, "X-Nulvaryx": "1"})
    registration = client.post(
        "/api/v1/auth/register",
        json={"email": uuid4().hex + "@example.org", "name": "Student", "password": uuid4().hex},
    )
    assert registration.status_code == 201
    return client, registration.json()["id"]


def test_audit_search_requires_verified_admin_and_trusted_origin(account):
    client, actor = account
    assert TestClient(app, headers=client.headers).post(route, json={}).status_code == 401
    assert client.post(route, json={}).status_code == 403
    with SessionLocal.begin() as db:
        db.add(UserRole(user_id=actor, role_id="platform-admin"))
    assert client.post(route, json={}).status_code == 403
    with SessionLocal.begin() as db:
        db.get(User, actor).verified = True
    assert (
        client.post(route, json={}, headers={"Origin": "https://other.test"}).status_code == 403
    )
    assert client.post(route, json={}, headers={"X-Nulvaryx": ""}).status_code == 403
    assert client.post(route, json={}).status_code == 200
    with SessionLocal.begin() as db:
        db.delete(db.get(UserRole, (actor, "platform-admin")))
    assert client.post(route, json={}).status_code == 403


def test_audit_exact_filters_inclusive_utc_days_and_paging(account):
    client, actor = account
    start = datetime(2020, 2, 29, tzinfo=UTC)
    next_day = start + timedelta(days=1)
    step = timedelta(microseconds=1)
    subject = uuid4().hex
    with SessionLocal.begin() as db:
        db.get(User, actor).verified = True
        db.add(UserRole(user_id=actor, role_id="platform-admin"))
        for at in [start - step, *([start] * 19), next_day - step, next_day]:
            db.add(Audit(user_id=actor, action="access.enabled", subject=subject, created_at=at))
        db.add(Audit(user_id=actor, action="access.disabled", subject=subject, created_at=start))
        db.add(
            Audit(user_id=actor, action="access.enabled", subject=subject + "X", created_at=start)
        )
        db.add(Audit(user_id=None, action="access.enabled", subject=subject, created_at=start))

    filters = {
        "action": "access.enabled",
        "actor_id": actor,
        "subject": subject,
        "start": "2020-02-29",
        "end": "2020-02-29",
    }
    result = client.post(route, json=filters)
    assert result.status_code == 200
    assert "no-store" in result.headers["cache-control"]
    page = result.json()
    assert {"access.enabled", "access.disabled"} <= set(page["actions"])
    assert len(page["items"]) == 20 and not page["has_next"]
    assert all(
        set(row) == {"id", "action", "user_id", "subject", "created_at"}
        and row["user_id"] == actor
        and row["subject"] == subject
        and row["action"] == "access.enabled"
        for row in page["items"]
    )
    assert datetime.fromisoformat(page["items"][0]["created_at"]) == next_day - step
    assert datetime.fromisoformat(page["items"][-1]["created_at"]) == start
    ties = [row["id"] for row in page["items"][1:]]
    assert ties == sorted(ties)
    del filters["end"]
    first = client.post(route, json=filters).json()
    second = client.post(route, json={**filters, "page": 2}).json()
    assert first["has_next"] and not second["has_next"]
    assert len(second["items"]) == 1 and second["items"][0]["id"] == ties[-1]
    assert second["items"][0] not in first["items"]
    assert client.post(route, json={"subject": "missing"}).json()["items"] == []
    assert client.get("/api/v1/admin/audit").json() == client.post(route, json={}).json()["items"]
    for invalid in [
        {"start": "2024-01-02", "end": "2024-01-01"},
        {"start": "2024-02-30"},
        {"end": 0},
        {"actor_id": "partial"},
        {"action": "access.%"},
        {"subject": "x" * 81},
        {"email": "private@example.org"},
        {"page": True},
        {"page": 0},
        {"page": 10001},
    ]:
        assert client.post(route, json=invalid).status_code == 422
