"""Persist private in-app notification choices and dispositions."""

import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "notification_preferences",
        sa.Column(
            "user_id",
            sa.String(32),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("reminders", sa.Boolean(), nullable=False),
        sa.Column("completions", sa.Boolean(), nullable=False),
        sa.Column("badges", sa.Boolean(), nullable=False),
    )
    op.create_table(
        "notification_states",
        sa.Column(
            "user_id",
            sa.String(32),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("source_key", sa.String(96), primary_key=True),
        sa.Column("event_id", sa.String(64), nullable=False),
        sa.Column("state", sa.String(8), nullable=False),
        sa.CheckConstraint("state IN ('unread','read','archived','deleted')"),
    )


def downgrade() -> None:
    if op.get_bind().scalar(
        sa.text(
            "SELECT EXISTS (SELECT 1 FROM notification_preferences) "
            "OR EXISTS (SELECT 1 FROM notification_states)"
        )
    ):
        raise RuntimeError("Preserve notification choices before rollback")
    op.drop_table("notification_states")
    op.drop_table("notification_preferences")
