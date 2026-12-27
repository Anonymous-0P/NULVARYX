"""Expand machine objectives while preserving credit and track activity."""

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def change_range(predicate: str) -> None:
    name = "machine_solves_objective_check"
    op.drop_constraint(name, "machine_solves", type_="check")
    op.create_check_constraint(name, "machine_solves", predicate)


def upgrade() -> None:
    change_range("objective BETWEEN 1 AND 4")
    op.create_table(
        "machine_activity",
        sa.Column(
            "user_id",
            sa.String(32),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("machine", sa.String(32), primary_key=True),
        sa.Column("starts", sa.Integer(), nullable=False),
        sa.Column("submissions", sa.Integer(), nullable=False),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint("starts >= 0 AND submissions >= 0"),
    )


def downgrade() -> None:
    if op.get_bind().scalar(
        sa.text(
            "SELECT EXISTS (SELECT 1 FROM machine_activity) OR "
            "EXISTS (SELECT 1 FROM machine_solves WHERE objective > 2)"
        )
    ):
        raise RuntimeError("Preserve machine activity and expanded flag credit before rollback")
    change_range("objective IN (1, 2)")
    op.drop_table("machine_activity")
