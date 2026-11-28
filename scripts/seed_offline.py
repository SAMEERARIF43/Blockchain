"""Offline one-command seed — no sklearn/yfinance required.

1. Ingests data/fixtures/psx_fallback.csv into SQLite (symbols + daily_ohlcv)
   via the real ingest pipeline.
2. Backfills the active `model_runs` row + `signals` table from
   fixtures/*.json so the API serves DB-backed data end-to-end.

The backfilled run keeps the fixtures' true model_version
("psx-logreg-1d-20260128") and is marked in metrics_json as a fixture
backfill. Running `python -m scripts.seed_demo` on a machine with a working
sklearn installs a genuine trained run and deactivates this one.

Usage (from repo root):  python -m scripts.seed_offline
"""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from backend.data.ingest import run_ingestion
from backend.db.database import DEFAULT_DB_PATH, get_connection, init_db

REPO_ROOT = Path(__file__).resolve().parent.parent
FIXTURES = REPO_ROOT / "fixtures"
BACKFILL_VERSION = "psx-logreg-1d-20260128"  # true provenance of fixtures/*.json

_DIR_MAP = {"UP": "likely_up", "DOWN": "likely_down"}


def _close_on_or_before(conn: sqlite3.Connection, symbol: str, day: str) -> float:
    row = conn.execute(
        "SELECT close FROM daily_ohlcv WHERE symbol = ? AND trade_date <= ? ORDER BY trade_date DESC LIMIT 1",
        (symbol, day),
    ).fetchone()
    return float(row[0]) if row else 0.0


def backfill_signals_from_fixtures(db_path: Path = DEFAULT_DB_PATH) -> dict:
    payload = json.loads((FIXTURES / "signals.json").read_text(encoding="utf-8"))
    data_as_of = payload.get("data_as_of", "")
    hist = payload.get("historical_signals", [])
    curr = payload.get("current_signals", [])

    dates = [s["signal_date"] for s in hist] or [data_as_of]
    metrics = {
        "source": "fixture_backfill",
        "note": "Signals backfilled from fixtures/*.json snapshot "
        "(model_version psx-logreg-1d-20260128). Run `python -m scripts.seed_demo` "
        "on a machine with working sklearn to replace with a real trained run.",
    }

    init_db(db_path)
    with get_connection(db_path) as conn:
        conn.execute("UPDATE model_runs SET is_active = 0")
        conn.execute(
            """
            INSERT OR REPLACE INTO model_runs (
                model_version, created_at, horizon,
                train_start, train_end, cal_start, cal_end, cal_sample_size,
                test_start, test_end, up_threshold, down_threshold,
                features_json, metrics_json, calibration_json, data_as_of, is_active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
            """,
            (
                BACKFILL_VERSION,
                datetime.now(timezone.utc).isoformat(),
                1,
                min(dates),
                max(dates),
                min(dates),
                max(dates),
                len(hist),
                min(dates),
                max(dates),
                0.55,
                0.45,
                "[]",
                json.dumps(metrics),
                "{}",
                data_as_of,
            ),
        )

        records = []
        for s in curr:
            sym = s["symbol"]
            day = s.get("signal_date") or data_as_of
            records.append(
                (
                    sym, day, None, 1, BACKFILL_VERSION, "live_latest",
                    float(s["probability_up"]), _DIR_MAP.get(s["direction"], "no_clear_direction"),
                    _close_on_or_before(conn, sym, day), None, None, 0, None, 1,
                )
            )
        for s in hist:
            sym = s["symbol"]
            day = s["signal_date"]
            direction = _DIR_MAP.get(s["direction"], "no_clear_direction")
            outcome = s.get("outcome", "pending")
            is_resolved = 0 if outcome == "pending" else 1
            is_correct = None if outcome == "pending" else (1 if outcome == "correct" else 0)
            # derive actual_up for directional calls so Brier/hit-rate are computable
            actual_up = None
            if direction == "likely_up":
                actual_up = None if is_correct is None else int(is_correct == 1)
            elif direction == "likely_down":
                actual_up = None if is_correct is None else int(is_correct == 0)
            records.append(
                (
                    sym, day, None, 1, BACKFILL_VERSION, s.get("fold_id", "fold"),
                    float(s["probability_up"]), direction,
                    _close_on_or_before(conn, sym, day), None, actual_up,
                    is_resolved, is_correct, 1,
                )
            )

        conn.executemany(
            """
            INSERT OR REPLACE INTO signals (
                symbol, signal_date, target_date, horizon, model_version, fold_id,
                probability_up, direction, entry_close, resolved_close,
                actual_up, is_resolved, is_correct, is_out_of_sample
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            records,
        )
        conn.commit()

    return {
        "model_version": BACKFILL_VERSION,
        "current_signals": len(curr),
        "historical_signals": len(hist),
        "data_as_of": data_as_of,
    }


def main() -> None:
    ingest = run_ingestion(source="csv", export_fixtures=False)
    print(
        f"Ingest: {ingest['verified_symbols_count']}/{ingest['total_candidates']} symbols "
        f"verified, data_as_of={ingest['data_as_of']}"
    )
    res = backfill_signals_from_fixtures()
    print(
        f"Backfilled model run {res['model_version']}: "
        f"{res['current_signals']} current + {res['historical_signals']} historical signals"
    )
    print(f"DB: {DEFAULT_DB_PATH}")


if __name__ == "__main__":
    main()
