from google import genai
from google.genai import types

from app.core.config import settings

client = genai.Client(api_key=settings.GEMINI_API_KEY)

EMBEDDING_MODEL = "gemini-embedding-2"
EMBEDDING_DIMENSION = 768


async def generate_embedding(text: str) -> list[float]:
    if not text.strip():
        raise ValueError("Cannot embed empty text")

    response = await client.aio.models.embed_content(
        model=EMBEDDING_MODEL,
        contents=text,
        config=types.EmbedContentConfig(output_dimensionality=EMBEDDING_DIMENSION),
    )

    if not response.embeddings or response.embeddings[0].values is None:
        raise ValueError("Gemini returned no embedding")

    return response.embeddings[0].values
