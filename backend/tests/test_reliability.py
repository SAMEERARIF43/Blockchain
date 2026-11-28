"""Reliability endpoint tests."""

import pytest
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.tests.conftest import load_fixture

client = TestClient(app)


def _low_sample_symbol() -> str | None:
    for item in load_fixture("reliability.json")["reliability"]:
        if int(item.get("sample_size", 0)) < 30:
            return item["symbol"]
    return None


def test_reliability_ogdc_returns_metrics():
    response = client.get("/api/v1/signals/OGDC/reliability")
    assert response.status_code == 200
    data = response.json()
    assert data["symbol"] == "OGDC"
    assert data["sample_size"] > 0
    assert data["hit_rate"] is not None


def test_reliability_low_sample_returns_null_hit_rate():
    sym = _low_sample_symbol()
    if sym is None:
        pytest.skip("no low-sample symbol in reliability fixture")
    response = client.get(f"/api/v1/signals/{sym}/reliability")
    assert response.status_code == 200
    data = response.json()
    assert data["symbol"] == sym
    assert data["sample_size"] < 30
    assert data["hit_rate"] is None


def test_reliability_unknown_symbol():
    response = client.get("/api/v1/signals/XXXX/reliability")
    assert response.status_code == 404

