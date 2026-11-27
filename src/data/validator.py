"""Strict OHLCV validation, holiday-bar filtering, and residual split adjustment."""

from __future__ import annotations

import re
from datetime import date
from typing import Any

import numpy as np
import pandas as pd

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
MIN_USABLE_ROWS = 250

_BASE_SPLIT_FACTORS = (1.25, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0, 6.0, 8.0, 9.0, 10.0, 20.0)
_CANDIDATE_FACTORS = _BASE_SPLIT_FACTORS + tuple(1.0 / f for f in _BASE_SPLIT_FACTORS)


def parse_calendar_date(raw_val: Any) -> str:
    """Parse strict YYYY-MM-DD calendar date without timezone/UTC conversion."""
    if isinstance(raw_val, date) and not isinstance(raw_val, pd.Timestamp):
        return raw_val.isoformat()
    if isinstance(raw_val, pd.Timestamp):
        return raw_val.strftime("%Y-%m-%d")

    text = str(raw_val).strip()
    prefix = text[:10]
    if not DATE_RE.match(prefix):
        raise ValueError(f"Invalid calendar trade_date: {raw_val!r}")
    date.fromisoformat(prefix)
    return prefix


def _snap_split_factor(raw_ratio: float, tol: float = 0.03) -> float:
    """Snap an overnight price ratio to an exact split/bonus factor if within tolerance."""
    best = min(_CANDIDATE_FACTORS, key=lambda f: abs(raw_ratio - f) / f)
    if abs(raw_ratio - best) / best <= tol:
        return best
    return raw_ratio


def _repair_split_discontinuities(
    df: pd.DataFrame,
    gap_threshold: float = 0.25,
) -> tuple[pd.DataFrame, int]:
    """Back-adjust residual unadjusted splits or mixed-scale feed glitches."""
    if len(df) < 2:
        return df, 0

    out = df.copy()
    opens = out["open"].to_numpy(dtype=float, copy=True)
    highs = out["high"].to_numpy(dtype=float, copy=True)
    lows = out["low"].to_numpy(dtype=float, copy=True)
    closes = out["close"].to_numpy(dtype=float, copy=True)
    volumes = out["volume"].to_numpy(dtype=float, copy=True)

    adjustments = 0
    for i in range(len(out) - 1, 0, -1):
        prev_close = closes[i - 1]
        if prev_close <= 0 or opens[i] <= 0 or closes[i] <= 0:
            continue

        open_chg = (opens[i] / prev_close) - 1.0
        close_chg = (closes[i] / prev_close) - 1.0

        same_sign = (open_chg > gap_threshold and close_chg > gap_threshold) or (
            open_chg < -gap_threshold and close_chg < -gap_threshold
        )
        if not same_sign:
            continue

        factor = _snap_split_factor(prev_close / opens[i])
        opens[:i] /= factor
        highs[:i] /= factor
        lows[:i] /= factor
        closes[:i] /= factor
        volumes[:i] *= factor
        adjustments += 1

    if adjustments > 0:
        out["open"] = opens
        out["high"] = highs
        out["low"] = lows
        out["close"] = closes
        out["volume"] = volumes

    return out, adjustments

def validate_symbol_ohlcv(
    symbol: str,
    raw_df: pd.DataFrame,
    min_rows: int = MIN_USABLE_ROWS,
) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Validate OHLCV rows, drop zero-volume holiday bars, and repair split gaps."""
    sym = symbol.upper()
    report: dict[str, Any] = {
        "symbol": sym,
        "raw_rows": int(len(raw_df)),
        "rejected_bad_date": 0,
        "rejected_duplicate_date": 0,
        "rejected_null_or_nonpositive": 0,
        "rejected_ohlc_bounds": 0,
        "rejected_negative_volume": 0,
        "rejected_zero_volume": 0,
        "adjusted_split_discontinuities": 0,
        "usable_rows": 0,
        "min_date": None,
        "max_date": None,
        "passed": False,
        "status": "failed",
        "notes": "",
    }

    if raw_df is None or raw_df.empty:
        report["notes"] = "No rows returned by provider"
        return pd.DataFrame(columns=["symbol", "trade_date", "open", "high", "low", "close", "volume"]), report

    df = raw_df.copy()

    parsed_dates: list[str | None] = []
    for val in df["trade_date"]:
        try:
            parsed_dates.append(parse_calendar_date(val))
        except Exception:
            parsed_dates.append(None)

    df["trade_date"] = parsed_dates
    bad_date_mask = df["trade_date"].isna()
    report["rejected_bad_date"] = int(bad_date_mask.sum())
    df = df.loc[~bad_date_mask].copy()

    dup_mask = df.duplicated(subset=["trade_date"], keep="first")
    report["rejected_duplicate_date"] = int(dup_mask.sum())
    df = df.loc[~dup_mask].copy()

    for col in ("open", "high", "low", "close", "volume"):
        df[col] = pd.to_numeric(df[col], errors="coerce")

    null_or_nonpos = (
        df[["open", "high", "low", "close", "volume"]].isna().any(axis=1)
        | (df["open"] <= 0)
        | (df["high"] <= 0)
        | (df["low"] <= 0)
        | (df["close"] <= 0)
    )
    report["rejected_null_or_nonpositive"] = int(null_or_nonpos.sum())
    df = df.loc[~null_or_nonpos].copy()

    eps = 1e-6
    bounds_ok = (
        (df["low"] <= df["open"] + eps)
        & (df["open"] <= df["high"] + eps)
        & (df["low"] <= df["close"] + eps)
        & (df["close"] <= df["high"] + eps)
        & (df["low"] <= df["high"] + eps)
    )
    report["rejected_ohlc_bounds"] = int((~bounds_ok).sum())
    df = df.loc[bounds_ok].copy()

    neg_vol = df["volume"] < 0
    report["rejected_negative_volume"] = int(neg_vol.sum())
    df = df.loc[~neg_vol].copy()

    zero_vol = df["volume"] == 0
    report["rejected_zero_volume"] = int(zero_vol.sum())
    df = df.loc[~zero_vol].copy()

    df = df.sort_values("trade_date", ascending=True).reset_index(drop=True)

    df, split_fixes = _repair_split_discontinuities(df)
    report["adjusted_split_discontinuities"] = int(split_fixes)

    df["symbol"] = sym
    df["volume"] = df["volume"].round().astype(np.int64)
    for col in ("open", "high", "low", "close"):
        df[col] = df[col].astype(float).round(4)
    df["low"] = np.minimum(df["low"], np.minimum(df["open"], df["close"]))
    df["high"] = np.maximum(df["high"], np.maximum(df["open"], df["close"]))

    usable = int(len(df))
    report["usable_rows"] = usable
    if usable > 0:
        report["min_date"] = str(df["trade_date"].iloc[0])
        report["max_date"] = str(df["trade_date"].iloc[-1])

    if usable >= min_rows:
        report["passed"] = True
        report["status"] = "verified"
        note = f"Verified ({usable} usable trading rows)"
        if split_fixes:
            note += f"; back-adjusted {split_fixes} split/scale discontinuity(ies)"
        report["notes"] = note
    else:
        report["passed"] = False
        report["status"] = "rejected_insufficient_rows"
        report["notes"] = f"Only {usable} usable rows; required >= {min_rows}"

    clean = df[["symbol", "trade_date", "open", "high", "low", "close", "volume"]]
    return clean, report