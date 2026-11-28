"""Strictly causal daily OHLCV + PSX market-relative feature engineering and multi-horizon targets."""

from __future__ import annotations

import numpy as np
import pandas as pd

BASE_FEATURE_COLUMNS: list[str] = [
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

MARKET_FEATURE_COLUMNS: list[str] = [
    "mkt_ret_1d",
    "mkt_ret_5d",
    "mkt_ret_20d",
    "rel_ret_1d",
    "rel_ret_5d",
    "rel_ret_20d",
    "beta_20d",
    "mkt_breadth_up",
]

FEATURE_COLUMNS: list[str] = BASE_FEATURE_COLUMNS + MARKET_FEATURE_COLUMNS


def _compute_rsi(close: pd.Series, window: int = 14) -> pd.Series:
    delta = close.diff()
    gain = delta.clip(lower=0.0)
    loss = (-delta).clip(lower=0.0)
    avg_gain = gain.ewm(alpha=1.0 / window, min_periods=window, adjust=False).mean()
    avg_loss = loss.ewm(alpha=1.0 / window, min_periods=window, adjust=False).mean()
    rs = avg_gain / avg_loss.replace(0.0, np.nan)
    rsi = 100.0 - (100.0 / (1.0 + rs))
    return rsi.fillna(50.0)


def build_market_context(universe_ohlcv: pd.DataFrame) -> pd.DataFrame:
    """Build strictly causal equal-weight PSX universe benchmark series per trade_date."""
    if universe_ohlcv.empty:
        return pd.DataFrame(columns=["trade_date", "mkt_ret_1d", "mkt_ret_5d", "mkt_ret_20d", "mkt_breadth_up"])

    df = universe_ohlcv.sort_values(["symbol", "trade_date"]).copy()
    df["sym_ret_1d"] = df.groupby("symbol")["close"].pct_change(1)
    df["sym_ret_5d"] = df.groupby("symbol")["close"].pct_change(5)
    df["sym_ret_20d"] = df.groupby("symbol")["close"].pct_change(20)
    df["sym_up"] = (df["sym_ret_1d"] > 0.0).astype(float)

    mkt = (
        df.groupby("trade_date", as_index=False)
        .agg(
            mkt_ret_1d=("sym_ret_1d", "mean"),
            mkt_ret_5d=("sym_ret_5d", "mean"),
            mkt_ret_20d=("sym_ret_20d", "mean"),
            mkt_breadth_up=("sym_up", "mean"),
        )
        .sort_values("trade_date")
        .reset_index(drop=True)
    )
    return mkt


def build_features(ohlcv_df: pd.DataFrame, market_df: pd.DataFrame | None = None) -> pd.DataFrame:
    """Compute strictly causal features using ONLY information available at <= t."""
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

    # Calendar features
    dt_idx = pd.to_datetime(df["trade_date"], format="%Y-%m-%d")
    df["day_of_week"] = dt_idx.dt.day_of_week.astype(float)
    df["month"] = dt_idx.dt.month.astype(float)

    # Causal PSX universe relative strength & rolling beta
    if market_df is not None and not market_df.empty:
        df = df.merge(
            market_df[["trade_date", "mkt_ret_1d", "mkt_ret_5d", "mkt_ret_20d", "mkt_breadth_up"]],
            on="trade_date",
            how="left",
        )
    else:
        df["mkt_ret_1d"] = df["ret_1d"]
        df["mkt_ret_5d"] = df["ret_5d"]
        df["mkt_ret_20d"] = df["ret_20d"]
        df["mkt_breadth_up"] = (df["ret_1d"] > 0.0).astype(float)

    df["mkt_ret_1d"] = df["mkt_ret_1d"].fillna(df["ret_1d"])
    df["mkt_ret_5d"] = df["mkt_ret_5d"].fillna(df["ret_5d"])
    df["mkt_ret_20d"] = df["mkt_ret_20d"].fillna(df["ret_20d"])
    df["mkt_breadth_up"] = df["mkt_breadth_up"].fillna(0.5)

    df["rel_ret_1d"] = df["ret_1d"] - df["mkt_ret_1d"]
    df["rel_ret_5d"] = df["ret_5d"] - df["mkt_ret_5d"]
    df["rel_ret_20d"] = df["ret_20d"] - df["mkt_ret_20d"]

    cov_20 = df["ret_1d"].rolling(20, min_periods=20).cov(df["mkt_ret_1d"])
    var_20 = df["mkt_ret_1d"].rolling(20, min_periods=20).var().replace(0.0, np.nan)
    df["beta_20d"] = (cov_20 / var_20).clip(-3.0, 4.0).fillna(1.0)

    return df


def build_labeled_dataset(
    ohlcv_df: pd.DataFrame,
    horizon: int = 1,
    market_df: pd.DataFrame | None = None,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Return (labeled_df, latest_inference_df) for forward horizon h >= 1."""
    if horizon < 1:
        raise ValueError("horizon must be >= 1")

    feat_df = build_features(ohlcv_df, market_df=market_df)
    feat_df["next_trade_date"] = feat_df["trade_date"].shift(-horizon)
    feat_df["next_return"] = feat_df["close"].shift(-horizon) / feat_df["close"] - 1.0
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


def verify_no_feature_leakage(
    ohlcv_df: pd.DataFrame,
    split_idx: int = -10,
    market_df: pd.DataFrame | None = None,
) -> bool:
    """Assert that perturbing OHLCV and market rows after split_idx does not alter features <= split_idx."""
    full_feats = build_features(ohlcv_df, market_df=market_df)
    cutoff = len(ohlcv_df) + split_idx if split_idx < 0 else split_idx
    if cutoff <= 60 or cutoff >= len(ohlcv_df) - 1:
        raise ValueError("Dataset too short for leakage check.")

    cutoff_date = str(ohlcv_df.iloc[cutoff]["trade_date"])

    perturbed = ohlcv_df.copy()
    perturbed.loc[cutoff + 1 :, ["open", "high", "low", "close"]] *= 1.75
    perturbed.loc[cutoff + 1 :, "volume"] *= 3

    pert_mkt = None
    if market_df is not None and not market_df.empty:
        pert_mkt = market_df.copy()
        after_mask = pert_mkt["trade_date"] > cutoff_date
        pert_mkt.loc[after_mask, ["mkt_ret_1d", "mkt_ret_5d", "mkt_ret_20d"]] *= -2.5
        pert_mkt.loc[after_mask, "mkt_breadth_up"] = 0.05

    pert_feats = build_features(perturbed, market_df=pert_mkt)
    a = full_feats.loc[:cutoff, FEATURE_COLUMNS].fillna(0.0).to_numpy()
    b = pert_feats.loc[:cutoff, FEATURE_COLUMNS].fillna(0.0).to_numpy()
    return bool(np.allclose(a, b, atol=1e-12, rtol=1e-12))