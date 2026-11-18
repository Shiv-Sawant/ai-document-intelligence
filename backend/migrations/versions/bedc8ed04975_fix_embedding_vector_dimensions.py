"""fix embedding vector dimensions

Revision ID: bedc8ed04975
Revises: 5c63046b88b9
Create Date: 2026-11-18 16:04:28.055423

"""
from typing import Sequence, Union

from alembic import op
from pgvector.sqlalchemy import VECTOR
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'bedc8ed04975'
down_revision: Union[str, Sequence[str], None] = '5c63046b88b9'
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
