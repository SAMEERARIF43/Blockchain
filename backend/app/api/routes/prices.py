"""Price routes — GET /api/v1/stocks/{symbol}/prices"""

from fastapi import APIRouter, Path, Query, HTTPException
from backend.app.services.price_service import get_price_history
from backend.app.repositories.fixture_repo import get_stocks

router = APIRouter()

# Build symbol -> name lookup from fixtures
_STOCKS = {s["symbol"]: s["name"] for s in get_stocks()}
_VALID_RANGES = {"1M", "3M", "6M", "1Y"}


@router.get("/stocks/{symbol}/prices")
async def get_prices(
    symbol: str = Path(..., description="Stock ticker symbol"),
    range: str = Query("3M", description="Time range: 1M, 3M, 6M, 1Y"),
    include_ma: bool = Query(True, description="Include moving average"),
    include_signals: bool = Query(False, description="Include signal markers"),
):
    sym = symbol.upper()
    if sym not in _STOCKS:
        raise HTTPException(
            status_code=404,
            detail={"error": {"code": "unknown_symbol", "message": f"Unknown symbol: {symbol}"}},
        )
    if range not in _VALID_RANGES:
        raise HTTPException(
            status_code=400,
            detail={"error": {"code": "invalid_range", "message": f"Range must be one of {sorted(_VALID_RANGES)}"}},
        )
    return await get_price_history(
        symbol=sym,
        name=_STOCKS[sym],
        range_value=range,
        include_ma=include_ma,
        include_signals=include_signals,
    )
