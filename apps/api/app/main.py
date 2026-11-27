"""PSX Signal Lab — FastAPI backend (Dev B owns routes/services).

Chunk 1: minimal skeleton. Only GET /api/v1/health exists.
"""

from fastapi import FastAPI

app = FastAPI(title="PSX Signal Lab API", version="0.1.0")


@app.get("/api/v1/health")
def health():
    """Health check. Returns OK when the API is running."""
    return {"status": "ok"}


# NOTE: Dev A owns data/ML. Do not add training, scraping, or model endpoints here.
# Future endpoints (added in later chunks by Dev B):
#   GET  /api/v1/stocks
#   GET  /api/v1/stocks/{symbol}/prices
#   POST /api/v1/signals/query
#   GET  /api/v1/signals/{symbol}/history
#   GET  /api/v1/signals/{symbol}/reliability
