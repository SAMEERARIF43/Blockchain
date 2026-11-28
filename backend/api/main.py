import json
from typing import Optional
from pydantic import ValidationError
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from backend.api.schemas import (
    CalibrationInfo,
    HistoricalSignalItem,
    MetricsResponse,
    SignalBatchResponse,
    SignalQueryRequest,
    SymbolSignalResponse,
)
from backend.db.database import get_connection

MIN_HISTORY_FOR_HIT_RATE = 30

app = FastAPI(
    title="PSX Signal Lab API",
    version="1.0.0",
    description="Delayed daily directional signal estimates for PSX equities (educational only).",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _get_active_model(conn):
    row = conn.execute(
        "SELECT * FROM model_runs WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1"
    ).fetchone()
    if not row:
        raise HTTPException(
            status_code=503,
            detail="No active model run found. Run the seed/training pipeline first.",
        )
    return row


def _fetch_signals_for_symbols(symbols: list[str]) -> SignalBatchResponse:
    with get_connection() as conn:
        model = _get_active_model(conn)
        model_version = model["model_version"]
        cal_meta = json.loads(model["calibration_json"])
        calibration = CalibrationInfo(**cal_meta)

        placeholders = ",".join("?" for _ in symbols)
        known_rows = conn.execute(
            f"SELECT symbol FROM symbols WHERE is_active = 1 AND symbol IN ({placeholders})",
            symbols,
        ).fetchall()
        known_set = {r["symbol"] for r in known_rows}
        unknown = [s for s in symbols if s not in known_set]
        if unknown:
            raise HTTPException(
                status_code=400,
                detail=f"Unknown or inactive PSX symbols: {', '.join(unknown)}",
            )

        results: list[SymbolSignalResponse] = []
        for sym in symbols:
            latest = conn.execute(
                """
                SELECT symbol, signal_date, direction, probability_up, model_version
                FROM signals
                WHERE symbol = ? AND model_version = ?
                ORDER BY signal_date DESC
                LIMIT 1
                """,
                (sym, model_version),
            ).fetchone()

            if not latest:
                raise HTTPException(
                    status_code=404,
                    detail=f"No signal available for symbol {sym} under model {model_version}.",
                )

            stats = conn.execute(
                """
                SELECT
                    COUNT(*) AS resolved_count,
                    AVG(CAST(is_correct AS REAL)) AS hit_rate
                FROM signals
                WHERE symbol = ?
                  AND model_version = ?
                  AND is_resolved = 1
                  AND is_out_of_sample = 1
                  AND is_correct IS NOT NULL
                """,
                (sym, model_version),
            ).fetchone()

            count = int(stats["resolved_count"] or 0)
            if count < MIN_HISTORY_FOR_HIT_RATE:
                hit_rate: Optional[float] = None
                history_note = f"{count} resolved signals (not enough history; need {MIN_HISTORY_FOR_HIT_RATE}+)"
            else:
                hit_rate = round(float(stats["hit_rate"]), 4)
                history_note = None

            results.append(
                SymbolSignalResponse(
                    symbol=sym,
                    direction=latest["direction"],
                    probability_up=round(float(latest["probability_up"]), 4),
                    model_version=model_version,
                    signal_date=latest["signal_date"],
                    as_of=model["data_as_of"],
                    past_hit_rate=hit_rate,
                    past_signal_count=count,
                    history_note=history_note,
                    calibration=calibration,
                )
            )

        return SignalBatchResponse(
            model_version=model_version,
            as_of=model["data_as_of"],
            signals=results,
        )


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/v1/symbols")
def list_symbols():
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT symbol, company_name, sector, usable_rows, min_date, max_date, quality_status
            FROM symbols
            WHERE is_active = 1
            ORDER BY symbol ASC
            """
        ).fetchall()
    return {"count": len(rows), "symbols": [dict(r) for r in rows]}


@app.post("/api/v1/signals", response_model=SignalBatchResponse)
def query_signals_post(payload: SignalQueryRequest):
    return _fetch_signals_for_symbols(payload.symbols)


@app.get("/api/v1/signals", response_model=SignalBatchResponse)
def query_signals_get(
    symbols: str = Query(..., description="Comma-separated PSX tickers (1-20), e.g. OGDC,LUCK,HBL")
):
    raw_list = [s for s in symbols.split(",") if s.strip()]
    try:
        validated = SignalQueryRequest(symbols=raw_list)
    except ValidationError as exc:
        detail = [{"loc": list(e["loc"]), "msg": e["msg"], "type": e["type"]} for e in exc.errors()]
        raise HTTPException(status_code=422, detail=detail) from exc
    return _fetch_signals_for_symbols(validated.symbols)


@app.get("/api/v1/signals/{symbol}/history")
def symbol_history(symbol: str, limit: int = Query(60, ge=1, le=500)):
    sym = symbol.strip().upper()
    with get_connection() as conn:
        exists = conn.execute(
            "SELECT 1 FROM symbols WHERE symbol = ? AND is_active = 1", (sym,)
        ).fetchone()
        if not exists:
            raise HTTPException(status_code=400, detail=f"Unknown symbol: {sym}")

        model = _get_active_model(conn)
        rows = conn.execute(
            """
            SELECT symbol, signal_date, target_date, horizon, direction,
                   probability_up, model_version, fold_id, is_resolved, is_correct
            FROM signals
            WHERE symbol = ? AND model_version = ? AND is_out_of_sample = 1
            ORDER BY signal_date DESC
            LIMIT ?
            """,
            (sym, model["model_version"], limit),
        ).fetchall()

    resolved: list[HistoricalSignalItem] = []
    pending: list[HistoricalSignalItem] = []

    for r in rows:
        if not r["is_resolved"]:
            status = "pending"
        elif r["direction"] == "no_clear_direction" or r["is_correct"] is None:
            status = "neutral"
        elif r["is_correct"] == 1:
            status = "green"
        else:
            status = "red"

        item = HistoricalSignalItem(
            symbol=r["symbol"],
            signal_date=r["signal_date"],
            target_date=r["target_date"],
            horizon=r["horizon"],
            direction=r["direction"],
            probability_up=round(float(r["probability_up"]), 4),
            model_version=r["model_version"],
            fold_id=r["fold_id"],
            status=status,
            is_resolved=bool(r["is_resolved"]),
        )
        if item.is_resolved:
            resolved.append(item)
        else:
            pending.append(item)

    return {
        "symbol": sym,
        "model_version": model["model_version"],
        "pending_signals": pending,
        "resolved_signals": resolved,
    }


@app.get("/api/v1/prices/{symbol}")
def symbol_prices(
    symbol: str,
    limit: int = Query(500, ge=1, le=5000),
):
    sym = symbol.strip().upper()
    with get_connection() as conn:
        exists = conn.execute(
            "SELECT 1 FROM symbols WHERE symbol = ? AND is_active = 1", (sym,)
        ).fetchone()
        if not exists:
            raise HTTPException(status_code=400, detail=f"Unknown symbol: {sym}")

        rows = conn.execute(
            """
            SELECT trade_date, open, high, low, close, volume
            FROM daily_ohlcv
            WHERE symbol = ?
            ORDER BY trade_date DESC
            LIMIT ?
            """,
            (sym, limit),
        ).fetchall()

    candles = [
        {
            "time": r["trade_date"],
            "open": r["open"],
            "high": r["high"],
            "low": r["low"],
            "close": r["close"],
            "volume": r["volume"],
        }
        for r in reversed(rows)
    ]
    return {"symbol": sym, "count": len(candles), "candles": candles}


@app.get("/api/v1/metrics", response_model=MetricsResponse)
def get_metrics():
    with get_connection() as conn:
        model = _get_active_model(conn)
        return MetricsResponse(
            model_version=model["model_version"],
            data_as_of=model["data_as_of"],
            horizon=model["horizon"],
            thresholds={
                "likely_up": model["up_threshold"],
                "likely_down": model["down_threshold"],
            },
            metrics=json.loads(model["metrics_json"]),
            calibration=CalibrationInfo(**json.loads(model["calibration_json"])),
        )