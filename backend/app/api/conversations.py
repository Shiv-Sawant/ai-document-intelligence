import uuid
import logging


from fastapi import APIRouter, HTTPException, Response, status, Depends
from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.models.conversation import Conversation
from app.models.chat_message import ChatMessage
from app.schemas.conversation import (
    ConversationCreate,
    ConversationResponse,
    ChatMessageResponse,
    ConversationMessageCreate,
)
from app.services.search_service import semantic_search
from app.services.rag_service import generate_rag_answer
from app.services.query_rewriter import rewrite_query
from app.core.database import get_db
from app.api.auth import get_current_user

router = APIRouter(prefix="/api/conversations", tags=["Conversations"])

logger = logging.getLogger(__name__)


async def get_owned_conversation(
    conversation_id: uuid.UUID,
    user_id: uuid.UUID,
    db: AsyncSession,
) -> Conversation:
    result = await db.execute(
        select(Conversation).where(
            conversation_id == Conversation.id, user_id == Conversation.user_id
        )
    )

    conversation = result.scalar_one_or_none()

    if conversation is None:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found",
        )

    return conversation


async def get_recent_history(
    conversation_id: uuid.UUID,
    db: AsyncSession,
    limit: int = 8,
) -> list[dict[str, str]]:
    result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.conversation_id == conversation_id)
        .order_by(
            ChatMessage.created_at.desc(),
            ChatMessage.id.asc(),
        )
        .limit(limit),
    )

    messages = result.scalars().all()

    return [
        {
            "role": message.role,
            "content": message.content,
        }
        for message in reversed(messages)
    ]


@router.post(
    "", response_model=ConversationResponse, status_code=status.HTTP_201_CREATED
)
async def create_conversation(
    data: ConversationCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conversation = Conversation(user_id=current_user.id, title=data.title)

    db.add(conversation)

    await db.commit()
    await db.refresh(conversation)

    return conversation


@router.get("", response_model=list[ConversationResponse])
async def list_conversations(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Conversation)
        .where(Conversation.user_id == current_user.id)
        .order_by(Conversation.created_at.desc(), Conversation.id.desc())
    )

    return result.scalars().all()


@router.get("/{conversation_id}/messages", response_model=list[ChatMessageResponse])
async def get_messages(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_conversation(conversation_id, current_user.id, db)

    result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.conversation_id == conversation_id)
        .order_by(ChatMessage.created_at.asc())
    )

    return result.scalars().all()


@router.delete(
    "/{conversation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_conversation(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_conversation(conversation_id, current_user.id, db)

    result = await db.execute(
        delete(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
    )

    await db.commit()

    return Response(status_code=204)


@router.post(
    "/{conversation_id}/messages",
    response_model=ChatMessageResponse,
    status_code=status.HTTP_201_CREATED,
)
async def ask_in_conversation(
    conversation_id: uuid.UUID,
    data: ConversationMessageCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conversation = await get_owned_conversation(
        conversation_id,
        current_user.id,
        db,
    )

    history = await get_recent_history(
        conversation_id,
        db,
    )

    search_query = await rewrite_query(
        question=data.query,
        history=history,
    )

    matches = await semantic_search(
        db=db,
        user_id=current_user.id,
        query=search_query,
        document_id=data.document_id,
        top_k=data.top_k,
    )

    if matches:
        try:
            answer = await generate_rag_answer(
                question=data.query,
                matches=matches,
                history=history,
            )
        except Exception:
            logger.exception("AI answer generation failed")

            await db.rollback()

            raise HTTPException(
                status_code=503,
                detail="AI service is temporarily unavailable. Please retry.",
            )
    else:
        answer = "I couldn't find relevant information " "in the uploaded documents."

    sources = [
        {
            "source_number": index,
            "document_id": str(match["document_id"]),
            "filename": match["filename"],
            "page_number": match["page_number"],
            "chunk_id": str(match["chunk_id"]),
            "similarity": match["similarity"],
        }
        for index, match in enumerate(matches, start=1)
    ]

    from datetime import datetime, timedelta, timezone

    now = datetime.now(timezone.utc)

    user_message = ChatMessage(
        conversation_id=conversation_id,
        role="user",
        content=data.query,
        sources=None,
        created_at=now,
    )

    assistant_message = ChatMessage(
        conversation_id=conversation_id,
        role="assistant",
        content=answer,
        sources=sources,
        created_at=now + timedelta(microseconds=1),
    )

    db.add_all([user_message, assistant_message])

    if conversation.title == "New conversation":
        conversation.title = data.query[:255]

    from sqlalchemy import func

    conversation.updated_at = await db.scalar(select(func.now()))

    await db.commit()
    await db.refresh(assistant_message)

    return assistant_message
