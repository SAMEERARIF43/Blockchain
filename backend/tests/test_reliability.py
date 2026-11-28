"""Reliability endpoint tests."""

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_reliability_ogdc_returns_metrics():
    response = client.get("/api/v1/signals/OGDC/reliability")
    assert response.status_code == 200
    data = response.json()
    assert data["symbol"] == "OGDC"
    assert data["sample_size"] > 0
    assert data["hit_rate"] is not None


def test_reliability_low_sample_returns_null_hit_rate():
    # BOP has sample_size=8 (< 30) so hit_rate should be null
    response = client.get("/api/v1/signals/BOP/reliability")
    assert response.status_code == 200
    data = response.json()
    assert data["symbol"] == "BOP"
    assert data["sample_size"] == 8
    assert data["hit_rate"] is None


def test_reliability_unknown_symbol():
    response = client.get("/api/v1/signals/XXXX/reliability")
    assert response.status_code == 404

