"""End-to-end PSX daily OHLCV ingestion, validation, SQLite loading, and fixture export."""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from backend.data.providers import CSVFallbackProvider, MarketDataProvider, YFinancePSXProvider
from backend.data.validator import MIN_USABLE_ROWS, validate_symbol_ohlcv
from backend.data.watchlist import WATCHLIST
from backend.db.database import DEFAULT_DB_PATH, get_connection, init_db

RAW_DIR = Path("data/raw")
PROCESSED_DIR = Path("data/processed")
FIXTURES_DIR = Path("data/fixtures")
FALLBACK_CSV = FIXTURES_DIR / "psx_fallback.csv"
CONTRACT_FIXTURE_CSV = FIXTURES_DIR / "psx_contract_fixture.csv"
QUALITY_REPORT_PATH = PROCESSED_DIR / "data_quality_report.json"


def generate_synthetic_fallback_csv(output_path: Path = FALLBACK_CSV, n_days: int = 520) -> Path:
    """Deterministic emergency fallback dataset ONLY if live download fails and no CSV exists."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(42)
    dates = pd.bdate_range(end="2026-11-27", periods=n_days)
    rows: list[dict[str, Any]] = []

    for idx, item in enumerate(WATCHLIST):
        sym = item["symbol"]
        price = 80.0 + idx * 18.5
        for d in dates:
            ret = float(rng.normal(0.0004, 0.018))
            open_p = round(price * (1.0 + float(rng.normal(0.0, 0.004))), 2)
            close_p = round(max(1.0, price * (1.0 + ret)), 2)
            high_p = round(max(open_p, close_p) * (1.0 + abs(float(rng.normal(0.0, 0.008)))), 2)
            low_p = round(max(0.5, min(open_p, close_p) * (1.0 - abs(float(rng.normal(0.0, 0.008))))), 2)
            vol = int(max(1000, rng.lognormal(12.5, 0.7)))
            rows.append(
                {
                    "symbol": sym,
                    "trade_date": d.strftime("%Y-%m-%d"),
                    "open": open_p,
                    "high": high_p,
                    "low": low_p,
                    "close": close_p,
                    "volume": vol,
                }
            )
            price = close_p

    pd.DataFrame(rows).to_csv(output_path, index=False)
    return output_path


def run_ingestion(
    source: str = "live",
    db_path: Path = DEFAULT_DB_PATH,
    csv_path: Path = FALLBACK_CSV,
    export_fixtures: bool = True,
    quality_report_path: Path = QUALITY_REPORT_PATH,
) -> dict[str, Any]:
    """Ingest all watchlist symbols, validate OHLCV, save raw & SQLite, emit quality report."""
    init_db(db_path)
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    FIXTURES_DIR.mkdir(parents=True, exist_ok=True)

    provider: MarketDataProvider
    if source == "csv":
        if not csv_path.exists():
            generate_synthetic_fallback_csv(csv_path)
        provider = CSVFallbackProvider(csv_path)
    else:
        provider = YFinancePSXProvider(period="3y")

    run_ts = datetime.now(timezone.utc).isoformat()
    symbol_reports: list[dict[str, Any]] = []
    verified_frames: list[pd.DataFrame] = []

    with get_connection(db_path) as conn:
        for entry in WATCHLIST:
            sym = entry["symbol"]
            try:
                raw_df, meta = provider.fetch_daily_ohlcv(sym)
            except Exception as exc:
                raw_df = pd.DataFrame(columns=["trade_date", "open", "high", "low", "close", "volume"])
                meta = {
                    "symbol": sym,
                    "source": provider.source_name,
                    "retrieved_at": run_ts,
                    "error": str(exc),
                }

            # Save raw provider response (excluded from git via .gitignore)
            raw_out = RAW_DIR / f"{sym}_raw.csv"
            raw_df.to_csv(raw_out, index=False)

            clean_df, q_report = validate_symbol_ohlcv(sym, raw_df, min_rows=MIN_USABLE_ROWS)
            q_report["source"] = meta.get("source", provider.source_name)
            q_report["retrieved_at"] = meta.get("retrieved_at", run_ts)
            symbol_reports.append(q_report)

            is_active = 1 if q_report["passed"] else 0

            conn.execute(
                """
                INSERT INTO symbols (
                    symbol, company_name, sector, is_active, usable_rows,
                    min_date, max_date, quality_status, quality_notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(symbol) DO UPDATE SET
                    company_name = excluded.company_name,
                    sector = excluded.sector,
                    is_active = excluded.is_active,
                    usable_rows = excluded.usable_rows,
                    min_date = excluded.min_date,
                    max_date = excluded.max_date,
                    quality_status = excluded.quality_status,
                    quality_notes = excluded.quality_notes
                """,
                (
                    sym,
                    entry["company_name"],
                    entry["sector"],
                    is_active,
                    q_report["usable_rows"],
                    q_report["min_date"],
                    q_report["max_date"],
                    q_report["status"],
                    q_report["notes"],
                ),
            )

            if q_report["passed"]:
                verified_frames.append(clean_df)
                conn.execute("DELETE FROM daily_ohlcv WHERE symbol = ?", (sym,))
                records = [
                    (
                        r.symbol,
                        r.trade_date,
                        float(r.open),
                        float(r.high),
                        float(r.low),
                        float(r.close),
                        int(r.volume),
                        q_report["source"],
                        q_report["retrieved_at"],
                    )
                    for r in clean_df.itertuples(index=False)
                ]
                conn.executemany(
                    """
                    INSERT INTO daily_ohlcv (
                        symbol, trade_date, open, high, low, close, volume, source, retrieved_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    records,
                )

        conn.commit()

    verified_count = sum(1 for r in symbol_reports if r["passed"])
    all_max_dates = [r["max_date"] for r in symbol_reports if r["passed"] and r["max_date"]]
    data_as_of = max(all_max_dates) if all_max_dates else None

    summary = {
        "generated_at": run_ts,
        "source": provider.source_name,
        "delay_note": "Delayed daily PSX end-of-day OHLCV; missing dates are non-trading days (no forward fill).",
        "data_as_of": data_as_of,
        "total_candidates": len(WATCHLIST),
        "verified_symbols_count": verified_count,
        "verified_symbols": [r["symbol"] for r in symbol_reports if r["passed"]],
        "rejected_symbols": [r["symbol"] for r in symbol_reports if not r["passed"]],
        "per_symbol": symbol_reports,
    }

    quality_report_path.parent.mkdir(parents=True, exist_ok=True)
    quality_report_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    # Export real verified data to fallback CSV & small contract fixture CSV
    if export_fixtures and verified_frames:
        combined = pd.concat(verified_frames, ignore_index=True)
        if source == "live":
            combined.to_csv(FALLBACK_CSV, index=False)
        # Compact 3-symbol fixture for fast frontend/provider contract tests
        top3 = summary["verified_symbols"][:3]
        fixture_df = combined.loc[combined["symbol"].isin(top3)].copy()
        fixture_df.to_csv(CONTRACT_FIXTURE_CSV, index=False)

    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Ingest delayed daily PSX OHLCV into SQLite.")
    parser.add_argument("--source", choices=["live", "csv"], default="live")
    parser.add_argument("--csv-path", default=str(FALLBACK_CSV))
    args = parser.parse_args()

    result = run_ingestion(source=args.source, csv_path=Path(args.csv_path))
    print(f"Source: {result['source']}")
    print(f"Data as of: {result['data_as_of']}")
    print(f"Verified: {result['verified_symbols_count']}/{result['total_candidates']} -> {result['verified_symbols']}")
    if result["rejected_symbols"]:
        print(f"Rejected: {result['rejected_symbols']}")
    print(f"Quality report saved to: {QUALITY_REPORT_PATH}")