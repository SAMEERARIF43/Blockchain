"""PSX Signal Lab — FastAPI backend (Dev B owns routes/services).

Chunk 2: fixtures + backend API routes. No training or scraping in requests.
"""

import os
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from backend.app.api.routes import stocks, prices, signals, chat

app = FastAPI(title="PSX Signal Lab API", version="0.1.0")

# CORS: allow frontend origin from env variable
FRONTEND_ORIGIN = os.environ.get("API_ALLOWED_ORIGIN", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    """Serve the frontend entrypoint when built; otherwise JSON status for smoke tests."""
    index = Path(__file__).resolve().parent.parent.parent / "frontend" / "out" / "index.html"
    if index.is_file():
        from fastapi.responses import FileResponse

        return FileResponse(index)
    return {
        "name": "PSX Signal Lab API",
        "version": "0.1.0",
        "status": "ok",
        "disclaimer": "AI estimate for education, not financial advice.",
    }


@app.get("/api/v1/health")
def health():
    """Health check. Returns OK when the API is running."""
    return {"status": "ok"}


# Standard error envelope for all HTTPException errors
@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content=exc.detail)


# Include routers under /api/v1
app.include_router(stocks.router, prefix="/api/v1")
app.include_router(prices.router, prefix="/api/v1")
app.include_router(signals.router, prefix="/api/v1")
app.include_router(chat.router, prefix="/api/v1")

# NOTE: Dev A owns data/ML. Do not add training, scraping, or model endpoints here.

# Serve the statically-exported Next.js frontend (frontend/out) on the same port.
# Mount LAST so /api/v1/* routes always win. Missing dir (dev before `npm run build`)
# simply means the API runs without the UI.
FRONTEND_OUT = Path(__file__).resolve().parent.parent.parent / "frontend" / "out"
if FRONTEND_OUT.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_OUT), html=True), name="frontend")
