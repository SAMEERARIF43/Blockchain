"""Signal service — returns signals only for requested symbols."""

from typing import List

from backend.app.repositories.fixture_repo import (
    get_current_signals,
    get_historical_signals,
    get_model_version,
    get_signal_data_as_of,
)
from backend.app.schemas.signal import (
    SignalItem,
    SignalsQueryResponse,
    HistoricalSignal,
    SignalHistoryResponse,
)

# Threshold below which hit_rate is considered unreliable
MIN_SAMPLE_FOR_HIT_RATE = 30

DISCLAIMER = "AI estimate for education, not financial advice."


def _direction_label(probability_up: float) -> str:
    if probability_up >= 0.55:
        return "likely UP"
    if probability_up <= 0.45:
        return "likely DOWN"
    return "no clear direction"


async def query_signals(symbols: List[str], horizon: str = "1d") -> SignalsQueryResponse:
    """Return current signals for exactly the requested symbols."""
    data_as_of = get_signal_data_as_of()
    model_version = get_model_version()
    current = get_current_signals()
    current_by_symbol = {s["symbol"]: s for s in current}

    result_signals: List[SignalItem] = []
    for sym in symbols:
        s = current_by_symbol.get(sym)
        if s is None:
            # Known symbol but no current signal yet — still return a placeholder
            result_signals.append(
                SignalItem(
                    symbol=sym,
                    signal_date=data_as_of,
                    direction="no clear direction",
                    display_direction="no clear direction",
                    probability_up=0.5,
                    probability_down=0.5,
                    status="new",
                    model_version=model_version,
                    data_as_of=data_as_of,
                )
            )
            continue
        prob_up = float(s["probability_up"])
        result_signals.append(
            SignalItem(
                symbol=s["symbol"],
                signal_date=s["signal_date"],
                direction=s["direction"],
                display_direction=_direction_label(prob_up),
                probability_up=prob_up,
                probability_down=round(1.0 - prob_up, 4),
                status=s.get("status", "new"),
                model_version=model_version,
                data_as_of=data_as_of,
            )
        )

    return SignalsQueryResponse(
        as_of=data_as_of,
        model_version=model_version,
        horizon=horizon,
        signals=result_signals,
        disclaimer=DISCLAIMER,
    )


async def get_signal_history(symbol: str, horizon: str = "1d") -> SignalHistoryResponse:
    """Return historical (walk-forward) signals for a symbol."""
    historical = get_historical_signals()
    sym_signals = [
        HistoricalSignal(
            signal_date=s["signal_date"],
            direction=s["direction"],
            probability_up=float(s["probability_up"]),
            outcome=s["outcome"],
            fold_id=s["fold_id"],
            train_cutoff=s["train_cutoff"],
        )
        for s in historical
        if s["symbol"] == symbol
    ]
    # Ascending by date
    sym_signals.sort(key=lambda x: x.signal_date)
    return SignalHistoryResponse(
        symbol=symbol,
        horizon=horizon,
        signals=sym_signals,
    )
