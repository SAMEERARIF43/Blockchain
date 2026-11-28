# PSX Signal Lab — single deployable unit
# Stage 1: build the Next.js frontend to a static export (frontend/out)
FROM node:20-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: FastAPI serves the API + the static frontend on ONE port.
# Runtime deps only (backend/requirements.txt) — live_repo is pure sqlite3,
# so no pandas/sklearn/numpy needed to serve requests.
FROM python:3.12-slim
WORKDIR /app

COPY backend/requirements.txt ./backend-requirements.txt
RUN pip install --no-cache-dir -r backend-requirements.txt

COPY backend/ ./backend/
COPY data/ ./data/
COPY fixtures/ ./fixtures/
COPY --from=web /web/out ./frontend/out/

# PORT is injected by the platform (Render/Railway); default 8080.
ENV PORT=8080
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD python -c "import urllib.request,os;urllib.request.urlopen('http://localhost:%s/api/v1/health' % os.environ.get('PORT','8080'))" || exit 1

CMD ["sh", "-c", "uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-8080}"]
