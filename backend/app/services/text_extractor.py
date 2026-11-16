from pathlib import Path
import pymupdf
from docx import Document as DocxDocument


def extract_text(file_path: str) -> list[dict]:
    path = Path(file_path)
    extension = path.suffix.lower()

    if extension == ".pdf":
        pages = []

        with pymupdf.open(path) as pdf:
            for page_number, page in enumerate(pdf, start=1):
                text = page.get_text(sort=True).strip()

                if text:
                    pages.append({"page": page_number, "text": text})

        return pages

    if extension == ".docx":
        document = DocxDocument(str(path))

        text = "\n".join(
            paragraphs for paragraphs in document.paragraphs if paragraphs.text.strip()
        )

        return [{"page": 1, "text": text}]

    if extension == ".txt":
        text = path.read_text(encoding="utf-8-sig")

        return [{"page": 1, "text": text}]
    
    raise ValueError("Unsupported document format")
