"""rename conversation update_at to updated_at

Revision ID: 78463641a6b5
Revises: 31b4cf81b8bc
Create Date: 2026-11-24 16:43:57.800302

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "78463641a6b5"
down_revision: Union[str, Sequence[str], None] = "31b4cf81b8bc"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "chat_conversations",
        "update_at",
        new_column_name="updated_at",
    )


def downgrade() -> None:
    op.alter_column(
        "chat_conversations",
        "updated_at",
        new_column_name="update_at",
    )
