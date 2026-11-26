import uuid

import pytest
from httpx import AsyncClient

from app.main import app

async def create_test_user(client: AsyncClient) -> dict[str, str]:
    """Register and log in a unique test user."""

    email = f"test_{uuid.uuid4().hex}@example.com"
    password = "TestPassword123!"

    register_response = await client.post(
        "/api/auth/register",
        json={"email": email, "password": password},
    )

    assert register_response.status_code in (200, 201), {
        register_response.text,
    }

    login_response = await client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )

    assert login_response.status_code == 200, (login_response.text,)

    token = login_response.json()["access_token"]

    return {
        "email": email,
        "Authorization": f"Bearer {token}",
    }


async def create_test_conversation(
    client: AsyncClient,
    headers: dict[str, str],
    title: str = "Test conversation",
) -> dict:
    response = await client.post(
        "/api/conversations",
        json={
            "title": title,
        },
        headers={
            "Authorization": headers["Authorization"],
        },
    )

    assert response.status_code in (200, 201), response.text

    return response.json()


@pytest.mark.asyncio
async def test_create_conversation(client: AsyncClient):
    user = await create_test_user(client)

    conversation = await create_test_conversation(client, user, "Python Interview")

    assert conversation["title"] == "Python Interview"
    assert conversation["id"]
    assert conversation["created_at"]
    assert conversation["updated_at"]


@pytest.mark.asyncio
async def test_list_own_conversations(client: AsyncClient):
    user = await create_test_user(client)

    first = await create_test_conversation(client, user, "first chat")
    second = await create_test_conversation(client, user, "second chat")

    response = await client.get(
        "/api/conversations",
        headers={
            "Authorization": user["Authorization"],
        },
    )

    assert response.status_code == 200, response.text

    conversations = response.json()
    ids = {item["id"] for item in conversations}

    assert first["id"] in ids
    assert second["id"] in ids


@pytest.mark.asyncio
async def test_get_empty_conversation_message(client: AsyncClient):
    user = await create_test_user(client)

    conversation = await create_test_conversation(
        client,
        user,
    )

    response = await client.get(
        f"/api/conversations/{conversation['id']}/messages",
        headers={
            "Authorization": user["Authorization"],
        },
    )

    assert response.status_code == 200, response.text

    assert response.json() == []


@pytest.mark.asyncio
async def test_user_cannot_read_another_users_chat(client: AsyncClient):
    user_a = await create_test_user(client)
    user_b = await create_test_user(client)

    conversation = await create_test_conversation(client, user_a, "Private chat")

    response = await client.get(
        f"/api/conversations/{conversation['id']}/messages",
        headers={
            "Authorization": user_b["Authorization"],
        },
    )

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_user_cannot_delete_another_users_chat(client: AsyncClient):
    user_a = await create_test_user(client)
    user_b = await create_test_user(client)

    conversation = await create_test_conversation(client, user_a, "Private chat")

    delete_response = await client.delete(
        f"/api/conversations/{conversation['id']}",
        headers={
            "Authorization": user_b["Authorization"],
        },
    )

    assert delete_response.status_code == 404

    owner_response = await client.get(
        f"/api/conversations/{conversation['id']}/messages",
        headers={
            "Authorization": user_a["Authorization"],
        },
    )

    assert owner_response.status_code == 200


@pytest.mark.asyncio
async def test_delete_own_conversation(client: AsyncClient):
    user = await create_test_user(client)

    conversation = await create_test_conversation(client, user)

    response = await client.delete(
        f"/api/conversations/{conversation['id']}",
        headers={
            "Authorization": user["Authorization"],
        },
    )

    assert response.status_code == 204

    get_response = await client.get(
        f"/api/conversations/{conversation['id']}/messages",
        headers={
            "Authorization": user["Authorization"],
        },
    )

    assert get_response.status_code == 404