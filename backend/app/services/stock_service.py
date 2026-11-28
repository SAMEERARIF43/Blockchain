"""Stock service — reads stock metadata from the repository."""

from typing import List

from backend.app.repositories.fixture_repo import get_stocks, get_data_as_of
from backend.app.schemas.stock import Stock, StocksResponse


async def list_stocks() -> StocksResponse:
    """Return all known stocks with metadata."""
    raw_stocks = get_stocks()
    stocks = [
        Stock(
            symbol=s["symbol"],
            name=s["name"],
            sector=s["sector"],
            data_as_of=s["data_as_of"],
        )
        for s in raw_stocks
    ]
    return StocksResponse(stocks=stocks, data_as_of=get_data_as_of())
