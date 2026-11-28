"""Reliability service — hit rate and calibration metrics per symbol."""

from backend.app.repositories.fixture_repo import get_reliability, get_signal_data_as_of
from backend.app.schemas.reliability import ReliabilityResponse

MIN_SAMPLE_FOR_HIT_RATE = 30


async def get_reliability_for_symbol(symbol: str, horizon: str = "1d") -> ReliabilityResponse:
    """Return reliability metrics. hit_rate is None when sample is too small."""
    data_as_of = get_signal_data_as_of()
    reliability_list = get_reliability()
    item = next((r for r in reliability_list if r["symbol"] == symbol), None)

    if item is None:
        # Known symbol but no reliability data — return empty metrics
        return ReliabilityResponse(
            symbol=symbol,
            horizon=horizon,
            sample_size=0,
            hit_rate=None,
            brier_score=None,
            ece=None,
            baseline_accuracy=0.51,
        )

    sample_size = int(item.get("sample_size", 0))
    hit_rate = item.get("hit_rate")
    if sample_size < MIN_SAMPLE_FOR_HIT_RATE:
        hit_rate = None

    return ReliabilityResponse(
        symbol=symbol,
        horizon=horizon,
        sample_size=sample_size,
        hit_rate=hit_rate,
        brier_score=item.get("brier_score"),
        ece=item.get("ece"),
        baseline_accuracy=float(item.get("baseline_accuracy", 0.51)),
    )
