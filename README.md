# PSX Signal Lab

10-hour hackathon MVP — delayed daily PSX signals for education, not financial advice.

## Team
- Dev A: data + ML
- Dev B: frontend, charts, FastAPI routes

## Tech stack
- Web: Next.js 14 + TypeScript + Tailwind CSS, TradingView Lightweight Charts, Recharts
- API: FastAPI + uvicorn, pydantic, pytest, httpx
- Data: SQLite (Dev A owns ingestion/ML)

## How to install on a clean machine

### Prerequisites
- Node.js 18+ and npm
- Python 3.10+

### 1. Install backend (FastAPI)
```bash
cd apps/api
python -m venv .venv
# Activate venv (Windows PowerShell):
.venv\Scripts\Activate.ps1
# Activate venv (Git Bash):
source .venv/Scripts/activate
pip install -r requirements.txt
```

### 2. Install frontend (Next.js)
```bash
cd apps/web
npm install
```

### 3. Environment
Copy `.env.example` to `.env` in the project root and adjust if needed:
```bash
cp .env.example .env
```

## How to run

Start both dev servers together from the project root:

```bash
make dev
```

This runs:
- FastAPI on `http://localhost:8090` (port configurable via `API_PORT` in `.env`)
- Next.js on `http://localhost:3000`

Open `http://localhost:3000` in your browser. You should see "PSX Signal Lab" and the disclaimer.

Test the API health endpoint:
```bash
curl http://localhost:8090/api/v1/health
# Expected: {"status": "ok"}
```

To run uvicorn with auto-reload:
```bash
make dev-reload
# or:
npm run dev:reload
```

For a clean backend-only start:
```bash
cd apps/api
.venv\Scripts\Activate.ps1   # Windows PowerShell
# source .venv/bin/activate   # Git Bash
uvicorn app.main:app --port 8090
```

## Stop after Chunk 1
Only setup is done. No charts, pop-ups, or real endpoints beyond `/api/v1/health` yet.
