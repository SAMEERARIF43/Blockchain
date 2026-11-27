"""Fixture-backed repository (temporary placeholder for SQLite).

Loads JSON fixture files from the fixtures/ directory.
Replace with SQLite repository by hour 5 — services call only this layer.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

FIXTURE_DIR = Path(__file__).resolve().parent.parent.parent.parent.parent / "fixtures"

_cache: Dict[str, Any] = {}


def _load(name: str) -> Any:
    if name not in _cache:
        path = FIXTURE_DIR / name
        _cache[name] = json.loads(path.read_text(encoding="utf-8"))
    return _cache[name]


def get_stocks() -> List[Dict[str, Any]]:
    return _load("stocks.json").get("stocks", [])


def get_data_as_of() -> str:
    return _load("stocks.json").get("data_as_of", "")


def get_prices(symbol: str) -> List[Dict[str, Any]]:
    """Return all candles for a symbol, ascending by date. [] if no fixture."""
    path = FIXTURE_DIR / f"prices_{symbol}.json"
    if not path.exists():
        return []
    _load(f"prices_{symbol}.json")
    return _cache[f"prices_{symbol}.json"].get("candles", [])


def get_signals_payload() -> Dict[str, Any]:
    return _load("signals.json")


def get_current_signals() -> List[Dict[str, Any]]:
    return get_signals_payload().get("current_signals", [])


def get_historical_signals() -> List[Dict[str, Any]]:
    return get_signals_payload().get("historical_signals", [])


def get_model_version() -> str:
    return get_signals_payload().get("model_version", "")


def get_reliability() -> List[Dict[str, Any]]:
    return _load("reliability.json").get("reliability", [])
