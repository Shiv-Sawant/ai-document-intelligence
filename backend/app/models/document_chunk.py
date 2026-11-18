import uuid

from sqlalchemy import ForeignKey, Integer, Text, UniqueConstraint
from sqlalchemy.orm import mapped_column, Mapped

from app.core.database import Base

from pgvector.sqlalchemy import VECTOR


class DocumentChunk(Base):
    __tablename__ = "document_chunks"

    __table_args__ = (
        UniqueConstraint("document_id", "chunk_index", name="uq_document_chunk_index"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)

    document_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True
    )

    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)

    page_number: Mapped[int] = mapped_column(Integer, nullable=False)

    content: Mapped[str] = mapped_column(Text, nullable=False)

<<<<<<< HEAD
    embedding: Mapped[list[float] | None] = mapped_column(VECTOR(768), nullable=True)
=======
    embedding: Mapped[list[float] | None] = mapped_column(VECTOR(1536), nullable=True)
>>>>>>> origin/main
