"""Keep personal layout and calendar defaults separate from onboarding."""

import sqlalchemy as sa
from alembic import op

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "workspace_preferences",
        sa.Column(
            "user_id",
            sa.String(32),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("widgets", sa.JSON(), nullable=False),
        sa.Column("start_tab", sa.String(16), nullable=False),
        sa.Column("calendar_view", sa.String(8), nullable=False),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.CheckConstraint("revision > 0"),
        sa.CheckConstraint("start_tab IN ('path', 'bookmarks', 'recent')"),
        sa.CheckConstraint("calendar_view IN ('week', 'month')"),
    )


def downgrade() -> None:
    if op.get_bind().scalar(sa.text("SELECT EXISTS (SELECT 1 FROM workspace_preferences)")):
        raise RuntimeError("Preserve workspace preferences before rollback")
    op.drop_table("workspace_preferences")
