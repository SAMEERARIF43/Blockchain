"""Price endpoint tests."""

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_prices_ogdc_1m_returns_data():
    response = client.get("/api/v1/stocks/OGDC/prices?range=1M")
    assert response.status_code == 200
    data = response.json()
    assert data["symbol"] == "OGDC"
    assert data["range"] == "1M"
    assert len(data["candles"]) > 0
    assert data["data_as_of"] == "2026-01-28"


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
        assert d <= "2026-01-28"


def test_prices_unknown_symbol_returns_error():
    response = client.get("/api/v1/stocks/XXXX/prices")
    assert response.status_code == 404
    data = response.json()
    assert "error" in data
    assert "code" in data["error"]
    assert "message" in data["error"]


def test_prices_known_symbol_no_data_returns_empty_list():
    # ENGRO is known but has no price fixture -> empty candles, not error
    response = client.get("/api/v1/stocks/ENGRO/prices")
    assert response.status_code == 200
    data = response.json()
    assert data["candles"] == []


def test_prices_no_duplicate_dates():
    # Repository must not return the same date twice
    response = client.get("/api/v1/stocks/OGDC/prices?range=1Y")
    assert response.status_code == 200
    dates = [c["date"] for c in response.json()["candles"]]
    assert len(dates) == len(set(dates)), "duplicate dates found"
