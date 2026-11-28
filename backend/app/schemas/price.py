"""Pydantic schemas for price history."""

from pydantic import BaseModel


class Candle(BaseModel):
    date: str
    open: float
    high: float
    low: float
    close: float
    volume: int
    sma20: float | None = None
    sma50: float | None = None


class PriceResponse(BaseModel):
    symbol: str
    name: str | None = None
    range: str
    data_as_of: str
    candles: list[Candle]
    indicators: dict | None = None
