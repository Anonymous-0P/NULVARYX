from nx.db import SessionLocal
from nx.models import Lesson, Option, Question
from sqlalchemy import select
from test_academy import account, browser, tcp

endpoint = "progress/checks"


def test_private_check_history():
    assert browser().get(endpoint).status_code == 401
    client, learner = account()
    other, _ = account()
    assert client.get(endpoint).json() == []

    def submit(lesson, passed):
        with SessionLocal() as db:
            answers = {
                option.question_id: option.id
                for option in db.scalars(
                    select(Option)
                    .join(Question)
                    .where(Question.quiz_id == lesson, Option.correct.is_(passed))
                )
            }
        response = client.post(f"quizzes/{lesson}/attempts", json={"answers": answers})
        assert response.status_code == 200
        return response.json()["score"]

    submit("first-byte", True)
    scores = [submit(tcp, passed) for passed in [False, True, False, False, True, False]]
    response = client.get(endpoint)
    assert response.headers["cache-control"] == "private, no-store"
    tcp_checks, first_byte = response.json()
    assert set(tcp_checks) == {"lesson_id", "title", "attempts", "recent"}
    assert tcp_checks["lesson_id"] == tcp and tcp_checks["attempts"] == 6
    assert [item["score"] for item in tcp_checks["recent"]] == scores[::-1][:5]
    assert all(set(item) == {"total", "score", "created_at"} for item in tcp_checks["recent"])
    assert first_byte["lesson_id"] == "first-byte" and first_byte["attempts"] == 1
    assert client.get("progress").json()["xp"] == 200
    assert other.get(endpoint, params={"user_id": learner["id"]}).json() == []

    try:
        with SessionLocal.begin() as db:
            db.get(Lesson, tcp).published = False
        assert client.get(endpoint).json() == [first_byte]
    finally:
        with SessionLocal.begin() as db:
            db.get(Lesson, tcp).published = True
    assert client.post("auth/logout", json={}).status_code == 200
    assert client.get(endpoint).status_code == 401
