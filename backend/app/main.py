"""PSX Signal Lab — FastAPI backend."""

import os
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from backend.app.api.routes import stocks, prices, signals, chat

app = FastAPI(title="PSX Signal Lab API", version="0.1.0")

raw_origins = os.environ.get("API_ALLOWED_ORIGIN", "http://localhost:3000")
allowed_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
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
    return {"status": "ok"}


@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content=exc.detail)


app.include_router(stocks.router, prefix="/api/v1")
app.include_router(prices.router, prefix="/api/v1")
app.include_router(signals.router, prefix="/api/v1")
app.include_router(chat.router, prefix="/api/v1")

FRONTEND_OUT = Path(__file__).resolve().parent.parent.parent / "frontend" / "out"
if FRONTEND_OUT.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_OUT), html=True), name="frontend")
