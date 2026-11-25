import re
from dataclasses import dataclass

CITATION_GROUP = re.compile(
    r"\[Source\s+\d+(?:\s*,\s*(?:Source\s+)?\d+)*\]",
    re.IGNORECASE,
)

CITATION_NUMBER = re.compile(
    r"(?:Source\s+)?(\d+)",
    re.IGNORECASE,
)


@dataclass
class CitationValidation:
    is_valid: bool
    cited_numbers: list[int]
    invalid_numbers: list[int]
    has_citations: bool


def validate_citations(
    answer: str,
    source_count: str,
) -> CitationValidation:
    if source_count < 0:
        raise ValueError("source_count cannot be negative")

    groups = CITATION_GROUP.findall(answer)

    numbers = sorted(
        {
            int(number)
            for group in groups
            for number in CITATION_NUMBER.findall(
                group.removeprefix("[").removeprefix("]"),
            )
        }
    )

    invalid = [number for number in numbers if number < 1 or number > source_count]

    return CitationValidation(
        is_valid=len(invalid) == 0,
        cited_numbers=numbers,
        invalid_numbers=invalid,
        has_citations=bool(numbers),
    )
