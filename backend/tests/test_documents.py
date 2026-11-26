import uuid
import importlib
from pathlib import Path
import pytest
from httpx import AsyncClient

from tests.test_conversations import create_test_user

documents_api = importlib.import_module("app.api.documents")


async def upload_test_document(
    client: AsyncClient,
    user: dict[str, str],
    filename: str = "test.txt",
    content: bytes = b"FastAPI, React and PostgreSQL.",
):
    return await client.post(
        "/api/documents/upload",
        headers={
            "Authorization": user["Authorization"],
        },
        files={
            "file": (
                filename,
                content,
                "text/plain",
            )
        },
    )


@pytest.fixture
def isolate_uploads(tmp_path: Path, monkeypatch):
    test_upload_dir = tmp_path / "uploads"
    test_upload_dir.mkdir()

    monkeypatch.setattr(
        documents_api,
        "UPLOAD_DIR",
        test_upload_dir,
    )

    yield test_upload_dir


@pytest.mark.asyncio
async def test_upload_required_authentication(client: AsyncClient):

    response = await client.post(
        "/api/documents/upload",
        files={
            "file": (
                "test.txt",
                b"This is a test document.",
                "text/plain",
            )
        },
        headers={},
    )

    assert response.status_code == 401, response.text


@pytest.mark.asyncio
async def test_list_documents_required_authentication(client: AsyncClient):

    response = await client.get(
        "/api/documents",
    )

    assert response.status_code == 401, response.text


@pytest.mark.asyncio
async def test_authenticated_user_can_list_document(client: AsyncClient):
    user = await create_test_user(client)
    response = await client.get(
        "/api/documents",
        # headers={"Authorization": f"Bearer {user['Authorization']}"},
        headers={
            "Authorization": user["Authorization"],
        },
    )

    assert response.status_code == 200, response.text
    assert isinstance(response.json(), list)


@pytest.mark.asyncio
async def test_nonexistent_document_return_404(client: AsyncClient):
    user = await create_test_user(client)

    document_id = uuid.uuid4()

    response = await client.get(
        f"/api/documents/{document_id}",
        headers={"Authorization": user["Authorization"]},
    )

    assert response.status_code == 404, response.text


@pytest.mark.asyncio
async def test_delete_nonexistent_document_return_404(client: AsyncClient):
    user = await create_test_user(client)

    document_id = uuid.uuid4()

    response = await client.delete(
        f"/api/documents/{document_id}",
        headers={"Authorization": user["Authorization"]},
    )

    assert response.status_code == 404, response.text


@pytest.mark.asyncio
async def test_upload_creates_document_and_file(
    client: AsyncClient, isolate_uploads: Path
):
    user = await create_test_user(client)

    content = b"This is a real test document."

    response = await upload_test_document(
        client,
        user,
        content=content,
    )

    document = response.json()

    assert document["filename"] == "test.txt"
    assert document["file_size"] == len(content)
    assert document["status"] == "uploaded"

    stored_file = isolate_uploads / f"{document['id']}.txt"

    assert stored_file.exists()
    assert stored_file.read_bytes() == content

    list_response = await client.get(
        "/api/documents",
        headers={
            "Authorization": user["Authorization"],
        },
    )

    assert list_response.status_code == 200

    document_ids = {item["id"] for item in list_response.json()}

    assert document["id"] in document_ids


@pytest.mark.asyncio
async def test_other_user_cannot_access_document(
    client: AsyncClient,
    isolate_uploads: Path,
):
    user_a = await create_test_user(client)
    user_b = await create_test_user(client)

    response = await upload_test_document(client, user_a)

    assert response.status_code == 201, response.text

    document_id = response.json()["id"]
    stored_file = isolate_uploads / f"{document_id}.txt"

    get_response = await client.get(
        f"/api/documents/{document_id}",
        headers={
            "Authorization": user_b["Authorization"],
        },
    )

    assert get_response.status_code == 404

    delete_response = await client.delete(
        f"/api/documents/{document_id}",
        headers={
            "Authorization": user_b["Authorization"],
        },
    )

    assert delete_response.status_code == 404

    assert stored_file.exists()

    owner_response = await client.get(
        f"/api/documents/{document_id}",
        headers={
            "Authorization": user_a["Authorization"],
        },
    )

    assert owner_response.status_code == 200


@pytest.mark.asyncio
async def test_delete_removes_database_record_and_file(
    client: AsyncClient, isolate_uploads: Path
):
    user = await create_test_user(client)

    upload_response = await upload_test_document(client, user)

    assert upload_response.status_code == 201

    document_id = upload_response.json()["id"]
    stored_file = isolate_uploads / f"{document_id}.txt"

    assert stored_file.exists()

    delete_response = await client.delete(
        f"/api/documents/{document_id}",
        headers={
            "Authorization": user["Authorization"],
        },
    )

    assert delete_response.status_code == 204
    assert not stored_file.exists()

    get_response = await client.get(
        f"/api/documents/{document_id}",
        headers={
            "Authorization": user["Authorization"],
        },
    )

    assert get_response.status_code == 404


@pytest.mark.asyncio
async def test_rejects_unsupported_file_type(
    client: AsyncClient,
    isolate_uploads: Path,
):
    user = await create_test_user(client)

    response = await upload_test_document(
        client,
        user,
        filename="malware.exe",
        content=b"not a supported document",
    )

    assert response.status_code == 400
    assert list(isolate_uploads.iterdir()) == []


@pytest.mark.asyncio
async def test_rejects_empty_file(
    client: AsyncClient,
    isolate_uploads: Path,
):
    user = await create_test_user(client)

    response = await upload_test_document(
        client,
        user,
        filename="empty.txt",
        content=b"",
    )

    assert response.status_code == 400
    assert list(isolate_uploads.iterdir()) == []
