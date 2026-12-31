import json

import pytest
from nx import cli
from nx.db import SessionLocal
from nx.models import LessonVersion, User, UserRole
from test_academy import account, browser, pword


def test_review_rejects_bad_source_without_printing_private_data(tmp_path, monkeypatch):
    source = cli.review()
    data = source.model_dump(mode="json")
    path = tmp_path / "content/courses/catalog.json"
    path.parent.mkdir(parents=True)
    monkeypatch.setattr(cli, "ROOT", tmp_path)
    marker = "never-echo-private-material"
    article = data["courses"][0]["lessons"][0]
    reference = article["content"]["reference"]
    first = data["paths"][0]
    for obj, field, value in [
        (article, "title", "<b>" + marker + "</b>"),
        (article["questions"][0], "correct", marker),
        (reference, "url", "https://operator:" + marker + "@example.org/"),
        (reference, "url", "http://example.org/"),
        (first, "modules", first["modules"] * 2),
        (first, "modules", ["missing"]),
        (article, "version", article["version"] + 1),
    ]:
        original = obj[field]
        obj[field] = value
        path.write_text(json.dumps(data), encoding="utf8")
        with pytest.raises(ValueError) as exc:
            cli.review()
        assert marker not in str(exc.value)
        obj[field] = original
    path.write_text(json.dumps(data), encoding="utf8")
    assert cli.review() == source


def test_operator_history_denials_paging_and_private_revision_diff():
    url = "admin/lessons/history"
    assert browser().get(url).status_code == 401
    client, owner = account()
    try:
        assert client.get(url).status_code == 403
        with SessionLocal.begin() as db:
            db.add(UserRole(user_id=owner["id"], role_id="platform-admin"))
        assert client.get(url).status_code == 403
        with SessionLocal.begin() as db:
            db.get(User, owner["id"]).verified = True
            live = db.get(LessonVersion, ("dns", 2))
            db.add(
                LessonVersion(
                    lesson_id="dns",
                    version=1,
                    content={**live.content, "visual": None, "hint": "private-old-hint"},
                )
            )
        first = client.get(url)
        assert "no-store" in first.headers["cache-control"]
        assert first.json()["total"] == 11 and len(first.json()["items"]) == 10
        assert len(client.get(url + "?page=2").json()["items"]) == 1
        assert client.get(url + "?page=0").status_code == 422
        assert client.get(url, params={"q": "%"}).json()["total"] == 0
        result = client.get(url, params={"q": "DNS"})
        assert result.json()["total"] == 1
        item = result.json()["items"][0]
        assert item["version"] == 2
        current, prior = item["revisions"]
        assert current["previous"] == 1 and current["changes"] == ["hint", "visual"]
        assert prior["previous"] is None and not prior["changes"]
        assert set(current) == {
            "created_at",
            "version",
            "sections",
            "visual",
            "previous",
            "changes",
        }
        assert all(
            field not in result.text
            for field in ("private-old-hint", "solution", "correct", "prompt", "content")
        )
        with SessionLocal.begin() as db:
            db.delete(db.get(UserRole, (owner["id"], "platform-admin")))
        assert client.get(url).status_code == 403
    finally:
        with SessionLocal.begin() as db:
            row = db.get(LessonVersion, ("dns", 1))
            if row and row.content.get("hint") == "private-old-hint":
                db.delete(row)
        client.request("DELETE", "users/me", json={"password": pword})
