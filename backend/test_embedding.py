import asyncio

from app.services.embedding_service import generate_embedding




async def main():
    text = "FastAPI is a Python framework for building APIs."
    
    embedding = await generate_embedding(text)
    
    print("Vector dimensions:", len(embedding))
    print("First 5 values:", embedding[:5])
    
if __name__ == '__main__':
    asyncio.run(main())