import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import (
    RequestValidationError,
    HTTPException as StarletteHTTPException,
)
from fastapi.responses import JSONResponse


from sqlalchemy import text
from app.core.database import engine
from app.api.auth import router as auth_router
from app.api.documents import router as document_router
from app.api.search import router as search_router
from app.api.qa import router as qa_router
from app.api.conversations import router as conversations_router

import app.models

logger = logging.getLogger(__name__)


app = FastAPI(
    title="AI Document Intelligence API",
    version="1.0.0",
    description="AI-powered document analysis platform",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://ai-document-frontend.onrender.com",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(StarletteHTTPException)
async def debug_http_exception(
    request: Request,
    exc: StarletteHTTPException,
):
    if exc.status_code == 400:
        logger.error(
            "HTTP 400: %s | Cause: %r",
            exc.detail,
            exc.__cause__,
            exc_info=(
                (
                    type(exc.__cause__),
                    exc.__cause__,
                    exc.__cause__.__traceback__,
                )
                if exc.__cause__
                else False
            ),
        )

    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request, exc):
    print("REQUEST VALIDATION ERROR:", exc.errors())

    return JSONResponse(
        status_code=422,
        content={"detail": exc.errors()},
    )


app.include_router(auth_router)
app.include_router(document_router)
app.include_router(search_router)
app.include_router(qa_router)
app.include_router(conversations_router)


@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "service": "AI Document Intelligence"}


@app.get("/api/health/db")
async def database_health():
    async with engine.connect() as conn:
        result = await conn.execute(text("SELECT 1"))

    return {"database": "connected", "result": result.scalar()}
