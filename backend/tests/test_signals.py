"""Signals endpoint tests."""

from fastapi.testclient import TestClient
from backend.app.main import app
from backend.tests.conftest import load_fixture

client = TestClient(app)

_SIGNALS_FIXTURE = load_fixture("signals.json")
DATA_AS_OF = _SIGNALS_FIXTURE["data_as_of"]
MODEL_VERSION = _SIGNALS_FIXTURE["model_version"]


def test_signals_query_returns_only_requested_symbols():
    response = client.post(
        "/api/v1/signals/query", json={"symbols": ["OGDC", "HBL"]}
    )
    assert response.status_code == 200
    data = response.json()
    returned_symbols = [s["symbol"] for s in data["signals"]]
    assert returned_symbols == ["OGDC", "HBL"]
    assert data["as_of"] == DATA_AS_OF
    assert data["model_version"] == MODEL_VERSION
    assert data["disclaimer"] == "AI estimate for education, not financial advice."
    for s in data["signals"]:
        assert "signal_date" in s
        assert "direction" in s
        assert "probability_up" in s


def test_signals_query_unknown_symbol_rejected():
    response = client.post(
        "/api/v1/signals/query", json={"symbols": ["OGDC", "XXXX"]}
    )
    assert response.status_code == 400
    data = response.json()
    assert "error" in data
    assert "code" in data["error"]


def test_signals_query_more_than_20_rejected():
    many = [f"SYM{i}" for i in range(21)]
    response = client.post("/api/v1/signals/query", json={"symbols": many})
    assert response.status_code == 400
    data = response.json()
    assert "error" in data


def test_signals_query_lowercase_and_duplicates_cleaned():
    response = client.post(
        "/api/v1/signals/query", json={"symbols": ["ogdc", "hbl", "OGDC", "hbl"]}
    )
    assert response.status_code == 200
    data = response.json()
    returned = [s["symbol"] for s in data["signals"]]
    assert returned == ["OGDC", "HBL"]


def test_signals_query_empty_list_rejected():
    response = client.post("/api/v1/signals/query", json={"symbols": []})
    assert response.status_code == 400


def test_signal_history_ogdc():
    response = client.get("/api/v1/signals/OGDC/history")
    assert response.status_code == 200
    data = response.json()
    assert data["symbol"] == "OGDC"
    assert len(data["signals"]) > 0
    # Ascending by date
    dates = [s["signal_date"] for s in data["signals"]]
    assert dates == sorted(dates)
    # Each has outcome and fold_id
    for s in data["signals"]:
        assert s["outcome"] in ("correct", "incorrect", "pending")
        assert "fold_id" in s
        assert "train_cutoff" in s


def test_signal_history_unknown_symbol_rejected():
    response = client.get("/api/v1/signals/XXXX/history")
    assert response.status_code == 404

