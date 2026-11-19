import uuid

from pathlib import Path

from fastapi import APIRouter, HTTPException, status, UploadFile, Depends, File
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete

from app.api.auth import get_current_user
from app.core.database import get_db
from app.models.document import Document
from app.models.user import User
from app.models.document_chunk import DocumentChunk
from app.services.text_extractor import extract_text
from app.services.text_chunker import chunk_text
from app.services.embedding_service import generate_embedding
from app.services.text_extractor import extract_text

import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/documents", tags=["Documents"])

UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MAX_FILE_SIZE = 10 * 1024 * 1024

ALLOWED_TYPES = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt": "text/plain",
}


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    print(file)
    filename = file.filename or ""
    extension = Path(filename).suffix.lower()

    if extension not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, DOCX and TXT files are allowed",
        )

    if file.content_type not in (ALLOWED_TYPES[extension], "application/octet-stream"):
        raise HTTPException(
            status_code=400,
            detail="Invalid file content type",
        )

    document_id = uuid.uuid4()
    storage_path = UPLOAD_DIR / f"{document_id}{extension}"

    size = 0

    try:
        with storage_path.open("wb") as output:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)

                if size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail="Maximum file size is 10 MB",
                    )

                output.write(chunk)

        if size == 0:
            raise HTTPException(
                status_code=400,
                detail="Empty files are not allowed",
            )

        document = Document(
            id=document_id,
            user_id=user.id,
            filename=Path(filename).name,
            storage_path=str(storage_path),
            file_type=ALLOWED_TYPES[extension],
            file_size=size,
            status="uploaded",
        )

        db.add(document)
        await db.commit()
        await db.refresh(document)

        return {
            "id": str(document.id),
            "filename": document.filename,
            "file_size": document.file_size,
            "status": document.status,
        }
    except Exception:
        await db.rollback()
        storage_path.unlink(missing_ok=True)
        raise

    finally:
        await file.close()


@router.get("")
async def list_documents(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Document)
        .where(Document.user_id == user.id)
        .order_by(Document.created_at.desc())
    )

    documents = result.scalars().all()

    return [
        {
            "id": doc.id,
            "filename": doc.filename,
            "file_size": doc.file_size,
            "file_type": doc.file_type,
            "status": doc.status,
            "created_at": doc.created_at,
        }
        for doc in documents
    ]


@router.get("/{document_id}")
async def get_document(
    document_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Document).where(document_id == Document.id, user.id == Document.user_id)
    )

    document = result.scalar_one_or_none()

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    return {
        "id": document.id,
        "filename": document.filename,
        "file_size": document.file_size,
        "file_type": document.file_type,
        "status": document.status,
        "created_at": document.created_at,
    }


@router.delete("/{document_id}", status_code=204)
async def delete_document(
    document_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Document).where(
            Document.id == document_id,
            Document.user_id == user.id,
        )
    )

    document = result.scalar_one_or_none()

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    extension = Path(document.filename).suffix.lower()
    file_path = UPLOAD_DIR / f"{document.id}{extension}"

    await db.delete(document)
    await db.commit()

    file_path.unlink(missing_ok=True)


@router.post("/{document_id}/extract")
async def extract_document_text(
    document_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Document).where(
            Document.id == document_id,
            Document.user_id == user.id,
        )
    )

    document = result.scalar_one_or_none()

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    try:
        pages = await run_in_threadpool(
            extract_text,
            document.storage_path,
        )
    except (OSError, ValueError, RuntimeError) as exc:
        raise HTTPException(
            status_code=422,
            detail="Document text extraction failed",
        ) from exc

    return {
        "document_id": document.id,
        "filename": document.filename,
        "pages_extracted": len(pages),
        "total_characters": sum(len(page["text"]) for page in pages),
        "preview": [
            {
                "page": page["page"],
                "text": page["text"][:500],
            }
            for page in pages[:3]
        ],
    }


@router.post("/{document_id}/process")
async def process_document(
    document_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Document).where(
            Document.id == document_id,
            Document.user_id == user.id,
        )
    )

    document = result.scalar_one_or_none()

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    if document.status == "processing":
        raise HTTPException(
            status_code=409,
            detail="Document is already processing",
        )

    document.status = "processing"
    document.error_message = None
    await db.commit()

    try:
        pages = await run_in_threadpool(extract_text, document.storage_path)

        chunks = chunk_text(pages)
        if not chunks:
            raise ValueError("No extractable text found")

        new_chunks = []

        for chunk in chunks:
            embedding = await generate_embedding(chunk["content"])

            new_chunks.append(
                DocumentChunk(
                    document_id=document.id,
                    chunk_index=chunk["chunk_index"],
                    page_number=chunk["page_number"],
                    content=chunk["content"],
                    embedding=embedding,
                )
            )

        await db.execute(
            delete(DocumentChunk).where(DocumentChunk.document_id == document_id)
        )

        db.add_all(new_chunks)

        document.status = "completed"
        document.error_message = None

        await db.commit()

        return {
            "document_id": str(document.id),
            "status": "completed",
            "pages_extracted": len(pages),
            "chunks_created": len(new_chunks),
        }

    except Exception:
        await db.rollback()

        logger.exception("Document processing failed")

        document.status = "failed"
        document.error_message = "Document processing failed"

        await db.commit()

        raise HTTPException(
            status_code=500,
            detail="Document processing failed",
        )


@router.get("/{document_id}/file")
async def view_document_file(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Document).where(
            Document.id == document_id,
            Document.user_id == current_user.id,
        )
    )

    document = result.scalar_one_or_none()

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    if Path(document.filename).suffix.lower() != ".pdf":
        raise HTTPException(
            status_code=415,
            detail="PDF preview is supported only for PDF files",
        )

    uploads_root = (Path(__file__).resolve().parents[2] / "uploads").resolve()

    file_path = Path(document.storage_path).resolve()

    if not file_path.is_relative_to(uploads_root):
        raise HTTPException(
            status_code=404,
            detail="Document file not found",
        )
    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Document file not found",
        )

    return FileResponse(
        path=str(file_path),
        media_type="application/pdf",
        filename=document.filename,
        content_disposition_type="inline",
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )
