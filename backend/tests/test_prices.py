"""Price endpoint tests."""

import pytest
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.tests.conftest import FIXTURE_DIR, load_fixture

client = TestClient(app)

DATA_AS_OF = load_fixture("stocks.json")["data_as_of"]


def test_prices_ogdc_1m_returns_data():
    response = client.get("/api/v1/stocks/OGDC/prices?range=1M")
    assert response.status_code == 200
    data = response.json()
    assert data["symbol"] == "OGDC"
    assert data["range"] == "1M"
    assert len(data["candles"]) > 0
    assert data["data_as_of"] == DATA_AS_OF


def test_prices_1m_fewer_rows_than_1y():
    r1m = client.get("/api/v1/stocks/OGDC/prices?range=1M")
    r1y = client.get("/api/v1/stocks/OGDC/prices?range=1Y")
    assert r1m.status_code == 200
    assert r1y.status_code == 200
    assert len(r1m.json()["candles"]) < len(r1y.json()["candles"])


def test_prices_candles_ascending_by_date():
    response = client.get("/api/v1/stocks/OGDC/prices?range=1Y")
    assert response.status_code == 200
    dates = [c["date"] for c in response.json()["candles"]]
    assert dates == sorted(dates)


def test_prices_no_data_after_data_as_of():
    response = client.get("/api/v1/stocks/OGDC/prices?range=1Y")
    assert response.status_code == 200
    dates = [c["date"] for c in response.json()["candles"]]
    for d in dates:
        assert d <= DATA_AS_OF


def test_prices_unknown_symbol_returns_error():
    response = client.get("/api/v1/stocks/XXXX/prices")
    assert response.status_code == 404
    data = response.json()
    assert "error" in data
    assert "code" in data["error"]
    assert "message" in data["error"]


def test_prices_known_symbol_no_data_returns_empty_list():
    # A known symbol without a price fixture -> empty candles, not error
    stocks = {s["symbol"] for s in load_fixture("stocks.json")["stocks"]}
    missing = next((s for s in sorted(stocks) if not (FIXTURE_DIR / f"prices_{s}.json").exists()), None)
    if missing is None:
        pytest.skip("every known symbol has a price fixture")
    response = client.get(f"/api/v1/stocks/{missing}/prices")
    assert response.status_code == 200
    data = response.json()
    assert data["candles"] == []


def test_prices_no_duplicate_dates():
    # Repository must not return the same date twice
    response = client.get("/api/v1/stocks/OGDC/prices?range=1Y")
    assert response.status_code == 200
    dates = [c["date"] for c in response.json()["candles"]]
    assert len(dates) == len(set(dates)), "duplicate dates found"
