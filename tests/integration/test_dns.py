from nx.db import SessionLocal
from nx.models import Progress
from test_academy import account, browser, pword

url = "lessons/dns/state"
settings = {"model": "dns", "ttl": 60, "elapsed": 30, "position": 10}


def test_dns_state_is_private_and_does_not_award_credit():
    guest = browser()
    assert guest.get("lessons/dns").json()["content"]["visual"] == "dns"
    assert guest.put(url, json={"simulation": settings}).status_code == 401
    client, owner = account()
    other, _ = account()
    try:
        assert client.put(url, json={"simulation": settings}).status_code == 200
        assert client.put(url, json={"bookmark": True}).status_code == 200
        learning = client.get("progress").json()
        assert learning["records"][0]["simulation"] == settings
        assert learning["bookmarks"] == ["dns"]
        assert learning["xp"] == learning["attempts"] == 0
        assert not learning["stars"] and not other.get("progress").json()["records"]
        assert (
            other.put(url, json={"user_id": owner["id"], "simulation": settings}).status_code
            == 422
        )
        expired = {**settings, "elapsed": 60, "position": 16}
        assert client.put(url, json={"simulation": expired}).status_code == 200
        assert (
            client.get("users/me/export").json()["learning"]["records"][0]["simulation"]
            == expired
        )
    finally:
        for viewer in (client, other):
            viewer.request("DELETE", "users/me", json={"password": pword})
    with SessionLocal() as db:
        assert db.get(Progress, (owner["id"], "dns")) is None


def test_dns_rejects_cross_model_and_unreachable_inputs_atomically():
    client, _ = account()
    try:
        for slug in ("first-byte", "tcp-handshake"):
            assert (
                client.put(f"lessons/{slug}/state", json={"simulation": settings}).status_code
                == 422
            )
        for invalid in (
            {"step": 2},
            {"simulation": settings, "step": 0},
            {"simulation": {"client": 100, "server": 300}},
            *(
                {"simulation": {**settings, **bad}}
                for bad in (
                    {"model": "tcp"},
                    {"model": None},
                    {"ttl": 45},
                    {"ttl": "60"},
                    {"elapsed": -15},
                    {"elapsed": 1},
                    {"elapsed": 195},
                    {"position": True},
                    {"position": 11},
                    {"elapsed": 60, "position": 17},
                    {"name": "test.invalid"},
                )
            ),
        ):
            assert client.put(url, json={**invalid, "bookmark": True}).status_code == 422
        assert (
            client.put(
                url, headers={"origin": "https://other.example"}, json={"simulation": settings}
            ).status_code
            == 403
        )
        assert not client.get("progress").json()["records"]
        assert not client.get("progress").json()["bookmarks"]
    finally:
        client.request("DELETE", "users/me", json={"password": pword})
