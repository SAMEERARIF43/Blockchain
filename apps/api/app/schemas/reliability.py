"""Pydantic schemas for reliability / calibration metrics."""

from pydantic import BaseModel


class ReliabilityItem(BaseModel):
    symbol: str
    sample_size: int
    hit_rate: float | None = None
    brier_score: float | None = None
    ece: float | None = None
    baseline_accuracy: float


class ReliabilityResponse(BaseModel):
    symbol: str
    horizon: str
    sample_size: int
    hit_rate: float | None = None
    brier_score: float | None = None
    ece: float | None = None
    baseline_accuracy: float
