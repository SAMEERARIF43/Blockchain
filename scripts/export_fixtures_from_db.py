"""Export the trained SQLite DB (data/psx_signal_lab.db) into fixtures/*.json.

The Dev-B API (backend.app.main) serves the frontend from JSON fixtures.
This script regenerates those fixtures from the real walk-forward trained
database so the UI shows genuine model signals, prices, and hit rates.

Usage:
    .venv/Scripts/python.exe scripts/export_fixtures_from_db.py
"""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "data" / "psx_signal_lab.db"
FIXTURE_DIR = ROOT / "fixtures"

# How many recent out-of-sample signals per symbol to export for chart markers/history.
HISTORY_PER_SYMBOL = 250

DIRECTION_MAP = {
    "likely_up": "UP",
    "likely_down": "DOWN",
    "no_clear_direction": "no clear direction",
}


def _dir(prob_up: float) -> str:
    if prob_up >= 0.55:
        return "UP"
    if prob_up <= 0.45:
        return "DOWN"
    return "no clear direction"


def main() -> None:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row

    model = conn.execute(
        "SELECT * FROM model_runs WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1"
    ).fetchone()
    if model is None:
        raise SystemExit("No active model run in DB — run training first.")
    mv = model["model_version"]
    data_as_of = model["data_as_of"]
    metrics = json.loads(model["metrics_json"])
    per_symbol_metrics = metrics.get("per_symbol", {})
    baseline_accuracy = round(max(metrics.get("baseline_up_rate", 0.5), 1 - metrics.get("baseline_up_rate", 0.5)), 4)

    watchlist = {
        r["symbol"]: {"company_name": r["company_name"], "sector": r["sector"]}
        for r in conn.execute(
            "SELECT symbol, company_name, sector FROM symbols WHERE is_active = 1 ORDER BY symbol"
        )
    }
    # Prefer watchlist names/sectors from backend.data.watchlist when available
    try:
        from backend.data.watchlist import WATCHLIST

        wl = {w["symbol"]: w for w in WATCHLIST}
    except Exception:
        wl = {}

    symbols = [r["symbol"] for r in conn.execute(
        "SELECT symbol FROM symbols WHERE is_active = 1 ORDER BY symbol"
    )]

    FIXTURE_DIR.mkdir(parents=True, exist_ok=True)

    # ---- stocks.json ----
    stocks = []
    for sym in symbols:
        meta = wl.get(sym) or watchlist.get(sym) or {}
        stocks.append(
            {
                "symbol": sym,
                "name": meta.get("company_name") or meta.get("name") or sym,
                "sector": meta.get("sector") or "",
                "data_as_of": data_as_of,
            }
        )
    (FIXTURE_DIR / "stocks.json").write_text(
        json.dumps({"stocks": stocks, "data_as_of": data_as_of}, indent=2), encoding="utf-8"
    )

    # ---- prices_{SYM}.json (all history, ascending, with SMA20/SMA50) ----
    for sym in symbols:
        rows = conn.execute(
            "SELECT trade_date, open, high, low, close, volume FROM daily_ohlcv "
            "WHERE symbol = ? ORDER BY trade_date ASC",
            (sym,),
        ).fetchall()
        closes = [float(r["close"]) for r in rows]
        candles = []
        for i, r in enumerate(rows):
            window20 = closes[max(0, i - 19) : i + 1]
            window50 = closes[max(0, i - 49) : i + 1]
            candles.append(
                {
                    "date": r["trade_date"],
                    "open": round(float(r["open"]), 2),
                    "high": round(float(r["high"]), 2),
                    "low": round(float(r["low"]), 2),
                    "close": round(float(r["close"]), 2),
                    "volume": int(r["volume"]),
                    "sma20": round(sum(window20) / len(window20), 2),
                    "sma50": round(sum(window50) / len(window50), 2),
                }
            )
        (FIXTURE_DIR / f"prices_{sym}.json").write_text(
            json.dumps({"symbol": sym, "data_as_of": data_as_of, "candles": candles}, indent=2),
            encoding="utf-8",
        )

    # ---- signals.json ----
    current_signals = []
    historical_signals = []
    for sym in symbols:
        latest = conn.execute(
            "SELECT signal_date, direction, probability_up FROM signals "
            "WHERE symbol = ? AND model_version = ? ORDER BY signal_date DESC LIMIT 1",
            (sym, mv),
        ).fetchone()
        if latest:
            current_signals.append(
                {
                    "symbol": sym,
                    "signal_date": latest["signal_date"],
                    "direction": DIRECTION_MAP.get(latest["direction"], _dir(float(latest["probability_up"]))),
                    "probability_up": round(float(latest["probability_up"]), 4),
                    "status": "new",
                }
            )

        hist = conn.execute(
            "SELECT signal_date, direction, probability_up, is_resolved, is_correct, fold_id "
            "FROM signals WHERE symbol = ? AND model_version = ? AND is_out_of_sample = 1 "
            "ORDER BY signal_date DESC LIMIT ?",
            (sym, mv, HISTORY_PER_SYMBOL),
        ).fetchall()
        for s in reversed(hist):  # ascending for the frontend
            prob_up = float(s["probability_up"])
            if not s["is_resolved"]:
                outcome = "pending"
            elif s["is_correct"] is None:
                outcome = "pending"
            else:
                outcome = "correct" if s["is_correct"] == 1 else "incorrect"
            historical_signals.append(
                {
                    "symbol": sym,
                    "signal_date": s["signal_date"],
                    "direction": DIRECTION_MAP.get(s["direction"], _dir(prob_up)),
                    "probability_up": round(prob_up, 4),
                    "outcome": outcome,
                    "fold_id": s["fold_id"] or "",
                    "train_cutoff": s["signal_date"],
                }
            )

    (FIXTURE_DIR / "signals.json").write_text(
        json.dumps(
            {
                "data_as_of": data_as_of,
                "model_version": mv,
                "current_signals": current_signals,
                "historical_signals": historical_signals,
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    # ---- reliability.json (from OOS resolved signals + run metrics) ----
    reliability = []
    for sym in symbols:
        stats = conn.execute(
            "SELECT COUNT(*) AS n, AVG(CAST(is_correct AS REAL)) AS hit "
            "FROM signals WHERE symbol = ? AND model_version = ? "
            "AND is_resolved = 1 AND is_out_of_sample = 1 AND is_correct IS NOT NULL",
            (sym, mv),
        ).fetchone()
        m = per_symbol_metrics.get(sym, {})
        n = int(stats["n"] or 0)
        reliability.append(
            {
                "symbol": sym,
                "sample_size": n,
                "hit_rate": round(float(stats["hit"]), 4) if stats["hit"] is not None else None,
                "brier_score": m.get("brier_score"),
                "ece": m.get("ece"),
                "baseline_accuracy": baseline_accuracy,
            }
        )
    (FIXTURE_DIR / "reliability.json").write_text(
        json.dumps({"data_as_of": data_as_of, "reliability": reliability}, indent=2),
        encoding="utf-8",
    )

    conn.close()
    print(f"Exported fixtures from {mv} (data_as_of={data_as_of})")
    print(f"  stocks={len(stocks)} prices_files={len(symbols)} "
          f"current_signals={len(current_signals)} historical_signals={len(historical_signals)}")


if __name__ == "__main__":
    main()
