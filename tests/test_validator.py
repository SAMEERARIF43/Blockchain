import sqlite3
from pathlib import Path

import pandas as pd
import pytest

from backend.data.validator import parse_calendar_date, validate_symbol_ohlcv


def test_parse_calendar_date_preserves_exchange_day():
    ts = pd.Timestamp("2025-05-19 00:00:00+05:00")
    assert parse_calendar_date(ts) == "2025-05-19"
    assert parse_calendar_date("2025-05-19") == "2025-05-19"
    with pytest.raises(ValueError):
        parse_calendar_date("19-05-2025")


def test_validator_rejects_bad_rows_and_zero_volume():
    raw = pd.DataFrame(
        [
            {"trade_date": "2025-01-01", "open": 100, "high": 105, "low": 95, "close": 102, "volume": 1000},
            {"trade_date": "2025-01-01", "open": 100, "high": 105, "low": 95, "close": 102, "volume": 1000},
            {"trade_date": "2025-01-02", "open": 110, "high": 105, "low": 95, "close": 102, "volume": 1000},
            {"trade_date": "2025-01-03", "open": 102, "high": 102, "low": 102, "close": 102, "volume": 0},
            {"trade_date": "bad-date", "open": 102, "high": 105, "low": 100, "close": 104, "volume": 900},
            {"trade_date": "2025-01-04", "open": 102, "high": 106, "low": 100, "close": 104, "volume": 1200},
        ]
    )
    clean, rep = validate_symbol_ohlcv("OGDC", raw, min_rows=2)
    assert rep["passed"] is True
    assert rep["usable_rows"] == 2
    assert rep["rejected_duplicate_date"] == 1
    assert rep["rejected_ohlc_bounds"] == 1
    assert rep["rejected_zero_volume"] == 1
    assert rep["rejected_bad_date"] == 1
    assert list(clean["trade_date"]) == ["2025-01-01", "2025-01-04"]


def test_validator_repairs_two_step_split_discontinuity():
    raw = pd.DataFrame(
        [
            {"trade_date": "2025-05-15", "open": 500.0, "high": 505.0, "low": 495.0, "close": 500.0, "volume": 1000},
            {"trade_date": "2025-05-16", "open": 500.0, "high": 510.0, "low": 498.0, "close": 505.0, "volume": 1000},
            {"trade_date": "2025-05-19", "open": 252.5, "high": 255.0, "low": 250.0, "close": 252.5, "volume": 2000},
            {"trade_date": "2025-05-27", "open": 101.0, "high": 103.0, "low": 100.0, "close": 102.0, "volume": 5000},
            {"trade_date": "2025-05-28", "open": 102.0, "high": 106.0, "low": 101.0, "close": 105.06, "volume": 4800},
        ]
    )
    clean, rep = validate_symbol_ohlcv("SYS", raw, min_rows=5)
    assert rep["adjusted_split_discontinuities"] == 2
    assert clean.loc[0, "close"] == pytest.approx(100.0, rel=1e-4)
    assert clean.loc[0, "volume"] == 5000
    assert clean.loc[4, "close"] == pytest.approx(105.06, rel=1e-4)


def test_live_sqlite_db_has_no_split_anomalies_or_zero_volume():
    db_path = Path("data/psx_signal_lab.db")
    if not db_path.exists():
        pytest.skip("Local SQLite DB not generated yet")

    with sqlite3.connect(db_path) as conn:
        zero_vol = conn.execute("SELECT COUNT(*) FROM daily_ohlcv WHERE volume <= 0").fetchone()[0]
        anomalies = conn.execute("""
            WITH lagged AS (
                SELECT symbol, close,
                       LAG(close) OVER (PARTITION BY symbol ORDER BY trade_date) AS prev_close
                FROM daily_ohlcv
            )
            SELECT COUNT(*) FROM lagged
            WHERE prev_close > 0 AND ABS((close - prev_close) / prev_close) > 0.12
        """).fetchone()[0]
        counts = conn.execute(
            "SELECT symbol, COUNT(*) FROM daily_ohlcv GROUP BY symbol"
        ).fetchall()

    assert zero_vol == 0
    assert anomalies == 0
    assert len(counts) == 15
    assert all(n >= 250 for _, n in counts)