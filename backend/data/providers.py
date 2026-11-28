"""Provider adapter interface for live delayed daily PSX data and CSV fallback."""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import pandas as pd

try:
    import yfinance as yf
except ImportError:  # optional dependency — only needed for live ingest
    yf = None


class MarketDataProvider(ABC):
    """Unified interface for all market data providers (real and CSV fallback)."""

    source_name: str = "base"

    @abstractmethod
    def fetch_daily_ohlcv(
        self,
        symbol: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
    ) -> tuple[pd.DataFrame, dict]:
        """Return (raw_dataframe, metadata) with columns:
        trade_date, open, high, low, close, volume.
        """
        raise NotImplementedError


class YFinancePSXProvider(MarketDataProvider):
    """Delayed daily PSX OHLCV via Yahoo Finance (.KA suffix), split/dividend adjusted."""

    source_name = "yfinance_psx_delayed_daily"

    def __init__(self, period: str = "3y") -> None:
        self.period = period

    def fetch_daily_ohlcv(
        self,
        symbol: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
    ) -> tuple[pd.DataFrame, dict]:
        if yf is None:
            raise RuntimeError(
                "yfinance is not installed. Run `pip install yfinance` for live ingest, "
                "or use --source csv for the offline fallback."
            )
        ticker_str = f"{symbol.upper()}.KA"
        retrieved_at = datetime.now(timezone.utc).isoformat()
        ticker = yf.Ticker(ticker_str)

        if start_date:
            hist = ticker.history(
                start=start_date,
                end=end_date,
                interval="1d",
                auto_adjust=True,
                repair=True,
            )
        else:
            hist = ticker.history(
                period=self.period,
                interval="1d",
                auto_adjust=True,
                repair=True,
            )

        if hist is None or hist.empty:
            empty_df = pd.DataFrame(columns=["trade_date", "open", "high", "low", "close", "volume"])
            return empty_df, {
                "symbol": symbol.upper(),
                "provider_ticker": ticker_str,
                "source": self.source_name,
                "retrieved_at": retrieved_at,
                "delay_note": "Delayed daily split/dividend-adjusted data (Yahoo Finance .KA)",
                "raw_row_count": 0,
            }

        # Preserve exchange calendar date directly (avoid UTC conversion shift)
        df = hist.copy()
        trade_dates = [ts.strftime("%Y-%m-%d") for ts in df.index]

        out = pd.DataFrame(
            {
                "trade_date": trade_dates,
                "open": pd.to_numeric(df["Open"].values, errors="coerce"),
                "high": pd.to_numeric(df["High"].values, errors="coerce"),
                "low": pd.to_numeric(df["Low"].values, errors="coerce"),
                "close": pd.to_numeric(df["Close"].values, errors="coerce"),
                "volume": pd.to_numeric(df["Volume"].values, errors="coerce"),
            }
        )

        meta = {
            "symbol": symbol.upper(),
            "provider_ticker": ticker_str,
            "source": self.source_name,
            "retrieved_at": retrieved_at,
            "delay_note": "Delayed daily split/dividend-adjusted data (Yahoo Finance .KA)",
            "raw_row_count": len(out),
        }
        return out, meta


class CSVFallbackProvider(MarketDataProvider):
    """Offline CSV fallback provider matching the exact live provider signature."""

    source_name = "csv_fallback_delayed_daily"

    def __init__(self, csv_path: Path | str = Path("data/fixtures/psx_fallback.csv")) -> None:
        self.csv_path = Path(csv_path)
        if not self.csv_path.exists():
            raise FileNotFoundError(f"Fallback CSV not found: {self.csv_path}")
        self._df = pd.read_csv(self.csv_path, dtype={"symbol": str, "trade_date": str})
        self._df["symbol"] = self._df["symbol"].str.strip().str.upper()

    def fetch_daily_ohlcv(
        self,
        symbol: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
    ) -> tuple[pd.DataFrame, dict]:
        sym = symbol.upper()
        retrieved_at = datetime.now(timezone.utc).isoformat()
        sub = self._df.loc[self._df["symbol"] == sym].copy()

        if start_date and not sub.empty:
            sub = sub.loc[sub["trade_date"] >= start_date]
        if end_date and not sub.empty:
            sub = sub.loc[sub["trade_date"] <= end_date]

        cols = ["trade_date", "open", "high", "low", "close", "volume"]
        if sub.empty:
            out = pd.DataFrame(columns=cols)
        else:
            out = sub[cols].reset_index(drop=True)

        meta = {
            "symbol": sym,
            "provider_ticker": str(self.csv_path),
            "source": self.source_name,
            "retrieved_at": retrieved_at,
            "delay_note": "Offline delayed daily CSV snapshot",
            "raw_row_count": len(out),
        }
        return out, meta