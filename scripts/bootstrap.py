"""Only for the private Windows development cluster created by postgres.ps1."""

import secrets
from pathlib import Path

import psycopg
from psycopg import sql


def main() -> None:
    destination = Path(".env")
    if destination.exists():
        raise RuntimeError("An environment already exists")
    password = secrets.token_hex(32)
    with psycopg.connect(
        host="127.0.0.1",
        port=55432,
        user="nx_cluster",
        password=Path(".local/cluster-password").read_text().strip(),
        dbname="postgres",
        autocommit=True,
    ) as db:
        db.execute(sql.SQL("CREATE ROLE academy LOGIN PASSWORD {}").format(sql.Literal(password)))
        for name in ["nulvaryx", "nulvaryx_test"]:
            db.execute(sql.SQL("CREATE DATABASE {} OWNER academy").format(sql.Identifier(name)))
    with destination.open("x", encoding="utf8") as file:
        file.write(
            Path(".env.example").read_text(encoding="utf8").replace("replace_me", password)
        )


if __name__ == "__main__":
    main()
