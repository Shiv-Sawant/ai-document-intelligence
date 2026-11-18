from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.search import SearchRequest
from app.services.search_service import semantic_search

router = APIRouter(prefix="/api/search", tags=["Semantic Search"])


@router.post("")
async def search_documents(
    request:SearchRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    results = await semantic_search(
        db=db,
        user_id=user.id,
        query=request.query,
        document_id=request.document_id,
        top_k=request.top_k,
    )

    return {
        "query": request.query,
        "total_matches": len(results),
        "matches": results,
    }
