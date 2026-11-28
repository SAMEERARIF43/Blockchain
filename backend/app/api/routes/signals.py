"""Signal routes — POST /api/v1/signals/query, GET /api/v1/signals/{symbol}/history, GET /api/v1/signals/{symbol}/reliability"""

from fastapi import APIRouter, Path, Query, HTTPException, Body
from backend.app.services.signal_service import query_signals, get_signal_history
from backend.app.services.reliability_service import get_reliability_for_symbol
from backend.app.schemas.signal import SignalsQueryRequest
from backend.app.repositories.fixture_repo import get_stocks

router = APIRouter()

_STOCK_SYMBOLS = {s["symbol"] for s in get_stocks()}
MAX_SYMBOLS = 20


def _validate_symbols(symbols: list[str]) -> list[str]:
    """Uppercase, deduplicate, validate count and known symbols."""
    cleaned = [s.upper() for s in symbols]
    # Deduplicate while preserving order
    seen = set()
    deduped = []
    for s in cleaned:
        if s not in seen:
            seen.add(s)
            deduped.append(s)
    if len(deduped) < 1 or len(deduped) > MAX_SYMBOLS:
        raise HTTPException(
            status_code=400,
            detail={
                "error": {
                    "code": "invalid_symbol_count",
                    "message": f"Provide between 1 and {MAX_SYMBOLS} symbols",
                }
            },
        )
    unknown = [s for s in deduped if s not in _STOCK_SYMBOLS]
    if unknown:
        raise HTTPException(
            status_code=400,
            detail={
                "error": {
                    "code": "unknown_symbols",
                    "message": f"Unknown symbols: {', '.join(unknown)}",
                }
            },
        )
    return deduped


@router.post("/signals/query")
async def post_signals_query(body: SignalsQueryRequest = Body(...)):
    symbols = _validate_symbols(body.symbols)
    return await query_signals(symbols=symbols, horizon=body.horizon)


@router.get("/signals/{symbol}/history")
async def get_signal_history_endpoint(
    symbol: str = Path(..., description="Stock ticker symbol"),
    horizon: str = Query("1d", description="Prediction horizon"),
):
    sym = symbol.upper()
    if sym not in _STOCK_SYMBOLS:
        raise HTTPException(
            status_code=404,
            detail={"error": {"code": "unknown_symbol", "message": f"Unknown symbol: {symbol}"}},
        )
    return await get_signal_history(symbol=sym, horizon=horizon)


@router.get("/signals/{symbol}/reliability")
async def get_reliability_endpoint(
    symbol: str = Path(..., description="Stock ticker symbol"),
    horizon: str = Query("1d", description="Prediction horizon"),
):
    sym = symbol.upper()
    if sym not in _STOCK_SYMBOLS:
        raise HTTPException(
            status_code=404,
            detail={"error": {"code": "unknown_symbol", "message": f"Unknown symbol: {symbol}"}},
        )
    return await get_reliability_for_symbol(symbol=sym, horizon=horizon)
