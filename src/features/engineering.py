"""Strictly causal daily OHLCV feature engineering and next-session directional target."""

from __future__ import annotations

import numpy as np
import pandas as pd

FEATURE_COLUMNS: list[str] = [
    "ret_1d",
    "ret_3d",
    "ret_5d",
    "ret_10d",
    "ret_20d",
    "close_to_sma5",
    "close_to_sma10",
    "close_to_sma20",
    "close_to_sma50",
    "sma5_to_sma20",
    "sma10_to_sma50",
    "vol_5d",
    "vol_10d",
    "vol_20d",
    "atr_14_pct",
    "rsi_14",
    "macd_norm",
    "macd_signal_diff",
    "bb_pos_20",
    "intraday_ret",
    "hl_range_pct",
    "close_pos_in_range",
    "vol_ratio_20",
    "vol_zscore_20",
    "dollar_vol_log",
    "day_of_week",
    "month",
]


def _compute_rsi(close: pd.Series, window: int = 14) -> pd.Series:
    delta = close.diff()
    gain = delta.clip(lower=0.0)
    loss = (-delta).clip(lower=0.0)
    avg_gain = gain.ewm(alpha=1.0 / window, min_periods=window, adjust=False).mean()
    avg_loss = loss.ewm(alpha=1.0 / window, min_periods=window, adjust=False).mean()
    rs = avg_gain / avg_loss.replace(0.0, np.nan)
    rsi = 100.0 - (100.0 / (1.0 + rs))
    return rsi.fillna(50.0)


def build_features(ohlcv_df: pd.DataFrame) -> pd.DataFrame:
    """Compute strictly causal features using ONLY information available at <= t.

    Expects columns: trade_date, open, high, low, close, volume (sorted ascending).
    """
    df = ohlcv_df.sort_values("trade_date", ascending=True).reset_index(drop=True).copy()

    close = df["close"].astype(float)
    open_p = df["open"].astype(float)
    high = df["high"].astype(float)
    low = df["low"].astype(float)
    volume = df["volume"].astype(float)

    # Lagged returns
    df["ret_1d"] = close.pct_change(1)
    df["ret_3d"] = close.pct_change(3)
    df["ret_5d"] = close.pct_change(5)
    df["ret_10d"] = close.pct_change(10)
    df["ret_20d"] = close.pct_change(20)

    # Moving averages & trend ratios
    sma5 = close.rolling(5, min_periods=5).mean()
    sma10 = close.rolling(10, min_periods=10).mean()
    sma20 = close.rolling(20, min_periods=20).mean()
    sma50 = close.rolling(50, min_periods=50).mean()

    df["close_to_sma5"] = close / sma5 - 1.0
    df["close_to_sma10"] = close / sma10 - 1.0
    df["close_to_sma20"] = close / sma20 - 1.0
    df["close_to_sma50"] = close / sma50 - 1.0
    df["sma5_to_sma20"] = sma5 / sma20 - 1.0
    df["sma10_to_sma50"] = sma10 / sma50 - 1.0

    # Realized volatility & ATR%
    df["vol_5d"] = df["ret_1d"].rolling(5, min_periods=5).std()
    df["vol_10d"] = df["ret_1d"].rolling(10, min_periods=10).std()
    df["vol_20d"] = df["ret_1d"].rolling(20, min_periods=20).std()

    prev_close = close.shift(1)
    tr = pd.concat(
        [
            high - low,
            (high - prev_close).abs(),
            (low - prev_close).abs(),
        ],
        axis=1,
    ).max(axis=1)
    atr_14 = tr.rolling(14, min_periods=14).mean()
    df["atr_14_pct"] = atr_14 / close

    # Momentum & mean reversion
    df["rsi_14"] = _compute_rsi(close, window=14) / 100.0
    ema12 = close.ewm(span=12, adjust=False).mean()
    ema26 = close.ewm(span=26, adjust=False).mean()
    macd = ema12 - ema26
    macd_sig = macd.ewm(span=9, adjust=False).mean()
    df["macd_norm"] = macd / close
    df["macd_signal_diff"] = (macd - macd_sig) / close

    bb_std = close.rolling(20, min_periods=20).std().replace(0.0, np.nan)
    df["bb_pos_20"] = ((close - sma20) / (2.0 * bb_std)).clip(-3.0, 3.0)

    # Candle structure
    df["intraday_ret"] = (close - open_p) / open_p.replace(0.0, np.nan)
    df["hl_range_pct"] = (high - low) / close.replace(0.0, np.nan)
    hl_span = (high - low).replace(0.0, np.nan)
    df["close_pos_in_range"] = ((close - low) / hl_span).fillna(0.5)

    # Volume features
    vol_mean_20 = volume.rolling(20, min_periods=20).mean()
    vol_std_20 = volume.rolling(20, min_periods=20).std().replace(0.0, np.nan)
    df["vol_ratio_20"] = (volume / vol_mean_20.replace(0.0, np.nan)).clip(0.0, 10.0)
    df["vol_zscore_20"] = ((volume - vol_mean_20) / vol_std_20).clip(-5.0, 5.0).fillna(0.0)
    df["dollar_vol_log"] = np.log1p(close * volume)

    # Calendar features (derived purely from trade_date string)
    dt_idx = pd.to_datetime(df["trade_date"], format="%Y-%m-%d")
    df["day_of_week"] = dt_idx.dt.dayofweek.astype(float)
    df["month"] = dt_idx.dt.month.astype(float)

    return df


def build_labeled_dataset(ohlcv_df: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Return (labeled_df, latest_inference_df).

    - labeled_df: rows with complete causal features and valid next-session target
      (target_up = 1 if close[t+1] > close[t] else 0).
    - latest_inference_df: single most recent row (at data_as_of) for live next-session forecast.
    """
    feat_df = build_features(ohlcv_df)
    feat_df["next_trade_date"] = feat_df["trade_date"].shift(-1)
    feat_df["next_return"] = feat_df["close"].shift(-1) / feat_df["close"] - 1.0
    feat_df["target_up"] = np.where(
        feat_df["next_return"].notna(),
        (feat_df["next_return"] > 0.0).astype(float),
        np.nan,
    )

    valid_feat_mask = feat_df[FEATURE_COLUMNS].replace([np.inf, -np.inf], np.nan).notna().all(axis=1)
    clean_feat = feat_df.loc[valid_feat_mask].copy()

    labeled = clean_feat.loc[clean_feat["target_up"].notna()].copy()
    labeled["target_up"] = labeled["target_up"].astype(int)

    latest = clean_feat.tail(1).copy()
    return labeled.reset_index(drop=True), latest.reset_index(drop=True)


def verify_no_feature_leakage(ohlcv_df: pd.DataFrame, split_idx: int = -10) -> bool:
    """Assert that perturbing OHLCV rows after split_idx does not alter features <= split_idx."""
    full_feats = build_features(ohlcv_df)
    cutoff = len(ohlcv_df) + split_idx if split_idx < 0 else split_idx
    if cutoff <= 60 or cutoff >= len(ohlcv_df) - 1:
        raise ValueError("Dataset too short for leakage check.")

    perturbed = ohlcv_df.copy()
    perturbed.loc[cutoff + 1 :, ["open", "high", "low", "close"]] *= 1.75
    perturbed.loc[cutoff + 1 :, "volume"] *= 3

    pert_feats = build_features(perturbed)
    a = full_feats.loc[:cutoff, FEATURE_COLUMNS].fillna(0.0).to_numpy()
    b = pert_feats.loc[:cutoff, FEATURE_COLUMNS].fillna(0.0).to_numpy()
    return bool(np.allclose(a, b, atol=1e-12, rtol=1e-12))