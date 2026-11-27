# Progress — PSX Signal Lab

## Chunk 1 — Setup (Dev B checklist section B1)

**Date/time:** 2026-01-28 (started during this session)  
**Status:** Complete  
**Branch:** `dev-b/frontend-api`  
**Commit:** `959c0f8 feat(dev-b): chunk 1 setup skeleton`

## What was completed

- Project structure created:
  - `apps/web/` — Next.js 14 + TypeScript + Tailwind CSS
  - `apps/api/` — FastAPI project
  - `contracts/` (empty, with `.gitkeep`)
  - `fixtures/` (empty, with `.gitkeep`)
  - `docs/` — contains the two plan/checklist files
  - `README.md`, `.env.example`, `.gitignore`, `Makefile`
- Packages installed:
  - Web: `lightweight-charts`, `recharts`, `next`, `react`, `react-dom`, Tailwind + dev deps
  - API: `fastapi`, `uvicorn`, `pydantic`, `pytest`, `httpx` (in `.venv`)
- `.gitignore` excludes: `node_modules`, `.next`, `__pycache__`, `*.pyc`, `.env`, `.venv`
- `.env.example` defines: `NEXT_PUBLIC_API_BASE_URL`, `API_ALLOWED_ORIGIN`, `DEFAULT_WATCHLIST_SYMBOLS`
- API skeleton: `GET /api/v1/health` returns `{"status": "ok"}` (verified via curl)
- Web skeleton: home page shows "PSX Signal Lab" + exact disclaimer "AI estimate for education, not financial advice." (verified via curl on `http://localhost:3000/`)
- `Makefile` created (`make dev`) to start both dev servers together — created but `make dev` not yet run end-to-end with both servers simultaneously (marked partial in checklist)
- Git initialized, branch `dev-b/frontend-api` created, first commit made

## Chunk 2 — Fixture Data + Backend API (Dev B checklist sections B2, B3)

**Date/time:** 2026-01-28  
**Status:** Complete  
**Branch:** `dev-b/frontend-api`  
**Commit:** `1cbc9c3` + Chunk 2 commit

## What was completed

- Fixtures generated with fixed random seed (scripts/generate_fixtures.py):
  - `fixtures/stocks.json` — 15 PSX symbols with name, sector, data_as_of
  - `fixtures/prices_OGDC.json`, `prices_HBL.json`, `prices_LUCK.json` — 250 daily candles each, random walk, sma20
  - `fixtures/signals.json` — current + ~30 historical signals each for OGDC, HBL, LUCK (outcome, fold_id, train_cutoff)
  - `fixtures/reliability.json` — per-symbol metrics; BOP has sample_size=8, hit_rate=null
- Repository layer: `apps/api/app/repositories/fixture_repo.py` — loads JSON fixtures, replaceable by SQLite (comment: "Replace with SQLite repository by hour 5")
- Pydantic schemas: `apps/api/app/schemas/` — stock.py, price.py, signal.py, reliability.py, error.py
- Services: `apps/api/app/services/` — stock_service, price_service, signal_service, reliability_service
  - price_service filters by range (1M/3M/6M/1Y), never returns data after data_as_of
  - signal_service returns only requested symbols
  - reliability_service returns hit_rate=null when sample_size < 30
  - data_as_of propagated to all price/signal responses
- Routes under /api/v1: GET /stocks, GET /stocks/{symbol}/prices, POST /signals/query, GET /signals/{symbol}/history, GET /signals/{symbol}/reliability, plus existing GET /health and new GET /
- Standard error envelope: {"error": {"code": "...", "message": "..."}} for all errors
- CORS configured from API_ALLOWED_ORIGIN env variable
- Symbol validation: 1-20, uppercase, deduplicated, unknown rejected
- OpenAPI contract exported: `contracts/openapi.json` (run scripts/export_openapi.py)
- Tests: 26 tests passing in apps/api/tests/ (health, stocks, prices, signals, reliability, services)

## Chunk 3 — Frontend Layout + Watchlist (Dev B checklist section B4)

**Date/time:** 2026-01-28  
**Status:** Complete  
**Branch:** `dev-b/frontend-api`

## What was completed

- Types: `apps/web/src/types/api.ts` — TypeScript types matching OpenAPI contract (Stock, StocksResponse, Candle, PriceResponse, SignalItem, SignalsQueryResponse, HistoricalSignal, SignalHistoryResponse, ReliabilityResponse, ApiError)
- API client: `apps/web/src/lib/api.ts` — typed fetch helper with `fetchStocks()` and `healthCheck()`, standard error envelope handling (`ApiErrorWithStatus`)
- localStorage helpers: `apps/web/src/lib/watchlist.ts` — `loadWatchlist()` / `saveWatchlist()`, SSR-safe, try/catch
- Hook: `apps/web/src/hooks/useWatchlist.ts` — watchlist state with add/remove/toggle/clear, max 20 symbols enforced, localStorage persistence, defaults from env
- Components:
  - `StockPicker.tsx` — 15 stocks with search/filter box and checkboxes, add/remove controls
  - `WatchlistTabs.tsx` — tabs/cards for selected stocks, click to set active stock, empty state message
  - `LoadingSkeleton.tsx` — animated placeholder while stocks load
  - `ApiError.tsx` — error message with Retry button
- Layout: `apps/web/src/app/layout.tsx` — persistent disclaimer banner (top), header with product name + "Delayed daily PSX data", footer with data source + model version + disclaimer
- Page: `apps/web/src/app/page.tsx` — fetches stocks, loading/error states, watchlist + tabs, active stock placeholder ("Chart coming in Chunk 4")
- Tests (Vitest + React Testing Library): 17 tests passing
  - useWatchlist: add/remove/toggle/clear, duplicates rejected, 20-limit enforced, localStorage persistence
  - StockPicker: renders list, add/remove via checkboxes, search filter
  - WatchlistTabs: empty state message, tabs for selected stocks
  - HomePage: loading skeleton, stocks render after load, empty state

## What is still pending (Chunk 4+)

- Chunk 4: TradingView Lightweight Charts price + volume + MA (Dev B)
- Chunk 5: Signal pop-up modal with disclaimer (Dev B)
- Chunk 6: Recharts probability + calibration panels (Dev B)
- Dev A: data ingestion, ML model, walk-forward backtest, SQLite schema (parallel) — will replace fixtures
- Integration testing and demo prep

## Exact commands to run and test

### Install (clean machine)
```bash
# Backend
cd psx-signal-lab/apps/api
python -m venv .venv
.venv/Scripts/activate        # Windows PowerShell
# or: source .venv/bin/activate  # Git Bash
pip install -r requirements.txt

# Frontend
cd ../web
npm install
```

### Run the API server
```bash
cd psx-signal-lab/apps/api
.venv/Scripts/activate
uvicorn app.main:app --reload --port 8000
# API -> http://localhost:8000
```

### Run the web dev server
```bash
cd psx-signal-lab/apps/web
npm install
npm run dev
# Web -> http://localhost:3000
```

### Run all tests
```bash
# Backend (26 tests)
cd psx-signal-lab/apps/api
PYTHONPATH=. .venv/Scripts/python.exe -m pytest tests/ -v

# Frontend (17 tests)
cd psx-signal-lab/apps/web
npm test
```

### Test key endpoints
```bash
curl http://localhost:8000/api/v1/health
# Expected: {"status":"ok"}

curl http://localhost:8000/api/v1/stocks
# Expected: 15 stocks

curl "http://localhost:8000/api/v1/stocks/OGDC/prices?range=1M"
# Expected: OGDC candles within 1 month

curl -s -X POST http://localhost:8000/api/v1/signals/query -H "Content-Type: application/json" -d '{"symbols":["OGDC","HBL"]}'
# Expected: signals for OGDC and HBL only

curl "http://localhost:8000/api/v1/signals/BOP/reliability"
# Expected: hit_rate=null (sample_size=8 < 30)
```

### Export OpenAPI contract
```bash
cd psx-signal-lab/apps/api
PYTHONPATH=. .venv/Scripts/python.exe ../../scripts/export_openapi.py
# Writes contracts/openapi.json
```

## Problems or decisions

- Python 3.15 pydantic-core wheel issue: install `fastapi uvicorn pytest httpx` first, pydantic wheel may be available separately.
- Fixture repository path uses 5 `.parent` levels due to `apps/api/app/` nesting.
- `make dev` not yet verified running both servers simultaneously.
- OpenAPI contract file is ready at `contracts/openapi.json` but not yet shared with Dev A (checklist item left unticked).
- Missing price fixture files for symbols without data return `[]` gracefully (no error).
- `next/font/google` in layout.tsx works in build and dev but can't be unit-tested with jsdom directly; disclaimer verified via running app.
- The `& nbsp;` in footer renders as literal text due to JSX entity handling — cosmetic only, doesn't affect functionality.


### Install (clean machine)
```bash
# Backend
cd psx-signal-lab/apps/api
python -m venv .venv
.venv/Scripts/activate        # Windows PowerShell
# or: source .venv/bin/activate  # Git Bash
pip install -r requirements.txt

# Frontend
cd ../web
npm install
```

### Run the API server
```bash
cd psx-signal-lab/apps/api
.venv/Scripts/activate
uvicorn app.main:app --reload --port 8000
# API -> http://localhost:8000
```

### Run the tests
```bash
cd psx-signal-lab/apps/api
PYTHONPATH=. .venv/Scripts/python.exe -m pytest tests/ -v
# Expected: 26 passed
```

### Test key endpoints
```bash
curl http://localhost:8000/api/v1/health
# Expected: {"status":"ok"}

curl http://localhost:8000/api/v1/stocks
# Expected: 15 stocks

curl "http://localhost:8000/api/v1/stocks/OGDC/prices?range=1M"
# Expected: OGDC candles within 1 month

curl -s -X POST http://localhost:8000/api/v1/signals/query -H "Content-Type: application/json" -d '{"symbols":["OGDC","HBL"]}'
# Expected: signals for OGDC and HBL only

curl "http://localhost:8000/api/v1/signals/BOP/reliability"
# Expected: hit_rate=null (sample_size=8 < 30)
```

### Export OpenAPI contract
```bash
cd psx-signal-lab/apps/api
PYTHONPATH=. .venv/Scripts/python.exe ../../scripts/export_openapi.py
# Writes contracts/openapi.json
```

## Problems or decisions

- Python 3.15 pydantic-core wheel issue: install `fastapi uvicorn pytest httpx` first, pydantic wheel may be available separately.
- Fixture repository path uses 5 `.parent` levels due to `apps/api/app/` nesting.
- `make dev` not yet verified running both servers simultaneously.
- OpenAPI contract file is ready at `contracts/openapi.json` but not yet shared with Dev A (checklist item left unticked).
- Missing price fixture files for symbols without data return `[]` gracefully (no error).


### Install (clean machine)
```bash
# Backend
cd apps/api
python -m venv .venv
.venv/Scripts/activate        # Windows PowerShell
# or: source .venv/bin/activate  # Git Bash
pip install -r requirements.txt

# Frontend
cd ../web
npm install
```

### Run both servers together
```bash
# From project root
make dev
# FastAPI -> http://localhost:8000
# Next.js -> http://localhost:3000
```

### Test API health
```bash
curl http://localhost:8000/api/v1/health
# Expected: {"status": "ok"}
```

### Test web page
Open `http://localhost:3000/` — expect "PSX Signal Lab" and the disclaimer text.

## Problems or decisions

- Python 3.15 has no prebuilt pydantic-core wheel for all platforms; if `pip install -r requirements.txt` fails building pydantic-core, install the non-pydantic packages first (`fastapi uvicorn pytest httpx`), then pydantic may need a compatible wheel or Rust toolchain. In this environment, wheels were available after installing the others.
- `make dev` combines both servers with backgrounding; not yet verified running both simultaneously (each verified individually).
- `.env` is gitignored; developers must copy `.env.example` to `.env` locally.
