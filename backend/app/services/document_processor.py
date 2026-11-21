import asyncio
import logging
import uuid

from sqlalchemy import delete, select

from app.core.database import AsyncSessionLocal
from app.models.document import Document
from app.models.document_chunk import DocumentChunk
from app.services.text_extractor import extract_text
from app.services.text_chunker import chunk_text
from app.services.embedding_service import generate_embedding

logger = logging.getLogger(__name__)


async def process_document_background(document_id: uuid.UUID):
    try:
        async with AsyncSessionLocal() as db:
            result = await db.execute(
                select(Document).where(Document.id == document_id)
            )

            document = result.scalar_one_or_none()

            if document is None:
                logger.warning(
                    "Document %s not found",
                    document_id,
                )
                return

            pages = await asyncio.to_thread(extract_text, document.storage_path)

            chunks = chunk_text(pages)

            if not chunks:
                raise ValueError("Document has no extractable text")

            new_chunks = []

            for chunk in chunks:
                embedding = await generate_embedding(chunk["content"])

                new_chunks.append(
                    DocumentChunk(
                        document_id=document_id,
                        chunk_index=chunk["chunk_index"],
                        page_number=chunk["page_number"],
                        content=chunk["content"],
                        embedding=embedding,
                    )
                )

                await db.execute(
                    delete(DocumentChunk).where(
                        DocumentChunk.document_id == document_id
                    )
                )

            db.add_all(new_chunks)

            document.status = "completed"
            document.error_message = None

            await db.commit()

            logger.info(
                "Processed document %s: %s chunks",
                document_id,
                len(new_chunks),
            )

    except Exception as exc:
        logger.exception(
            "Document processing failed: %s",
            document_id,
        )

        try:
            async with AsyncSessionLocal() as db:
                result = await db.execute(
                    select(Document).where(Document.id == document_id)
                )

                document = result.scalar_one_or_none()

                if document:
                    document.status = "failed"
                    document.error_message = (
                        f"Processing failed: " f"{type(exc).__name__}"
                    )
                    await db.commit()

        except Exception:
            logger.exception(
                "Could not record failure for %s",
                document_id,
            )
