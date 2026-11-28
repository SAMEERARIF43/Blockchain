"""Price service — filters candles by symbol and time range."""

from datetime import date, timedelta
from typing import List, Optional

from backend.app.repositories.fixture_repo import get_prices, get_data_as_of
from backend.app.schemas.price import Candle, PriceResponse

# Calendar-day lookback per range button
RANGE_DAYS = {
    "1M": 30,
    "3M": 90,
    "6M": 180,
    "1Y": 365,
}


def _filter_by_range(candles: List[dict], range_value: str, data_as_of: str) -> List[dict]:
    if range_value not in RANGE_DAYS:
        return candles
    cutoff = date.fromisoformat(data_as_of) - timedelta(days=RANGE_DAYS[range_value])
    return [c for c in candles if date.fromisoformat(c["date"]) >= cutoff]


async def get_price_history(
    symbol: str,
    name: Optional[str],
    range_value: str = "3M",
    include_ma: bool = True,
    include_signals: bool = False,
) -> PriceResponse:
    """Return candles for a symbol within the requested range."""
    raw_candles = get_prices(symbol)
    data_as_of = get_data_as_of()
    filtered = _filter_by_range(raw_candles, range_value, data_as_of)

    candles = [
        Candle(
            date=c["date"],
            open=c["open"],
            high=c["high"],
            low=c["low"],
            close=c["close"],
            volume=c["volume"],
            sma20=c.get("sma20") if include_ma else None,
            sma50=c.get("sma50") if include_ma else None,
        )
        for c in filtered
    ]

    indicators = None
    if include_ma:
        indicators = {
            "sma20": [
                {"date": c["date"], "value": c.get("sma20")}
                for c in filtered
                if c.get("sma20") is not None
            ],
            "sma50": [
                {"date": c["date"], "value": c.get("sma50")}
                for c in filtered
                if c.get("sma50") is not None
            ],
        }

    return PriceResponse(
        symbol=symbol,
        name=name,
        range=range_value,
        data_as_of=data_as_of,
        candles=candles,
        indicators=indicators,
    )
