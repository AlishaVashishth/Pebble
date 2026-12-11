"""add_pending_video_offer_to_conversations

Revision ID: k6a7b8c9d0e1
Revises: j5f6a7b8c9d0
Create Date: 2026-12-11 02:35:00.000000

"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "k6a7b8c9d0e1"
down_revision: Union[str, None] = "j5f6a7b8c9d0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [c["name"] for c in inspector.get_columns("conversations")]
    if "pending_video_offer" not in columns:
        op.add_column(
            "conversations",
            sa.Column(
                "pending_video_offer",
                sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql"),
                nullable=True,
            ),
        )


def downgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [c["name"] for c in inspector.get_columns("conversations")]
    if "pending_video_offer" in columns:
        op.drop_column("conversations", "pending_video_offer")
