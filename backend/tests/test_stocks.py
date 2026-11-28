"""Stocks endpoint tests."""

from fastapi.testclient import TestClient
from backend.app.main import app
from backend.tests.conftest import load_fixture

client = TestClient(app)

DATA_AS_OF = load_fixture("stocks.json")["data_as_of"]


def test_stocks_returns_15_items():
    response = client.get("/api/v1/stocks")
    assert response.status_code == 200
    data = response.json()
    assert len(data["stocks"]) == 15
    assert data["data_as_of"] == DATA_AS_OF
    symbols = [s["symbol"] for s in data["stocks"]]
    assert "OGDC" in symbols
    assert "HBL" in symbols
    assert "LUCK" in symbols
