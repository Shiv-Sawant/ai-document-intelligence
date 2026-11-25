from pathlib import Path

import pytest_asyncio
from dotenv import dotenv_values
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from tests.db_safety import assert_test_database

from app.main import app


from app.core.database import get_db

BACKEND_DIR = Path(__file__).resolve().parents[1]
TEST_ENV_FILE = BACKEND_DIR / ".env.test"


def get_test_database_url() -> str:
    config = dotenv_values(TEST_ENV_FILE)
    database_url = config.get("DATABASE_URL")

    if not database_url:
        raise RuntimeError("DATABASE_URL missing from .env.test")

    assert_test_database(database_url)
    return database_url


@pytest_asyncio.fixture
async def db_session():
    database_url = get_test_database_url()

    engine = create_async_engine(
        database_url,
        pool_pre_ping=True,
    )

    try:
        async with engine.connect() as connection:
            transaction = await connection.begin()

            try:
                actual_db = await connection.scalar(text("SELECT current_database()"))
                if actual_db != "ai_documents_test":
                    raise RuntimeError(f"Unsafe test database: {actual_db}")


                async with AsyncSession(
                    bind=connection,
                    expire_on_commit=False,
                    join_transaction_mode="create_savepoint",
                ) as session:
                    yield session
            finally:
                if transaction.is_active:
                    await transaction.rollback()

    finally:
        await engine.dispose()


@pytest_asyncio.fixture
async def client(db_session):
    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db

    try:
        transport = ASGITransport(app=app)

        async with AsyncClient(
            transport=transport,
            base_url="http://testserver",
        ) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.pop(get_db, None)
