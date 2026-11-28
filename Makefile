# PSX Signal Lab — start both dev servers together (Chunk 1)
# Usage: make dev   (API_PORT from .env, default 8080)
#        make dev-reload  (uvicorn with --reload)

.PHONY: dev dev-reload

API_PORT ?= 8090

dev:
	@echo "Starting FastAPI on http://localhost:$(API_PORT)"
	@echo "Starting Next.js on http://localhost:3000"
	cd apps/api && .venv/Scripts/activate 2>/dev/null || source .venv/bin/activate 2>/dev/null || true; \
	uvicorn app.main:app --port $(API_PORT) & \
	cd ../web && npm run dev & \
	wait

dev-reload:
	@echo "Starting FastAPI (reload) on http://localhost:$(API_PORT)"
	@echo "Starting Next.js on http://localhost:3000"
	cd apps/api && .venv/Scripts/activate 2>/dev/null || source .venv/bin/activate 2>/dev/null || true; \
	uvicorn app.main:app --reload --port $(API_PORT) & \
	cd ../web && npm run dev & \
	wait
