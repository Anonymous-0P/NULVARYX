from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from nx.db import SessionLocal
from nx.games import catalog as game_catalog
from nx.main import app
from nx.models import GameStar, LoginSession, Option, Question, User, UserRole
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
    assert {item["id"] for item in client.get("visualizations").json()} == {"dns", tcp}


def test_games_require_matching_revisions_and_valid_moves():
    client = browser()
    entries = game_catalog()
    draft = entries["first-byte"].model_copy(deep=True)
    headings = [g.section for g in draft.games]
    with pytest.raises(ValueError):
        draft.verify(draft.version + 1, headings)
    with pytest.raises(ValueError):
        draft.verify(draft.version, list(reversed(headings)))
    draft.games[1].id = draft.games[0].id
    with pytest.raises(ValueError):
        draft.verify(draft.version, headings)

    for key, entry in entries.items():
        for game in entry.games:
            bad = game.solution.copy()
            bad[0] = game.dial.max + 1 if game.dial else -1
            with pytest.raises(ValueError):
                type(game).model_validate({**game.model_dump(), "solution": bad})
            result = client.post(
                f"lessons/{key}/games/{game.id}", json={"moves": bad, "save": False}
            )
            assert result.status_code == 422


def test_every_section_has_a_playable_private_game():
    client, _ = account()
    games = game_catalog()
    assert set(games) == {row["id"] for row in client.get("lessons").json()}
    total = 0
    for key, entry in games.items():
        lesson = client.get(f"lessons/{key}").json()
        assert [g["section"] for g in lesson["games"]] == [
            s["heading"] for s in lesson["content"]["sections"]
        ]
        for board, game in zip(lesson["games"], entry.games, strict=True):
            assert set(board) == {
                "id",
                "kind",
                "title",
                "instruction",
                "section",
                "items",
                "slots",
                "dial",
            }
            url = f"lessons/{key}/games/{game.id}"
            moves = game.solution.copy()
            if game.kind == "collect":
                moves.reverse()
            response = client.post(url, json={"moves": moves, "save": True})
            assert response.json() == {
                "solved": True,
                "awarded": True,
                "feedback": game.explanation,
            }
            total += 1
    progress = client.get("progress").json()
    assert len(progress["stars"]) == total == sum(progress["game_counts"].values()) == 23
    assert progress["attempts"] == progress["xp"] == 0
    assert all(not r["completed_at"] for r in progress["records"])
    with pytest.raises(RuntimeError, match="Preserve earned stars"):
        command.downgrade(Config("alembic.ini"), "0006")
    assert client.get("progress").json()["stars"] == progress["stars"]


def test_game_denials_guest_play_and_concurrent_credit():
    guest = browser()
    client, learner = account()
    other, _ = account()
    game = game_catalog()["first-byte"].games[0]
    url = "lessons/first-byte/games/" + game.id
    valid = {"moves": game.solution, "save": True}
    assert guest.post(url, json=valid).status_code == 401
    for viewer in (guest, client):
        result = viewer.post(url, json={**valid, "save": False}).json()
        assert result["solved"] and not result["awarded"]
    assert other.post(url, json={**valid, "user_id": learner["id"]}).status_code == 422
    assert (
        client.post(url, json=valid, headers={"origin": "https://example.org"}).status_code == 403
    )
    for bad in ([], [0], [1, 1, 2], [True, 0, 2], [-1, 1, 2], [0, 1, 3]):
        assert client.post(url, json={**valid, "moves": bad}).status_code == 422
    assert client.post(url + "-unknown", json=valid).status_code == 404
    assert client.post(url.replace("first-byte", "draft"), json=valid).status_code == 404
    wrong = list(reversed(game.solution))
    result = client.post(url, json={"save": True, "moves": wrong}).json()
    assert result == {"solved": False, "awarded": False, "feedback": game.hint}
    assert client.get("progress").json()["stars"] == []
    raw = client.cookies[COOKIE]

    def submit(_):
        with browser() as tab:
            tab.cookies.set(COOKIE, raw)
            return tab.post(url, json=valid).json()["awarded"]

    with ThreadPoolExecutor(max_workers=4) as pool:
        assert sum(pool.map(submit, range(4))) == 1
    saved = client.get("progress").json()["stars"]
    assert len(saved) == 1
    assert not client.post(url, json=valid).json()["awarded"]
    assert client.get("progress").json()["stars"] == saved
    assert other.get("progress").json()["stars"] == []
    with SessionLocal.begin() as db:
        db.delete(db.get(User, learner["id"]))
    assert client.post(url, json=valid).status_code == 401
    with SessionLocal() as db:
        assert not db.scalar(select(GameStar).where(GameStar.user_id == learner["id"]))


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


def test_firebase_account_lifecycle(monkeypatch):
    from nx import firebase
    from nx.db import settings

    monkeypatch.setattr(settings(), "auth_provider", "firebase")
    email = uuid4().hex + "@example.org"
    credentials = {"email": email, "password": pword}
    record = {"email": email, "localId": "uid-test", "passwordUpdatedAt": 1000.0}
    events = []

    def provider(action, **body):
        events.append(body.get("requestType", action))
        if action in ("signUp", "signInWithPassword"):
            assert body == {**credentials, "returnSecureToken": True}
            return {"localId": record["localId"], "idToken": "private-token"}
        if action == "lookup":
            assert body["idToken"] == "private-token"
            return {"users": [record.copy()]}
        if action == "sendOobCode":
            return {}
        assert action == "delete" and body["idToken"] == "private-token"
        return {}

    monkeypatch.setattr(firebase, "call", provider)
    client = browser()
    signup = client.post("auth/register", json={**credentials, "name": "Student"})
    assert signup.status_code == 201 and signup.json()["firebase"]
    assert "private-token" not in signup.text and events[-1] == "VERIFY_EMAIL"
    assert client.post("auth/resend", json={}).status_code == 403
    assert client.post("auth/resend", json={"password": pword}).status_code == 200
    assert client.post("auth/forgot", json={"email": email}).status_code == 200
    assert events[-1] == "PASSWORD_RESET"
    assert (
        client.post("auth/reset", json={"token": "a" * 43, "password": pword}).status_code == 400
    )
    record.update(emailVerified=True, passwordUpdatedAt=2000)
    other = browser()
    login = other.post("auth/login", json=credentials)
    assert login.json()["verified"] and login.json()["id"] == signup.json()["id"]
    assert client.get("users/me").json() is None
    record["localId"] = "different-uid"
    assert client.post("auth/login", json=credentials).status_code == 401
    assert other.request("DELETE", "users/me", json={"password": pword}).status_code == 403
    assert "delete" not in events
    record["localId"] = "uid-test"
    with SessionLocal.begin() as db:
        user = db.get(User, login.json()["id"])
        assert user.password_hash is None
        user.disabled = True
    assert client.post("auth/login", json=credentials).status_code == 401
    with SessionLocal.begin() as db:
        db.get(User, login.json()["id"]).disabled = False
    assert other.request("DELETE", "users/me", json={"password": pword}).status_code == 200
    assert events[-1] == "delete"
    assert other.get("users/me").json() is None


def test_firebase_never_links_local_account_or_falls_back(monkeypatch):
    from nx import firebase
    from nx.db import settings

    client, user = account()
    assert client.post("auth/resend", json={}).status_code == 200
    monkeypatch.setattr(settings(), "auth_provider", "firebase")
    assert client.get("users/me").json() is None
    credentials = {"email": user["email"], "password": pword}
    monkeypatch.setattr(
        firebase,
        "authenticate",
        lambda *a, **kw: firebase.Identity("firebase-other", "token", True, 1000),
    )
    assert client.post("auth/login", json=credentials).status_code == 401
    assert client.post("auth/register", json={**credentials, "name": "Other"}).status_code == 409


def test_firebase_outage_redacts_credentials(monkeypatch):
    from nx import firebase
    from nx.db import settings

    monkeypatch.setattr(settings(), "auth_provider", "firebase")

    def disconnected(*args, **kwargs):
        raise OSError("private details")

    monkeypatch.setattr(firebase.HTTPSConnection, "request", disconnected)
    response = browser().post(
        "auth/login", json={"email": "student@example.org", "password": pword}
    )
    assert response.status_code == 503
    assert "private" not in response.text and pword not in response.text


def test_google_sign_in_and_denials(monkeypatch):
    import json
    from base64 import urlsafe_b64encode
    from time import time

    from nx import firebase
    from nx.db import settings
    from pydantic import SecretStr

    client = browser()
    email = uuid4().hex + "@example.org"
    record = {
        "email": email,
        "localId": "google-student",
        "emailVerified": True,
        "displayName": "Google Student",
    }
    deleted = []

    def provider(action, **body):
        if action == "lookup":
            return {"users": [record.copy()]}
        assert action == "delete"
        deleted.append(True)
        return {}

    def proof(**changes):
        claims = {
            "sub": record["localId"],
            "email": email,
            "email_verified": True,
            "aud": "nulvaryx-c07fb",
            "iss": "https://securetoken.google.com/nulvaryx-c07fb",
            "firebase": {"sign_in_provider": "google.com"},
            "auth_time": int(time()),
            **changes,
        }
        payload = urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip("=")
        return {"id_token": f"header.{payload}.{uuid4().hex}"}

    assert client.get("auth/google/config").json() is None
    assert client.post("auth/google", json=proof()).status_code == 403
    monkeypatch.setattr(settings(), "auth_provider", "firebase")
    monkeypatch.setattr(settings(), "firebase_web_api_key", SecretStr("public-test-key"))
    monkeypatch.setattr(firebase, "call", provider)
    assert client.get("auth/google/config").json()["apiKey"] == "public-test-key"
    for invalid in [
        proof(sub="wrong"),
        proof(aud="other-project"),
        proof(email_verified=False),
        proof(auth_time=int(time()) - 601),
        proof(firebase={"sign_in_provider": "password"}),
    ]:
        assert client.post("auth/google", json=invalid).status_code == 401
        assert client.get("users/me").json() is None
    body = proof()
    result = client.post("auth/google", json=body)
    assert result.status_code == 200 and result.json()["verified"]
    assert result.json()["name"] == "Google Student" and not result.json()["admin"]
    assert "HttpOnly" in result.headers["set-cookie"] and body["id_token"] not in result.text
    assert browser().post("auth/google", json=body).status_code == 401
    assert client.request("DELETE", "users/me", json=body).status_code == 401
    record["localId"] = "other-google"
    assert browser().post("auth/google", json=proof()).status_code == 401
    assert client.request("DELETE", "users/me", json=proof()).status_code == 403
    assert not deleted
    record["localId"] = "google-student"
    assert client.post("auth/google", json=proof()).json()["id"] == result.json()["id"]
    assert client.request("DELETE", "users/me", json=proof()).status_code == 200
    assert deleted == [True]
