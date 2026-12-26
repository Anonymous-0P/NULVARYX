"""Use a unique disposable schema inside the local test database."""

import os
import tempfile
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from dotenv import dotenv_values
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.schema import CreateSchema, DropSchema

url = make_url(
    os.getenv("TEST_DATABASE_URL")
    or (dotenv_values().get("DATABASE_URL") or "").replace("/nulvaryx", "/nulvaryx_test")
)
if url.database != "nulvaryx_test" or url.host not in {"localhost", "127.0.0.1"}:
    raise RuntimeError("Supply a local TEST_DATABASE_URL pointing at nulvaryx_test")
schema = "test_" + uuid4().hex
spool = tempfile.TemporaryDirectory()
os.environ.update(
    DATABASE_URL=url.update_query_dict({"options": "-csearch_path=" + schema}).render_as_string(
        hide_password=False
    ),
    MAILBOX_DIR=spool.name,
    APP_ENV="testing",
    AUTH_PROVIDER="local",
    LOCAL_MACHINES="true",
    SMTP_HOST="",
    PUBLIC_ORIGIN="http://localhost:3000",
)


@pytest.fixture(scope="session", autouse=True)
def migrated():
    from nx.cli import publish
    from nx.db import SessionLocal, engine

    admin = create_engine(url)
    with admin.begin() as conn:
        conn.execute(CreateSchema(schema))
    config = Config("alembic.ini")
    try:
        command.upgrade(config, "head")
        command.downgrade(config, "base")
        command.upgrade(config, "head")
        command.check(config)
        with SessionLocal.begin() as db:
            publish(db)
            publish(db)
        yield
    finally:
        engine.dispose()
        with admin.begin() as conn:
            conn.execute(DropSchema(schema, cascade=True))
        admin.dispose()
        spool.cleanup()


@pytest.fixture()
def mailbox():
    return Path(spool.name)
