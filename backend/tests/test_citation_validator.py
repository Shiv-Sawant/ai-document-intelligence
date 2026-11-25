import pytest

from app.services.citation_validator import validate_citations


@pytest.mark.parametrize(
    "answer,count,expected",
    [
        ("Uses FastAPI [Source 1].", 5, True),
        ("Uses SQLAlchemy [Source 1, Source 3].", 5, True),
        ("Uses PostgreSQL [Source 1, 2].", 5, True),
        ("Uses React [Source 7].", 5, False),
        ("Uses JWT [Source 0].", 5, False),
        ("Uses Python.", 5, True),
        ("No information available.", 0, True),
    ],
)
def test_citation_validation(
    answer: str,
    count: int,
    expected: bool,
):
    result = validate_citations(answer, count)

    assert result.is_valid is expected


def test_invalid_source_numbers():
    result = validate_citations(
        "FastAPI [Source 2] and React [Source 9].",
        source_count=5,
    )

    assert result.invalid_numbers == [9]
    assert result.cited_numbers == [2, 9]

def test_answer_without_citations():
    result = validate_citations("Uses Python.",source_count=5)
    
    assert result.is_valid is True
    assert result.has_citations is False
    assert result.cited_numbers == []