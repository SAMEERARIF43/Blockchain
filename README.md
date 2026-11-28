# PSX Signal Lab

Educational directional signal estimator and walk-forward backtesting lab for 15 liquid Pakistan Stock Exchange (PSX / KSE-100) equities.

> **Disclaimer:** PSX Signal Lab provides delayed daily statistical estimates for educational and research purposes only. Signals indicate directional likelihood (`likely_up`, `likely_down`, `no_clear_direction`) and **never promise profit or constitute investment advice**.

## Data Source & Delay Policy

- **Primary source:** `yfinance_psx_delayed_daily` (`.KA` tickers on Yahoo Finance) with automatic split-discontinuity repair and zero-volume holiday/halt filtering.
- **Offline fallback:** `data/fixtures/psx_fallback.csv` (verified delayed daily OHLCV snapshot for all 15 watchlist symbols).
- **Current verified snapshot (`data_as_of`):** `2026-11-26` (missing dates represent PSX non-trading days and are never forward-filled).

## Repository Layout

- `backend/api/` — real ML API (FastAPI, port 8000): signals, history, metrics, and OHLCV prices backed by SQLite + walk-forward models (`backend/data`, `backend/features`, `backend/models`, `backend/ml`, `backend/backtest`, `backend/db`).
- `backend/app/` — fixture/demo API (FastAPI, port 8090): stocks, prices, signals, reliability served from `fixtures/*.json` for frontend development.
- `frontend/` — Next.js 14 + TypeScript + Tailwind dashboard using TradingView Lightweight Charts (dev port 3000).
- `contracts/openapi.json` — OpenAPI contract for the fixture API (`scripts/export_openapi.py` regenerates it).
- `fixtures/` — reproducible demo data (`scripts/generate_fixtures.py`).
- `backend/tests/` — regression tests for both the real ML API and the fixture API.
- `docs/` — implementation plan and dev checklists.

## Quickstart & Clean-Checkout Verification

Run the commands below from the repository root.

1. Create virtual environment and install dependencies: `pip install -r requirements.txt`
   (API-only deps for the fixture backend: `pip install -r backend/requirements.txt`)
2. Seed SQLite offline and persist active model + serialized bundle: `python -m scripts.seed_demo`
3. Run the complete backend regression suite from the repository root: `python -m pytest -v`
4. Start the real ML API: `uvicorn backend.api.main:app --reload --port 8000`
   or the fixture API used by the frontend: `uvicorn backend.app.main:app --port 8090`
5. Start the frontend: `cd frontend && npm install && npm run dev` (or `npm run dev` at repo root to start API + web together)
6. Refresh live delayed PSX data: `python -m backend.data.ingest --source live && python -m backend.models.train_all`

## Modeling Rules & Methodology

- **Target & Zero-Return Tie Rule:** Binary directional target `y_t = 1` if `close[t+h] / close[t] - 1 > 0` else `0` (default `h = 1`). Exact zero-return ties (`close[t+h] == close[t]`) map to class `0` (`not up / DOWN`) consistently across training, calibration, and resolution.
- **Symbol Modeling Scope:** Each of the 15 PSX symbols is trained as an independent per-symbol model with 35 strictly causal features (27 technical/volume/calendar + 8 equal-weight PSX universe relative strength/beta/breadth features), so symbol one-hot encoding is not required.
- **Chronological Splits & Calibration:** Purged expanding walk-forward CV with strict ordering `max(train_date) < min(cal_date) <= max(cal_date) < min(test_date)`, temporal Platt sigmoid calibration, and fixed direction thresholds (`>= 0.55` `likely_up`, `<= 0.45` `likely_down`, else `no_clear_direction`).
- **Minimum History Rule (< 30 Resolved Signals):** In `/api/v1/signals`, if a symbol has fewer than 30 resolved out-of-sample directional signals, `past_hit_rate` is returned as `null` alongside `past_signal_count` and `history_note` (`"not enough history"`).
- **Persisted Artifacts:** Fitted estimators, `StandardScaler` instances, and temporal Platt calibrators are serialized to `data/processed/fitted_models.joblib`, with SHA-256 checksums, split bounds, and metrics saved to `data/processed/ml_artifacts.json` and SQLite.

## Demo FAQ & Honest Limitations

- **Q: Is this profitable / should I trade on these signals?**
  **A:** No. PSX Signal Lab is an educational statistical modeling tool, not a profitable trading strategy or investment advisor. Daily equity returns have a low signal-to-noise ratio (typical out-of-sample ROC-AUC ~0.49–0.55), and historical backtests exclude real-world slippage, market impact, liquidity limits, and sudden macro/corporate events.
