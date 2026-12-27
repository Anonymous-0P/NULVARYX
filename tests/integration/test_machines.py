import gzip
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from hashlib import sha256
from string import ascii_lowercase

import pytest
from nx.db import SessionLocal, settings
from nx.guest import records
from nx.lab_catalog import CASES, Case
from nx.models import Audit, MachineActivity, MachineRun, MachineSolve, User, UserRole
from nx.security import COOKIE, now
from pydantic import ValidationError
from sqlalchemy import delete, select
from test_academy import account, browser, pword

start = {"machine": "atlas", "accept_policy": True}


def launch(client, machine="atlas"):
    response = client.post("machines/start", json={**start, "machine": machine})
    assert response.status_code == 201
    assert set(response.json()) == {"id", "machine", "expires_at"}
    return "machines/" + response.json()["id"]


def proofs(user):
    with SessionLocal() as db:
        run = db.get(MachineRun, user["id"])
        return ["NX{" + sha256(line.encode()).hexdigest()[:20] + "}" for line in records(run)]


def test_catalog_is_public_and_excludes_private_records():
    response = browser().get("machines/catalog")
    assert response.status_code == 200
    public = response.json()
    assert len(public) == len(CASES) == 15
    assert sum(len(item["objectives"]) for item in public) == 50
    assert {item["id"] for item in public} == set(CASES)
    assert {item["level"] for item in public} == {"Beginner", "Intermediate", "Advanced"}
    for item in public:
        assert set(item) == {"id", "name", "level", "brief", "topic", "objectives"}
        case = CASES[item["id"]]
        assert item["objectives"] == [[title, hint] for _, title, hint in case.objectives]
    assert "NX{" not in response.text and "@" not in response.text


def test_case_validation_rejects_ambiguous_or_unsafe_guest_files():
    original = CASES["atlas"].model_dump()
    for extra in (
        {"../init": "outside"},
        {"dir//file": "ambiguous"},
        {"README/more": "reserved"},
        {"surveys": "collision"},
        {"duplicate": "@c@"},
    ):
        with pytest.raises(ValidationError):
            Case.model_validate({**original, "files": {**original["files"], **extra}})
    with pytest.raises(ValidationError):
        Case.model_validate({**original, "objectives": [original["objectives"][0]] * 2})


def test_all_objectives_and_private_activity_across_sessions(monkeypatch):
    client, user = account()
    stranger, _ = account()
    for i, (slug, case) in enumerate(CASES.items()):
        # Advance rate windows without removing any access or quota checks.
        monkeypatch.setattr("nx.security.time", lambda i=i: 10000 + i * 300)
        url = launch(client, slug)
        media = gzip.decompress(client.post(url + "/boot", json={}).content)
        assert case.brief.encode() in media
        candidates = proofs(user)
        for number, (slot, _, _) in enumerate(case.objectives, 1):
            flag = candidates[ascii_lowercase.index(slot)]
            assert flag.encode() not in media
            assert client.post(url + "/flags", json={"flag": flag}).json() == {
                "objective": number,
                "newly_solved": True,
            }
        assert client.request("DELETE", url, json={}).status_code == 200
    state = client.get("machines").json()
    assert state["active"] is None
    assert len(state["solves"]) == state["labs"]["total_flags"] == 50
    assert state["labs"]["completed_machines"] == state["labs"]["total_machines"] == 15
    activity = state["labs"]["activity"]
    assert len(activity) == 15
    for entry in activity:
        assert set(entry) == {"machine", "starts", "submissions", "updated_at"}
        assert entry["starts"] == 1
        assert entry["submissions"] == len(CASES[entry["machine"]].objectives)
    progress = client.get("progress").json()
    assert progress["labs"] == state["labs"] and progress["xp"] == 0
    assert stranger.get("progress").json()["labs"]["activity"] == []
    assert stranger.get("machines").json()["labs"]["completed_machines"] == 0


def test_origin_permission_policy_and_disabled_machines(monkeypatch):
    assert browser().get("machines").status_code == 401
    assert browser().post("machines/start", json=start).status_code == 401
    client, user = account()
    for extra, status in [
        ({"machine": "external"}, 422),
        ({"user_id": "another"}, 422),
        ({"accept_policy": 1}, 422),
        ({"accept_policy": False}, 403),
    ]:
        assert client.post("machines/start", json={**start, **extra}).status_code == status
    assert (
        client.post(
            "machines/start", json=start, headers={"origin": "https://untrusted.example"}
        ).status_code
        == 403
    )
    url = launch(client)
    assert client.post(url + "/boot", json={"command": "echo"}).status_code == 422
    monkeypatch.setattr(settings(), "local_machines", False)
    assert client.get("machines").json()["active"] is None
    assert client.post(url + "/boot", json={}).status_code == 403
    assert client.post(url + "/flags", json={"flag": "x"}).status_code == 403
    monkeypatch.setattr(settings(), "local_machines", True)
    monkeypatch.setattr(settings(), "app_env", "production")
    assert client.get("machines").json()["enabled"] is False
    assert client.post("machines/start", json=start).status_code == 403
    monkeypatch.setattr(settings(), "app_env", "testing")
    with SessionLocal.begin() as db:
        db.execute(delete(UserRole).where(UserRole.user_id == user["id"]))
    assert client.get("machines").status_code == 403
    assert client.post(url + "/boot", json={}).status_code == 403
    assert client.request("DELETE", url, json={}).status_code == 403


def test_private_boot_cross_account_and_replay():
    owner, user = account()
    other, _ = account()
    url = launch(owner)
    other_url = launch(other)
    report, distractor, shift, _ = proofs(user)
    state = owner.get("machines")
    assert "seed" not in state.text and shift not in state.text
    assert user["id"] not in state.text
    boot = owner.post(url + "/boot", json={})
    assert boot.headers["cache-control"] == "private, no-store"
    assert boot.headers["content-type"] == "application/octet-stream"
    image = gzip.decompress(boot.content)
    assert image.startswith(b"070701") and shift.encode() not in image
    assert owner.post(url + "/boot", json={}).content == boot.content
    assert other.post(url + "/boot", json={}).status_code == 404
    assert other.post(url + "/flags", json={"flag": shift}).status_code == 404
    assert other.request("DELETE", url, json={}).status_code == 404
    assert other.post(other_url + "/flags", json={"flag": shift}).json()["objective"] is None
    assert owner.post(url + "/flags", json={"flag": distractor}).json()["objective"] is None
    assert owner.post(url + "/flags", json={"flag": "☃"}).json()["objective"] is None
    assert owner.post(url + "/flags", json={"flag": report, "objective": 1}).status_code == 422
    assert owner.post(url + "/flags", json={"flag": report}).json()["objective"] == 2
    assert owner.post(url + "/flags", json={"flag": shift}).json()["newly_solved"]
    assert owner.request("DELETE", url, json={}).status_code == 200
    assert owner.post(url + "/flags", json={"flag": shift}).status_code == 404
    fresh = launch(owner)
    assert owner.post(fresh + "/flags", json={"flag": shift}).json()["objective"] is None
    assert len(owner.get("machines").json()["solves"]) == 2
    assert not other.get("machines").json()["solves"]
    assert (
        owner.get("progress").json()["machine_solves"] == owner.get("machines").json()["solves"]
    )
    assert other.get("progress").json()["machine_solves"] == []
    assert owner.get("progress").json()["xp"] == 0
    stats = owner.get("machines").json()["labs"]["activity"]
    assert len(stats) == 1
    assert stats[0]["starts"] == 2 and stats[0]["submissions"] == 5
    assert owner.request("DELETE", "users/me", json={"password": pword}).status_code == 200
    with SessionLocal() as db:
        assert db.get(MachineRun, user["id"]) is None
        assert not db.scalar(select(MachineSolve).where(MachineSolve.user_id == user["id"]))
        assert not db.scalar(select(MachineActivity).where(MachineActivity.user_id == user["id"]))
        assert all(shift not in (row.subject or "") for row in db.scalars(select(Audit)))


def test_expiry_throttle_and_suspension(monkeypatch):
    monkeypatch.setattr("nx.security.time", lambda: 1000)
    client, user = account()
    url = launch(client)
    shift = proofs(user)[2]
    with SessionLocal.begin() as db:
        db.get(MachineRun, user["id"]).expires_at = now() - timedelta(seconds=1)
    assert client.get("machines").json()["active"] is None
    assert client.post(url + "/flags", json={"flag": shift}).status_code == 409
    assert client.post(url + "/boot", json={}).status_code == 409
    url = launch(client, "relay")
    for _ in range(19):
        assert client.post(url + "/flags", json={"flag": "incorrect"}).status_code == 200
    assert client.post(url + "/flags", json={"flag": "x"}).status_code == 429
    with SessionLocal.begin() as db:
        db.get(User, user["id"]).disabled = True
    assert client.post(url + "/boot", json={}).status_code == 401
    assert client.post(url + "/flags", json={"flag": "x"}).status_code == 401


def test_concurrent_launch_and_duplicate_flag_credit():
    client, user = account()

    def post(path, body):
        other = browser()
        other.cookies.set(COOKIE, client.cookies[COOKIE])
        return other.post(path, json=body)

    with ThreadPoolExecutor(max_workers=3) as pool:
        launches = list(
            pool.map(lambda _: post("machines/start", {**start, "machine": "relay"}), range(3))
        )
        assert sorted(r.status_code for r in launches) == [201, 409, 409]
        run = client.get("machines").json()["active"]
        url = "machines/" + run["id"] + "/flags"
        flag = proofs(user)[1]
        attempts = list(pool.map(lambda _: post(url, {"flag": flag}), range(3)))
    assert sorted(r.json()["newly_solved"] for r in attempts) == [False, False, True]
    assert len(client.get("machines").json()["solves"]) == 1
    assert client.post(url, json={"flag": proofs(user)[3]}).json()["objective"] == 2
    assert len(client.get("machines").json()["solves"]) == 2
    stats = client.get("progress").json()["labs"]["activity"][0]
    assert stats["starts"] == 1 and stats["submissions"] == 4
