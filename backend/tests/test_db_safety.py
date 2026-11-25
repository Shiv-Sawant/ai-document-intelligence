import pytest

from tests.db_safety import assert_test_database


def test_accepts_test_database():
    url = ("postgresql+asyncpg://ai_user:password" "@localhost:5433/ai_documents_test")

    assert_test_database(url)


def rejects_dev_database():
    url = "postgresql+asyncpg://ai_user:password" "@localhost:5433/ai_documents"

    with pytest.raises(RuntimeError):
        assert_test_database(url)


def test_rejects_production_database():
    url = "postgresql+asyncpg://ai_user:password" "@localhost:5433/ai_documents_prod"

    with pytest.raises(RuntimeError):
        assert_test_database(url)
