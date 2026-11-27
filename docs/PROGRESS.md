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

## What is still pending (Chunk 2+)

- Chunk 2: FastAPI routes for `/stocks`, `/prices/{symbol}`, `/signals/query`, signal history, reliability (Dev B)
- Chunk 3: Watchlist UI, stock picker, chart shell (Dev B)
- Chunk 4: TradingView Lightweight Charts price + volume + MA (Dev B)
- Chunk 5: Signal pop-up modal with disclaimer (Dev B)
- Chunk 6: Recharts probability + calibration panels (Dev B)
- Dev A: data ingestion, ML model, walk-forward backtest, SQLite schema (parallel)
- Integration testing and demo prep

## Exact commands to run and test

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
