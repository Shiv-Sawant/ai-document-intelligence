def chunk_text(
    pages: list[dict],
    chunk_size: int = 1000,
    overlap: int = 200,
) -> list[dict]:
    if chunk_size <= 0 or not 0 <= overlap < chunk_size:
        raise ValueError("Invalid chunk size or overlap")

    chunks = []
    chunk_index = 0

    for page in pages:
        text = page["text"].strip()
        page_number = page["page"]

        if not text:
            continue

        step = chunk_size - overlap

        for start in range(0, len(text), step):
            chunk = text[start : start + chunk_size]

            if not chunk:
                continue

        chunks.append(
            {"chunk_index": chunk_index, "page_number": page_number, "content": chunk}
        )

        chunk_index += 1
        if start + chunk_size >= len(text):
            break

    return chunks
