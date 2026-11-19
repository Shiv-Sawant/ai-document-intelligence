import logging

from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.search import SearchRequest
from app.services.search_service import semantic_search
from app.services.rag_service import generate_rag_answer

router = APIRouter(prefix="/api/qa", tags=["AI Q&A"])

logger = logging.getLogger(__name__)


@router.post("/ask")
async def ask_question(
    request: SearchRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    matches = await semantic_search(
        db=db,
        user_id=user.id,
        query=request.query,
        document_id=request.document_id,
        top_k=request.top_k,
    )

    if not matches:
        return {
            "question": request.query,
            "answer": "No relevant document content found.",
            "sources": [],
        }
    try:
        answer = await generate_rag_answer(
            matches=matches,
            question=request.query,
        )

    except Exception:
        logger.exception("AI answer generation failed")
        raise HTTPException(
            status_code=502,
            detail="AI answer generation failed",
        )

    sources = [
        {
            "source_number": index,
            "document_id": match["document_id"],
            "filename": match["filename"],
            "page_number": match["page_number"],
            "chunk_id": match["chunk_id"],
            "similarity": match["similarity"],
        }
        for index, match in enumerate(matches, start=1)
    ]

    return {
        "question": request.query,
        "answer": answer,
        "sources": sources,
    }
