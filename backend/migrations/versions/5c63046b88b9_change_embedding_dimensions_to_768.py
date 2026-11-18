"""change embedding dimensions to 768

Revision ID: 5c63046b88b9
Revises: 2790848d7f79
Create Date: 2026-11-18 15:55:07.731681

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from pgvector.sqlalchemy import VECTOR

# revision identifiers, used by Alembic.
revision: str = "5c63046b88b9"
down_revision: Union[str, Sequence[str], None] = "2790848d7f79"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.alter_column(
        "document_chunks",
        "embedding",
        existing_type=VECTOR(1536),
        type_=VECTOR(768),
        existing_nullable=True,
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.alter_column(
        "document_chunks",
        "embedding",
        existing_type=VECTOR(768),
        type_=VECTOR(1536),
        existing_nullable=True,
    )
