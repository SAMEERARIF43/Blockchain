"""Pydantic schemas for signals."""

from pydantic import BaseModel


class SignalItem(BaseModel):
    symbol: str
    signal_date: str
    direction: str  # "UP" or "DOWN"
    display_direction: str  # "likely UP" / "likely DOWN" / "no clear direction"
    probability_up: float
    probability_down: float
    status: str  # "new" | "resolved"
    model_version: str
    data_as_of: str


class SignalsQueryRequest(BaseModel):
    symbols: list[str]
    horizon: str = "1d"


class SignalsQueryResponse(BaseModel):
    as_of: str
    model_version: str
    horizon: str
    signals: list[SignalItem]
    disclaimer: str


class HistoricalSignal(BaseModel):
    signal_date: str
    direction: str
    probability_up: float
    outcome: str  # "correct" | "incorrect" | "pending"
    fold_id: str
    train_cutoff: str


class SignalHistoryResponse(BaseModel):
    symbol: str
    horizon: str
    signals: list[HistoricalSignal]
