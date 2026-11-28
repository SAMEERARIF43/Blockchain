"""Live SQLite-backed repository — reads the real ingest/training output.

Data source: data/psx_signal_lab.db (override with PSX_DB_PATH), populated by
`python -m backend.data.ingest` and `python -m backend.models.train_all`
(or `python -m scripts.seed_demo`). Every getter returns None when the DB (or
the required table) is absent, so callers can fall back to fixtures.

Pure stdlib (sqlite3/json) — no pandas/sklearn needed at request time.
"""

from __future__ import annotations

import json
import os
import sqlite3
from pathlib import Path
from typing import Any, Optional

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_DB_PATH = Path(REPO_ROOT / "data" / "psx_signal_lab.db")

_DIR_TO_DIR = {"likely_up": "UP", "likely_down": "DOWN", "no_clear_direction": "FLAT"}


def _db_path() -> Path:
    # PSX_LIVE_DB_PATH overrides only the API read path; PSX_DB_PATH is shared
    # with backend.db.database (the training pipeline) and is honored as a
    # fallback so both stay configurable.
    env = os.getenv("PSX_LIVE_DB_PATH") or os.getenv("PSX_DB_PATH")
    return Path(env) if env else DEFAULT_DB_PATH


def _connect() -> Optional[sqlite3.Connection]:
    path = _db_path()
    if not path.is_file():
        return None
    try:
        conn = sqlite3.connect(str(path))
        conn.row_factory = sqlite3.Row
        conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='symbols'"
        ).fetchone()
        return conn
    except sqlite3.Error:
        return None


def _table_exists(conn: sqlite3.Connection, table: str) -> bool:
    return (
        conn.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table,)
        ).fetchone()
        is not None
    )


def _active_run(conn: sqlite3.Connection) -> Optional[sqlite3.Row]:
    if not _table_exists(conn, "model_runs"):
        return None
    return conn.execute(
        "SELECT * FROM model_runs WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1"
    ).fetchone()


def _has_rows(conn: sqlite3.Connection, table: str) -> bool:
    try:
        return conn.execute(f"SELECT 1 FROM {table} LIMIT 1").fetchone() is not None
    except sqlite3.Error:
        return False


def market_available() -> bool:
    """True when the DB exists and has ingested OHLCV/symbols."""
    conn = _connect()
    if conn is None:
        return False
    try:
        return _has_rows(conn, "daily_ohlcv")
    finally:
        conn.close()


def signals_available() -> bool:
    """True when an active trained model run with persisted signals exists."""
    conn = _connect()
    if conn is None:
        return False
    try:
        run = _active_run(conn)
        return run is not None and _has_rows(conn, "signals")
    finally:
        conn.close()


# ---------------------------------------------------------------- stocks ----

def get_stocks() -> Optional[list[dict[str, Any]]]:
    conn = _connect()
    if conn is None or not _has_rows(conn, "symbols"):
        if conn:
            conn.close()
        return None
    try:
        rows = conn.execute(
            "SELECT symbol, company_name, sector, max_date FROM symbols WHERE is_active = 1 ORDER BY symbol"
        ).fetchall()
        overall = conn.execute("SELECT MAX(trade_date) FROM daily_ohlcv").fetchone()[0]
        return [
            {
                "symbol": r["symbol"],
                "name": r["company_name"],
                "sector": r["sector"] or "",
                "data_as_of": r["max_date"] or overall or "",
            }
            for r in rows
        ]
    finally:
        conn.close()


def get_data_as_of() -> Optional[str]:
    """Latest ingested trade date (market data)."""
    conn = _connect()
    if conn is None:
        return None
    try:
        row = conn.execute("SELECT MAX(trade_date) FROM daily_ohlcv").fetchone()
        return row[0] if row and row[0] else None
    except sqlite3.Error:
        return None
    finally:
        conn.close()


def get_signal_data_as_of() -> Optional[str]:
    """data_as_of of the active model run (may lag the latest OHLCV date)."""
    conn = _connect()
    if conn is None:
        return None
    try:
        run = _active_run(conn)
        return run["data_as_of"] if run else None
    except sqlite3.Error:
        return None
    finally:
        conn.close()


# ---------------------------------------------------------------- prices ----

def get_prices(symbol: str) -> Optional[list[dict[str, Any]]]:
    """Daily candles with a 20-day SMA, ascending by date."""
    conn = _connect()
    if conn is None:
        return None
    try:
        if not _has_rows(conn, "daily_ohlcv"):
            conn.close()
            return None
        rows = conn.execute(
            """
            SELECT trade_date AS date, open, high, low, close, volume
            FROM daily_ohlcv WHERE symbol = ? ORDER BY trade_date ASC
            """,
            (symbol.upper(),),
        ).fetchall()
        candles: list[dict[str, Any]] = []
        closes: list[float] = []
        for r in rows:
            closes.append(float(r["close"]))
            sma20 = None
            sma50 = None
            if len(closes) >= 20:
                sma20 = round(sum(closes[-20:]) / 20.0, 4)
            if len(closes) >= 50:
                sma50 = round(sum(closes[-50:]) / 50.0, 4)
            candles.append(
                {
                    "date": r["date"],
                    "open": float(r["open"]),
                    "high": float(r["high"]),
                    "low": float(r["low"]),
                    "close": float(r["close"]),
                    "volume": int(r["volume"]),
                    "sma20": sma20,
                    "sma50": sma50,
                }
            )
        return candles
    except sqlite3.Error:
        return None
    finally:
        conn.close()


# ---------------------------------------------------------------- signals ---

def _run_and_signals() -> tuple[Optional[sqlite3.Row], list[sqlite3.Row], Optional[sqlite3.Connection]]:
    conn = _connect()
    if conn is None:
        return None, [], None
    run = _active_run(conn)
    if run is None or not _table_exists(conn, "signals"):
        conn.close()
        return None, [], None
    rows = conn.execute(
        "SELECT * FROM signals WHERE model_version = ? ORDER BY symbol, signal_date",
        (run["model_version"],),
    ).fetchall()
    return run, rows, conn


def get_model_version() -> Optional[str]:
    conn = _connect()
    if conn is None:
        return None
    try:
        run = _active_run(conn)
        return run["model_version"] if run else None
    finally:
        conn.close()


def get_current_signals() -> Optional[list[dict[str, Any]]]:
    """Latest ('live_latest') signal per symbol for the active run."""
    run, rows, conn = _run_and_signals()
    if conn is None:
        return None
    try:
        latest: dict[str, sqlite3.Row] = {}
        for r in rows:
            if r["fold_id"] == "live_latest":
                latest[r["symbol"]] = r
        return [
            {
                "symbol": r["symbol"],
                "signal_date": r["signal_date"],
                "direction": _DIR_TO_DIR.get(r["direction"], "FLAT"),
                "probability_up": float(r["probability_up"]),
                "model_version": r["model_version"],
                "status": "resolved" if r["is_resolved"] else "new",
            }
            for r in latest.values()
        ]
    finally:
        conn.close()


def get_historical_signals() -> Optional[list[dict[str, Any]]]:
    """Resolved/unresolved out-of-sample signals for the active run."""
    run, rows, conn = _run_and_signals()
    if conn is None:
        return None
    try:
        cutoff = run["train_end"]
        out = []
        for r in rows:
            if r["fold_id"] == "live_latest":
                continue
            if r["is_resolved"]:
                outcome = "pending" if r["is_correct"] is None else ("correct" if r["is_correct"] else "incorrect")
            else:
                outcome = "pending"
            out.append(
                {
                    "symbol": r["symbol"],
                    "signal_date": r["signal_date"],
                    "direction": _DIR_TO_DIR.get(r["direction"], "FLAT"),
                    "probability_up": float(r["probability_up"]),
                    "outcome": outcome,
                    "fold_id": r["fold_id"],
                    "train_cutoff": cutoff,
                }
            )
        return out
    finally:
        conn.close()


def get_reliability() -> Optional[list[dict[str, Any]]]:
    """Per-symbol OOS directional hit rate, Brier score and ECE from the DB."""
    run, rows, conn = _run_and_signals()
    if conn is None:
        return None
    try:
        by_symbol: dict[str, list[sqlite3.Row]] = {}
        for r in rows:
            if r["fold_id"] != "live_latest":
                by_symbol.setdefault(r["symbol"], []).append(r)

        results = []
        for sym, recs in sorted(by_symbol.items()):
            resolved = [r for r in recs if r["is_resolved"] and r["actual_up"] is not None]
            directional = [
                r for r in resolved if r["direction"] in ("likely_up", "likely_down") and r["is_correct"] is not None
            ]
            n = len(directional)
            hit_rate = (
                round(sum(1 for r in directional if r["is_correct"]) / n, 4) if n else None
            )
            brier = (
                round(
                    sum((float(r["probability_up"]) - float(r["actual_up"])) ** 2 for r in resolved) / len(resolved),
                    4,
                )
                if resolved
                else None
            )
            ece = _ece([float(r["probability_up"]) for r in resolved], [int(r["actual_up"]) for r in resolved])
            up_rate = sum(int(r["actual_up"]) for r in resolved) / len(resolved) if resolved else 0.5
            results.append(
                {
                    "symbol": sym,
                    "sample_size": n,
                    "hit_rate": hit_rate,
                    "brier_score": brier,
                    "ece": ece,
                    "baseline_accuracy": round(max(up_rate, 1 - up_rate), 4),
                }
            )
        return results
    finally:
        conn.close()


def _ece(probs: list[float], labels: list[int], n_bins: int = 10) -> Optional[float]:
    if not probs:
        return None
    bins: list[list[tuple[float, int]]] = [[] for _ in range(n_bins)]
    for p, y in zip(probs, labels):
        bins[min(n_bins - 1, int(p * n_bins))].append((p, y))
    ece = 0.0
    n = len(probs)
    for b in bins:
        if not b:
            continue
        conf = sum(p for p, _ in b) / len(b)
        acc = sum(y for _, y in b) / len(b)
        ece += (len(b) / n) * abs(acc - conf)
    return round(ece, 4)
