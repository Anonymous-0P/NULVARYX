from nx.db import SessionLocal
from nx.games import games_for
from nx.models import Lesson, Option, Question
from nx.skills import SKILLS
from sqlalchemy import select
from test_academy import account, browser, profile, tcp

url = "progress/skills"


def test_skill_map_uses_private_evidence_and_path_order():
    assert browser().get(url).status_code == 401
    client, user = account()
    other, _ = account()
    response = client.get(url)
    assert response.headers["cache-control"] == "private, no-store"
    empty = response.json()
    assert empty["recommended_id"] == "first-byte"
    nodes = {item["id"]: item for item in empty["items"]}
    assert len(nodes) == len(empty["items"]) == 11
    assert set(nodes) == set(SKILLS)
    assert all(not node["started"] and not node["stars"] for node in nodes.values())
    assert sum(node["games"] for node in nodes.values()) == 23
    assert nodes[tcp]["previous_id"] == "ip-addresses"
    assert set(nodes[tcp]) == {
        "id",
        "title",
        "module_id",
        "minutes",
        "course_id",
        "course",
        "level",
        "name",
        "objective",
        "prerequisite",
        "previous_id",
        "started",
        "completed_at",
        "stars",
        "games",
    }
    for key in nodes:
        seen = set()
        while key:
            assert key not in seen
            seen.add(key)
            key = nodes[key]["previous_id"]

    assert client.put("users/me/profile", json={**profile, "path_id": "defense"}).is_success
    game = games_for(tcp, 1)[0]
    assert client.post(
        f"lessons/{tcp}/games/{game.id}", json={"save": True, "moves": game.solution}
    ).json()["awarded"]
    practicing = client.get(url).json()
    assert practicing["recommended_id"] == tcp
    node = next(item for item in practicing["items"] if item["id"] == tcp)
    assert node["started"] and not node["completed_at"] and node["stars"] == 1
    with SessionLocal() as db:
        answers = {
            o.question_id: o.id
            for o in db.scalars(
                select(Option)
                .join(Question)
                .where(Question.quiz_id == tcp, Option.correct.is_(True))
            )
        }
    assert client.post(f"quizzes/{tcp}/attempts", json={"answers": answers}).is_success
    passed = client.get(url).json()
    assert passed["recommended_id"] == "log-review"
    assert next(i for i in passed["items"] if i["id"] == tcp)["completed_at"]
    assert other.get(url, params={"user_id": user["id"]}).json() == empty
    assert client.post("auth/logout", json={}).is_success
    assert client.get(url).status_code == 401


def test_unpublished_skills_are_removed_from_recommendations_and_edges():
    client, _ = account()
    try:
        with SessionLocal.begin() as db:
            db.get(Lesson, "first-byte").published = False
        tree = client.get(url).json()
        assert tree["recommended_id"] == "ip-addresses"
        assert len(tree["items"]) == 10
        for node in tree["items"]:
            assert "first-byte" not in (node["id"], node["previous_id"])
    finally:
        with SessionLocal.begin() as db:
            db.get(Lesson, "first-byte").published = True
