from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from nx.db import SessionLocal
from nx.main import app
from nx.models import LoginSession, Option, Question, User, UserRole
from nx.security import COOKIE, now
from sqlalchemy import select

base = "/api/v1"
pword = "test account passphrase 01"
origin = "http://localhost:3000"
profile = {
    "experience": "New",
    "networking": "New",
    "programming": "New",
    "linux": "New",
    "goal": "Study networking",
    "job": "Exploring",
    "interest": "Defend systems",
    "hours": 4,
    "placement": None,
}
tcp = "tcp-handshake"


def browser():
    return TestClient(
        app, base_url=origin + base + "/", headers={"origin": origin, "X-Nulvaryx": "1"}
    )


def account():
    client = browser()
    data = {"name": "Learner", "email": uuid4().hex + "@example.org", "password": pword}
    response = client.post("auth/register", json=data)
    assert response.status_code == 201, response.text
    assert "HttpOnly" in response.headers["set-cookie"]
    return client, response.json()


def token_for(mailbox, email, purpose):
    return next(
        path.read_text().split("#token=")[1].split()[0]
        for path in mailbox.glob(f"*-{purpose}-*.txt")
        if email in path.read_text()
    )


def test_security_boundary():
    client = browser()
    assert client.get("progress").status_code == 401
    assert (
        client.post(
            "auth/login", json={}, headers={"origin": "https://untrusted.example"}
        ).status_code
        == 403
    )
    assert (
        client.post(
            "auth/register", json={"password": "secret", "role": "platform-admin"}
        ).status_code
        == 422
    )
    assert "secret" not in client.post("auth/register", json={"password": "secret"}).text
    assert client.post("auth/logout", json={}, headers={"x-nulvaryx": ""}).status_code == 403
    assert client.get("users/me").json() is None


def test_catalog_has_no_scoring_data():
    client = browser()
    assert len(client.get("learning-paths").json()) == 3
    assert len(client.get("courses").json()) == 5
    lessons = client.get("lessons").json()
    assert len(lessons) == 11
    for item in lessons:
        lesson = client.get("lessons/" + item["id"]).json()
        assert len(lesson["questions"]) >= 2
        for q in lesson["questions"]:
            assert all(set(o) == {"id", "label"} for o in q["options"])
            assert "hint" not in q
    assert client.get("lessons/draft").status_code == 404
    assert len(client.get("visualizations").json()) == 1


def test_notes_sessions_and_path_changes():
    client, user = account()
    other, _ = account()
    assert (
        client.post("learning-paths/recommend", json=profile).json()["path_id"] == "foundations"
    )
    assert (
        client.put("users/me/profile", json={**profile, "path_id": "defense"}).status_code == 200
    )
    url = "lessons/tcp-handshake/state"
    assert (
        client.put(
            url, json={"note": "<script>test</script>", "step": 2, "bookmark": True}
        ).status_code
        == 200
    )
    assert other.put(url, json={"user_id": user["id"], "note": "changed"}).status_code == 422
    assert other.get("progress").json()["notes"] == {}
    assert (
        client.put("users/me/profile", json={**profile, "path_id": "foundations"}).status_code
        == 200
    )
    raw = client.cookies[COOKIE]
    session = client.get("auth/sessions").json()[0]
    assert other.request("DELETE", "auth/sessions/" + session["id"], json={}).status_code == 404
    assert client.post("auth/logout", json={}).status_code == 200
    client.cookies.set(COOKIE, raw)
    assert client.get("progress").status_code == 401
    client.cookies.clear()
    assert (
        client.post("auth/login", json={"email": user["email"], "password": pword}).status_code
        == 200
    )
    data = client.get("progress").json()
    assert data["notes"][tcp] == "<script>test</script>" and data["bookmarks"] == [tcp]
    assert data["records"][0]["step"] == 2 and data["profile"]["path_id"] == "foundations"
    assert client.request("DELETE", "users/me", json={"password": pword}).status_code == 200
    assert client.get("progress").status_code == 401


def test_verification_reset_and_session_expiry(mailbox):
    client, user = account()
    email = user["email"]
    verify = token_for(mailbox, email, "verify")
    assert client.post("auth/verify", json={"token": verify}).status_code == 200
    assert client.post("auth/verify", json={"token": verify}).status_code == 400
    client.post("auth/forgot", json={"email": email})
    new_password = pword + "new"
    reset = {"password": new_password, "token": token_for(mailbox, email, "reset")}
    second = browser()
    assert second.post("auth/reset", json=reset).status_code == 200
    assert second.post("auth/reset", json=reset).status_code == 400
    assert client.get("progress").status_code == 401
    assert client.post("auth/login", json={"email": email, "password": pword}).status_code == 401
    assert (
        client.post("auth/login", json={"email": email, "password": new_password}).status_code
        == 200
    )
    with SessionLocal.begin() as db:
        record = db.scalar(select(LoginSession).where(LoginSession.user_id == user["id"]))
        assert record.token_hash != client.cookies[COOKIE]
        record.expires_at = now() - timedelta(seconds=1)
    assert client.get("progress").status_code == 401


def test_grading_is_atomic():
    client, _user = account()
    uri = f"quizzes/{tcp}/attempts"
    assert client.post(uri, json={"answers": {"a": "fake"}}).status_code == 422
    with SessionLocal() as db:
        rows = db.scalars(select(Option).join(Question).where(Question.quiz_id == tcp)).all()
        correct = {o.question_id: o.id for o in rows if o.correct}
        wrong = {o.question_id: o.id for o in rows if not o.correct}
    assert client.post(uri, json={"answers": wrong}).json()["score"] == 0
    assert client.get("progress").json()["xp"] == 0

    def submit(_):
        another = browser()
        another.cookies.set(COOKIE, client.cookies[COOKIE])
        return another.post(uri, json={"answers": correct}).json()["awarded"]

    with ThreadPoolExecutor(max_workers=3) as pool:
        assert sorted(pool.map(submit, range(3))) == [0, 0, 100]
    data = client.get("progress").json()
    assert data["xp"] == 100 and data["streak"] == 1 and data["attempts"] == 4
    assert data["week"][-1]["completions"] == 1


def test_admin_access():
    client, user = account()
    other, student = account()
    assert client.get("admin/users").status_code == 403
    with SessionLocal.begin() as db:
        db.get(User, user["id"]).verified = True
        db.add(UserRole(user_id=user["id"], role_id="platform-admin"))
    assert client.get("admin/overview").status_code == 200
    assert client.patch("admin/users/" + user["id"], json={"disabled": True}).status_code == 403
    assert (
        client.patch("admin/users/" + student["id"], json={"disabled": True}).status_code == 200
    )
    assert other.get("progress").status_code == 401
    assert client.get("admin/audit").json()[0]["action"] == "access.disabled"


def test_throttling():
    client = browser()
    for _ in range(12):
        assert client.post("auth/forgot", json={"email": "nobody@example.org"}).status_code == 200
    assert client.post("auth/forgot", json={"email": "nobody@example.org"}).status_code == 429


def test_parameter_resume_and_validation():
    client, _ = account()
    payload = {"simulation": {"client": 400, "server": 900}, "step": 2}
    assert client.put("lessons/tcp-handshake/state", json=payload).status_code == 200
    assert (
        client.put("lessons/tcp-handshake/state", json={"note": "Keep parameters"}).status_code
        == 200
    )
    saved = client.get("progress").json()["records"][0]
    assert saved["simulation"] == payload["simulation"] and saved["step"] == 2
    assert client.put("lessons/dns/state", json=payload).status_code == 422
    assert (
        client.put(
            "lessons/tcp-handshake/state", json={"simulation": {"client": 0, "server": -2}}
        ).status_code
        == 422
    )


def test_all_graded_modules():
    client, _ = account()
    for item in client.get("lessons").json():
        key = item["id"]
        with SessionLocal() as db:
            answers = {
                o.question_id: o.id
                for o in db.scalars(
                    select(Option)
                    .join(Question)
                    .where(Question.quiz_id == key, Option.correct.is_(True))
                )
            }
        result = client.post(f"quizzes/{key}/attempts", json={"answers": answers}).json()
        assert result["score"] == result["total"] >= 2 and result["awarded"] == 100
    state = client.get("progress").json()
    assert state["xp"] == 1100 and len(state["records"]) == 11
