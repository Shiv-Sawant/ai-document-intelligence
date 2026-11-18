def chunk_text(
    pages: list[dict],
    chunk_size: int = 1000,
    overlap: int = 200,
) -> list[dict]:
    if chunk_size <= 0 or not 0 <= overlap < chunk_size:
<<<<<<< HEAD
        raise ValueError("Invalid chunk configuration")

    chunks = []
    chunk_index = 0
    step = chunk_size - overlap

    for page in pages:
        text = page["text"].strip()
        page_number= page['page']
=======
        raise ValueError("Invalid chunk size or overlap")

    chunks = []
    chunk_index = 0

    for page in pages:
        text = page["text"].strip()
        page_number = page["page"]
>>>>>>> origin/main

        if not text:
            continue

<<<<<<< HEAD

        for start in range(0, len(text), step):
            content = text[start:start + chunk_size]

            chunks.append({
                "chunk_index": chunk_index,
                "page_number": page_number,
                "content": content,
            })

            chunk_index += 1

            if start + chunk_size >= len(text):
                break

    return chunks
=======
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
>>>>>>> origin/main
