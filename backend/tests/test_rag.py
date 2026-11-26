import importlib
import uuid

import pytest
from httpx import AsyncClient

from tests.test_conversations import (
    create_test_user,
    create_test_conversation,
)

conversations_api = importlib.import_module("app.api.conversations")


@pytest.mark.asyncio
async def test_chat_uses_mocked_ai_and_saves_messages(
    client: AsyncClient,
    monkeypatch,
):
    user = await create_test_user(client)

    conversation = await create_test_conversation(
        client,
        user,
        "RAG Test",
    )

    captured = {}

    async def mock_rewrite_query(question, history):
        captured["question"] = question
        captured["history"] = history
        return "FastAPI backend development experience"

    async def mock_semantic_search(**kwargs):
        captured["search_query"] = kwargs["query"]
        captured["user_id"] = kwargs["user_id"]
        return []

    async def mock_generate_rag_answer(**kwargs):
        captured["answer_question"] = kwargs["question"]
        return "The candidate has experience with FastAPI."

    monkeypatch.setattr(
        conversations_api,
        "rewrite_query",
        mock_rewrite_query,
    )

    monkeypatch.setattr(
        conversations_api,
        "semantic_search",
        mock_semantic_search,
    )

    monkeypatch.setattr(
        conversations_api,
        "generate_rag_answer",
        mock_generate_rag_answer,
    )

    response = await client.post(
        f"/api/conversations/{conversation['id']}/messages",
        headers={
            "Authorization": user["Authorization"],
        },
        json={
            "query": "What backend experience?",
            "top_k": 5,
        },
    )

    assert response.status_code == 201, response.text

    assert captured["question"] == ("What backend experience?")

    assert captured["history"] == []

    assert captured["search_query"] == ("FastAPI backend development experience")

    assert "answer_question" not in captured

    messages_response = await client.get(
        f"/api/conversations/{conversation['id']}/messages",
        headers={
            "Authorization": user["Authorization"],
        },
    )

    assert messages_response.status_code == 200

    messages = messages_response.json()

    assert len(messages) == 2
    assert messages[0]["role"] == "user"
    assert messages[0]["content"] == ("What backend experience?")

    assert messages[1]["role"] == "assistant"
    assert messages[1]["content"] == (
        "I couldn't find relevant information " "in the uploaded documents."
    )


@pytest.mark.asyncio
async def test_follow_up_question_receives_chat_history(
    client: AsyncClient,
    monkeypatch,
):
    user = await create_test_user(client)

    conversation = await create_test_conversation(
        client,
        user,
        "Follow-up Test",
    )

    captured_histories = []

    async def mock_rewrite_query(question, history):
        captured_histories.append(
            {
                "question": question,
                "history": list(history),
            }
        )
        return question

    async def mock_semantic_search(**kwargs):
        return []

    async def mock_generate_rag_answer(**kwargs):
        pytest.fail("Gemini must not run when search returns no matches")

    monkeypatch.setattr(
        conversations_api,
        "rewrite_query",
        mock_rewrite_query,
    )
    monkeypatch.setattr(
        conversations_api,
        "semantic_search",
        mock_semantic_search,
    )
    monkeypatch.setattr(
        conversations_api,
        "generate_rag_answer",
        mock_generate_rag_answer,
    )

    url = f"/api/conversations/{conversation['id']}/messages"
    headers = {"Authorization": user["Authorization"]}

    first_response = await client.post(
        url,
        headers=headers,
        json={
            "query": "What projects did the candidate build?",
            "top_k": 5,
        },
    )

    assert first_response.status_code == 201, first_response.text

    second_response = await client.post(
        url,
        headers=headers,
        json={
            "query": "Explain the second project.",
            "top_k": 5,
        },
    )

    assert second_response.status_code == 201, second_response.text

    assert len(captured_histories) == 2

    # First question has no previous history.
    assert captured_histories[0]["history"] == []

    # Second question must receive the first exchange.
    second_history = captured_histories[1]["history"]

    assert any(
        message["role"] == "user"
        and message["content"] == "What projects did the candidate build?"
        for message in second_history
    )

    assert any(
        message["role"] == "assistant"
        and "couldn't find relevant information" in message["content"]
        for message in second_history
    )

    # Verify all four messages were persisted.
    messages_response = await client.get(
        url,
        headers=headers,
    )

    assert messages_response.status_code == 200

    messages = messages_response.json()

    assert len(messages) == 4
    assert sum(m["role"] == "user" for m in messages) == 2
    assert sum(m["role"] == "assistant" for m in messages) == 2


@pytest.mark.asyncio
async def test_cannot_send_message_to_another_users_chat(
    client: AsyncClient,
):
    user_a = await create_test_user(client)
    user_b = await create_test_user(client)

    conversation = await create_test_conversation(
        client,
        user_a,
        "Private RAG Conversation",
    )

    response = await client.post(
        f"/api/conversations/{conversation['id']}/messages",
        headers={
            "Authorization": user_b["Authorization"],
        },
        json={
            "query": "Tell me about this document.",
            "top_k": 5,
        },
    )

    assert response.status_code == 404, response.text


@pytest.mark.asyncio
async def test_rag_answer_with_retrieved_document(
    client: AsyncClient,
    monkeypatch,
):
    user = await create_test_user(client)

    conversation = await create_test_conversation(
        client,
        user,
        "RAG Sources Test",
    )

    captured = {}

    document_id = str(uuid.uuid4())
    chunk_id = str(uuid.uuid4())

    mock_matches = [
        {
            "document_id": document_id,
            "chunk_id": chunk_id,
            "filename": "resume.pdf",
            "page_number": 2,
            "content": (
                "The candidate has experience with "
                "FastAPI, PostgreSQL, and SQLAlchemy."
            ),
            "similarity": 0.94,
        }
    ]

    async def mock_rewrite_query(question, history):
        return "candidate FastAPI backend experience"

    async def mock_semantic_search(**kwargs):
        captured["search_query"] = kwargs["query"]
        captured["search_user_id"] = kwargs["user_id"]
        return mock_matches

    async def mock_generate_rag_answer(**kwargs):
        captured["generation_args"] = kwargs

        return (
            "The candidate has backend experience "
            "with FastAPI, PostgreSQL, and SQLAlchemy "
            "[Source 1]."
        )

    monkeypatch.setattr(
        conversations_api,
        "rewrite_query",
        mock_rewrite_query,
    )

    monkeypatch.setattr(
        conversations_api,
        "semantic_search",
        mock_semantic_search,
    )

    monkeypatch.setattr(
        conversations_api,
        "generate_rag_answer",
        mock_generate_rag_answer,
    )

    url = f"/api/conversations/{conversation['id']}/messages"

    response = await client.post(
        url,
        headers={
            "Authorization": user["Authorization"],
        },
        json={
            "query": "What backend experience?",
            "top_k": 5,
        },
    )

    assert response.status_code == 201, response.text

    data = response.json()

    assert data["role"] == "assistant"
    assert "FastAPI" in data["content"]
    assert "[Source 1]" in data["content"]

    # Verify that retrieval uses the rewritten question.
    assert captured["search_query"] == ("candidate FastAPI backend experience")

    # Verify generation receives the original question.
    generation_args = captured["generation_args"]

    assert generation_args["question"] == ("What backend experience?")

    assert generation_args["matches"] == mock_matches
    assert generation_args["history"] == []

    # Verify the response includes source metadata.
    sources = data["sources"]

    assert len(sources) == 1
    assert sources[0]["source_number"] == 1
    assert sources[0]["document_id"] == document_id
    assert sources[0]["filename"] == "resume.pdf"
    assert sources[0]["page_number"] == 2

    # Verify the answer persists in PostgreSQL.
    messages_response = await client.get(
        url,
        headers={
            "Authorization": user["Authorization"],
        },
    )

    assert messages_response.status_code == 200

    messages = messages_response.json()

    assert len(messages) == 2

    assert messages[0]["role"] == "user"
    assert messages[1]["role"] == "assistant"

    assert messages[1]["content"] == data["content"]
    assert messages[1]["sources"] == sources


@pytest.mark.asyncio
async def test_gemini_failure_does_not_save_partial_messages(
    client: AsyncClient,
    monkeypatch,
):
    user = await create_test_user(client)

    conversation = await create_test_conversation(
        client,
        user,
        "Gemini Failure Test",
    )

    url = f"/api/conversations/{conversation['id']}/messages"

    headers = {
        "Authorization": user["Authorization"],
    }

    # Simulate successful query rewriting.
    async def mock_rewrite_query(question, history):
        return question

    # Return a match so the endpoint calls Gemini.
    async def mock_semantic_search(**kwargs):
        return [
            {
                "document_id": str(uuid.uuid4()),
                "chunk_id": str(uuid.uuid4()),
                "filename": "test.pdf",
                "page_number": 1,
                "content": "Experience with FastAPI.",
                "similarity": 0.95,
            }
        ]

    # Simulate a Gemini outage.
    async def mock_generate_rag_answer(**kwargs):
        raise RuntimeError("Simulated Gemini failure")

    monkeypatch.setattr(
        conversations_api,
        "rewrite_query",
        mock_rewrite_query,
    )

    monkeypatch.setattr(
        conversations_api,
        "semantic_search",
        mock_semantic_search,
    )

    monkeypatch.setattr(
        conversations_api,
        "generate_rag_answer",
        mock_generate_rag_answer,
    )

    # ASGITransport defaults to propagating
    # unhandled application exceptions.
    response = await client.post(
    url,
    headers=headers,
    json={
        "query": "Explain FastAPI experience",
        "top_k": 5,
    },
)

    assert response.status_code == 503, response.text
    assert response.json()["detail"] == (
        "AI service is temporarily unavailable. Please retry."
    )

    # Verify no partial messages were saved.
    messages_response = await client.get(
        url,
        headers=headers,
    )

    assert messages_response.status_code == 200
    assert messages_response.json() == []
