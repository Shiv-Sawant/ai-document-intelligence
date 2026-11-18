import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.document_chunk import DocumentChunk
from app.models.document import Document
from app.services.embedding_service import generate_embedding


async def semantic_search(
    db: AsyncSession,
    user_id: uuid.UUID,
    query: str,
    document_id: uuid.UUID | None = None,
    top_k: int = 5,
) -> list[dict]:
    query_embedding = await generate_embedding(query)

    distance = DocumentChunk.embedding.cosine_distance(query_embedding).label(
        "distance"
    )

    stmt = (
        select(DocumentChunk, Document.filename, distance)
        .join(Document, DocumentChunk.document_id == Document.id)
        .where(
            Document.user_id == user_id,
            Document.status == "completed",
            DocumentChunk.embedding.is_not(None),
        )
    )

    if document_id is not None:
        stmt = stmt.where(Document.id == document_id)

    stmt = stmt.order_by(distance).limit(top_k)

    result = await db.execute(stmt)

    matches = []

    for chunk, filename, distance_value in result.all():
        matches.append(
            {
                "chunk_id": str(chunk.id),
                "document_id": str(chunk.document_id),
                "filename": filename,
                "page_number": chunk.page_number,
                "content": chunk.content,
                "similarity": round(1 - float(distance_value), 4),
            }
        )
    return matches
