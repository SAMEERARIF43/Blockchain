# PSX Signal Lab — start both dev servers together (Chunk 1)
# Usage: make dev

.PHONY: dev

dev:
	@echo "Starting FastAPI on http://localhost:8000"
	@echo "Starting Next.js on http://localhost:3000"
	cd apps/api && .venv/Scripts/activate 2>/dev/null || source .venv/bin/activate 2>/dev/null || true; \
	uvicorn app.main:app --reload --port 8000 & \
	cd ../web && npm run dev & \
	wait
