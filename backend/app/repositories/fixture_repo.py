"""Repository facade — serves live SQLite data when available, else fixtures.

Priority per domain:
- market data (stocks, prices, data_as_of): live DB if `daily_ohlcv` has rows,
  otherwise fixtures/*.json.
- signals/reliability/model_version: live DB only when an active trained
  `model_runs` row with persisted `signals` exists, otherwise fixtures.

Replace-with-SQLite note: this file started as a fixture placeholder; the
live path now lives in `live_repo.py` (pure sqlite3, no pandas/sklearn).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from backend.app.repositories import live_repo

FIXTURE_DIR = Path(__file__).resolve().parent.parent.parent.parent / "fixtures"

_cache: Dict[str, Any] = {}


def _load(name: str) -> Any:
    if name not in _cache:
        path = FIXTURE_DIR / name
        _cache[name] = json.loads(path.read_text(encoding="utf-8"))
    return _cache[name]


def get_stocks() -> List[Dict[str, Any]]:
    live = live_repo.get_stocks()
    if live is not None:
        return live
    return _load("stocks.json").get("stocks", [])


def get_data_as_of() -> str:
    """Latest market-data date (DB) or fixture snapshot date."""
    live = live_repo.get_data_as_of()
    if live:
        return live
    return _load("stocks.json").get("data_as_of", "")


def get_signal_data_as_of() -> str:
    """data_as_of of the active model run; falls back to market data date."""
    live = live_repo.get_signal_data_as_of()
    if live:
        return live
    return get_data_as_of()


def get_prices(symbol: str) -> List[Dict[str, Any]]:
    """Return all candles for a symbol, ascending by date. [] if no data."""
    live = live_repo.get_prices(symbol)
    if live is not None:
        return live
    path = FIXTURE_DIR / f"prices_{symbol}.json"
    if not path.exists():
        return []
    _load(f"prices_{symbol}.json")
    return _cache[f"prices_{symbol}.json"].get("candles", [])


def _signals_payload() -> Optional[Dict[str, Any]]:
    """Live signal payload when an active model run exists, else None."""
    if not live_repo.signals_available():
        return None
    current = live_repo.get_current_signals() or []
    historical = live_repo.get_historical_signals() or []
    return {
        "current_signals": current,
        "historical_signals": historical,
        "model_version": live_repo.get_model_version() or "",
    }


def get_signals_payload() -> Dict[str, Any]:
    live = _signals_payload()
    if live is not None:
        return live
    return _load("signals.json")


def get_current_signals() -> List[Dict[str, Any]]:
    return get_signals_payload().get("current_signals", [])


def get_historical_signals() -> List[Dict[str, Any]]:
    return get_signals_payload().get("historical_signals", [])


def get_model_version() -> str:
    return get_signals_payload().get("model_version", "")


def get_reliability() -> List[Dict[str, Any]]:
    live = live_repo.get_reliability()
    if live is not None:
        return live
    return _load("reliability.json").get("reliability", [])
