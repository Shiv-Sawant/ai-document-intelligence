from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from app.core.database import engine
from app.api.auth import router as auth_router
from app.api.documents import router as document_router
<<<<<<< HEAD
from app.api.search import router as search_router

=======
>>>>>>> origin/main
import app.models

app = FastAPI(
    title="AI Document Intelligence API",
    version="1.0.0",
    description="AI-powered document analysis platform",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(document_router)
<<<<<<< HEAD
app.include_router(search_router)
=======
>>>>>>> origin/main


@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "service": "AI Document Intelligence"}


@app.get("/api/health/db")
async def database_health():
    async with engine.connect() as conn:
        result = await conn.execute(text("SELECT 1"))

    return {"database": "connected", "result": result.scalar()}
