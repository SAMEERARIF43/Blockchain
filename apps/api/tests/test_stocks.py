"""Stocks endpoint tests."""

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_stocks_returns_15_items():
    response = client.get("/api/v1/stocks")
    assert response.status_code == 200
    data = response.json()
    assert len(data["stocks"]) == 15
    assert data["data_as_of"] == "2026-01-28"
    symbols = [s["symbol"] for s in data["stocks"]]
    assert "OGDC" in symbols
    assert "HBL" in symbols
    assert "LUCK" in symbols
