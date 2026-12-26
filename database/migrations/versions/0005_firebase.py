"""Bind Firebase accounts by immutable UID."""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"


def upgrade() -> None:
    op.add_column("users", sa.Column("firebase_uid", sa.String(128), unique=True))
    op.add_column("users", sa.Column("firebase_password_time", sa.BigInteger()))
    op.alter_column("users", "password_hash", nullable=True)


def downgrade() -> None:
    if op.get_bind().scalar(sa.text("SELECT count(*) FROM users WHERE firebase_uid IS NOT NULL")):
        raise RuntimeError("Preserve Firebase identities before downgrading")
    op.alter_column("users", "password_hash", nullable=False)
    op.drop_column("users", "firebase_password_time")
    op.drop_column("users", "firebase_uid")
