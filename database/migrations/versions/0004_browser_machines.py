"""Ephemeral, single-user machine runs and durable flag credit."""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "machine_runs",
        sa.Column(
            "user_id",
            sa.String(32),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("id", sa.String(32), unique=True, nullable=False),
        sa.Column("machine", sa.String(32), nullable=False),
        sa.Column("seed", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False, index=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )
    op.create_table(
        "machine_solves",
        sa.Column(
            "user_id",
            sa.String(32),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("machine", sa.String(32), primary_key=True),
        sa.Column("objective", sa.Integer(), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint("objective IN (1, 2)"),
    )


def downgrade() -> None:
    op.drop_table("machine_solves")
    op.drop_table("machine_runs")
    op.execute("DELETE FROM role_permissions WHERE permission_id = 'machines.use'")
    op.execute("DELETE FROM permissions WHERE id = 'machines.use'")
