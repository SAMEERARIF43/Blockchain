from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


DirectionType = Literal["likely_up", "likely_down", "no_clear_direction"]


class SignalQueryRequest(BaseModel):
    symbols: list[str] = Field(..., min_length=1, max_length=20)

    @field_validator("symbols")
    @classmethod
    def normalize_and_dedupe(cls, v: list[str]) -> list[str]:
        cleaned: list[str] = []
        seen: set[str] = set()
        for raw in v:
            sym = raw.strip().upper()
            if sym and sym not in seen:
                seen.add(sym)
                cleaned.append(sym)
        if not (1 <= len(cleaned) <= 20):
            raise ValueError("Provide between 1 and 20 non-empty unique symbols.")
        return cleaned


class CalibrationInfo(BaseModel):
    method: str
    version: str
    cal_start: str
    cal_end: str
    sample_size: int


class SymbolSignalResponse(BaseModel):
    symbol: str
    direction: DirectionType
    probability_up: float
    model_version: str
    signal_date: str
    as_of: str
    past_hit_rate: Optional[float]
    past_signal_count: int
    history_note: Optional[str] = None
    calibration: CalibrationInfo


class SignalBatchResponse(BaseModel):
    disclaimer: str = (
        "Educational AI estimate based on delayed daily PSX data. "
        "Signals indicate directional likelihood only and never promise profit."
    )
    model_version: str
    as_of: str
    signals: list[SymbolSignalResponse]


class HistoricalSignalItem(BaseModel):
    symbol: str
    signal_date: str
    target_date: Optional[str]
    horizon: int
    direction: DirectionType
    probability_up: float
    model_version: str
    fold_id: str
    status: Literal["green", "red", "pending", "neutral"]
    is_resolved: bool


class MetricsResponse(BaseModel):
    model_version: str
    data_as_of: str
    horizon: int
    thresholds: dict[str, float]
    metrics: dict
    calibration: CalibrationInfo