"""Service-layer unit tests using fixtures directly."""

import pytest

from app.services.stock_service import list_stocks
from app.services.price_service import get_price_history
from app.services.signal_service import query_signals
from app.services.reliability_service import get_reliability_for_symbol


@pytest.mark.asyncio
async def test_list_stocks_returns_15():
    result = await list_stocks()
    assert len(result.stocks) == 15


@pytest.mark.asyncio
async def test_price_history_range_filters():
    result_1m = await get_price_history("OGDC", "Oil and Gas Development Corporation", "1M", True, False)
    result_1y = await get_price_history("OGDC", "Oil and Gas Development Corporation", "1Y", True, False)
    assert len(result_1m.candles) < len(result_1y.candles)
    assert result_1m.data_as_of == "2026-01-28"


@pytest.mark.asyncio
async def test_price_history_ascending_dates():
    result = await get_price_history("OGDC", "OGDC", "1Y", True, False)
    dates = [c.date for c in result.candles]
    assert dates == sorted(dates)


@pytest.mark.asyncio
async def test_signals_only_requested_symbols():
    result = await query_signals(["OGDC", "HBL"], "1d")
    returned = [s.symbol for s in result.signals]
    assert returned == ["OGDC", "HBL"]
    assert result.as_of == "2026-01-28"


@pytest.mark.asyncio
async def test_reliability_low_sample_null():
    result = await get_reliability_for_symbol("BOP", "1d")
    assert result.sample_size == 8
    assert result.hit_rate is None


@pytest.mark.asyncio
async def test_reliability_ogdc_has_hit_rate():
    result = await get_reliability_for_symbol("OGDC", "1d")
    assert result.hit_rate is not None
