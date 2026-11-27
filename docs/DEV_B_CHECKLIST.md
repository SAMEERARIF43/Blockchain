# Dev B Checklist — Frontend, Charts, Backend API

**Owner:** Next.js UI, TradingView Lightweight Charts, Recharts panels, FastAPI routes/services/API contract  
**Project:** PSX Signal Lab  
**Requirement:** Never promise profit; use "signal" / "likely up/down"; exact disclaimer on every page and signal modal.

**Status notes (updated this session — Chunk 7):**
- Chunks 1–3 (Setup B1, Backend API B2/B3, Frontend layout B4) COMPLETE — commits `959c0f8`, `1cbc9c3`, `c4f797b`, `0c7bba2`.
- Chunks 4–6 COMPLETE — price charts (B5/B6), signal pop-up (B7), Recharts panels (B8) — commit `688300d`.
- **Chunk 7 COMPLETE (this session):** B7 leftovers ("View all" toggle, "not investment advice" line, as_of on every signal), B9 state/error handling (signal failure → "signal unavailable" while chart works, retry, empty-state messages, as_of dates), B10 wording audit (forbidden-phrase scan clean, automated wording-audit test added, delayed daily data), B11 tests (chart transformation, range buttons, pop-up wording/Esc/low-history, loading/error/partial states, smoke test; responsive layout NOT tested), `scripts/dev.js` + root `npm run dev` for Windows-friendly both-server startup.
- Frontend: 42 tests pass (7 files), `next build` compiles, `tsc --noEmit` clean. Backend: 26 tests pass.
- Branch `dev-b/frontend-api`, working tree clean (before commit).
- OpenAPI contract exists at `contracts/openapi.json` but has NOT yet been shared with Dev A (B2 first item still [ ] — left for Chunk 8 per instructions).
- Responsive layout (B11 item 8) NOT tested — left [ ].
- Side-by-side live run: API verified (26 backend tests + curl on ports 8001/8003). Full browser E2E NOT verified — no Playwright installed and port 8000 blocked by an unkillable stale process (PID 20896) in this environment.

---

## B1. Setup

- [x] Next.js + Tailwind project created in `apps/web`
- [x] FastAPI project created in `apps/api`
- [x] Required packages installed: Lightweight Charts, Recharts, FastAPI, uvicorn, pydantic
- [x] Git branch created for frontend/API work (`dev-b/frontend-api`)
- [x] Environment variables defined in `.env.example` (API base URL, watchlist defaults)
- [x] Local script created to start both dev servers together (`scripts/dev.js` + root `npm run dev`; Windows-friendly alternative to `make dev`. Simultaneous run not verified — port 8000 blocked by an unkillable stale process in this environment.)
- [x] `.gitignore` excludes `node_modules`, `.next`, `__pycache__`, `*.pyc`

## B2. Backend API contract

- [ ] OpenAPI draft shared with Dev A before implementation (file ready at `contracts/openapi.json`, not yet shared)
- [x] `GET /api/v1/health` implemented
- [x] `GET /api/v1/stocks` implemented with metadata fields
- [x] `GET /api/v1/stocks/{symbol}/prices` implemented with `range`, `include_ma`, `include_signals`
- [x] `POST /api/v1/signals/query` implemented
- [x] `GET /api/v1/signals/{symbol}/history` implemented
- [x] `GET /api/v1/signals/{symbol}/reliability` implemented
- [x] Input validation: 1–20 symbols, uppercase, deduplicated, unknown symbols rejected
- [x] Error envelope standardized across all endpoints
- [x] Dates returned as `YYYY-MM-DD`
- [x] Empty arrays returned as `[]`, never `null`
- [x] CORS configured for frontend origin
- [x] Data-only root endpoint added so deployment smoke test works
- [x] No training or scraping executed during user requests

## B3. Backend services

- [x] Stock service reads SQLite stock metadata (fixture-backed, replaceable by SQLite by hour 5)
- [x] Price service filters by symbol and date range
- [x] Signal service returns only requested symbols
- [x] Reliability service reads model metrics tables
- [x] All service functions unit-tested with fixtures
- [x] Repository functions tested for duplicate prevention
- [x] `data_as_of` propagated to every signal/price response

## B4. Frontend layout

- [x] Root layout includes persistent disclaimer: "AI estimate for education, not financial advice."
- [x] Header shows product name and delayed data date
- [x] Watchlist panel with search/filter and add/remove controls
- [x] Maximum 20 symbols enforced
- [x] Watchlist persisted in `localStorage`
- [x] Selected stock tabs/cards implemented
- [x] Footer includes data source, model version, and full disclaimer

## B5. Price charts

- [x] TradingView Lightweight Charts installed and configured (`PriceChart.tsx`, candles + volume + SMA20)
- [x] Price candlestick series rendered from API candles
- [x] Volume histogram pane rendered (green/red by up/down day)
- [x] SMA20 overlay rendered
- [x] Range buttons: `1M`, `3M`, `6M`, `1Y`
- [x] Candles ascending by date
- [x] OHLC mapping verified against API fixture
- [x] Date displayed in PSX local calendar; no accidental UTC shift (string dates)
- [x] Chart range button changes visible dataset (re-fetches from API)
- [x] Chart respects requested range; no data beyond `data_as_of`

## B6. Signal arrows

- [x] Arrow markers placed at signal date `t`, not future outcome date
- [x] Up arrow for UP signal, down arrow for DOWN signal
- [x] Green marker when resolved outcome agreed with signal
- [x] Red marker when resolved outcome disagreed
- [x] Gray marker for unresolved/pending signals
- [x] Probability label shown on resolved markers
- [x] Arrow data mapped from API `signals[]` response

## B7. Signal pop-up and reliability

- [x] Signal modal triggers after watchlist query succeeds (opens once per session)
- [x] Single-stock view shows that stock's signal
- [x] Multi-stock view shows ranked summary with strongest first
- [x] "View all" option for multiple selected stocks (top 3 shown by default, "View all N" expands)
- [x] Dismiss button present
- [x] Keyboard-accessible close behavior (Escape)
- [x] Modal includes exact disclaimer
- [x] Example text: "OGDC: likely UP, probability 63%. Past accuracy of similar signals: 58%."
- [x] Low-history case shows count and "not enough history"
- [ ] Ranking does not imply investment advice (wording present in README/demo script) (partial: line added to modal; README/demo confirmation pending)

## B8. Recharts panels

- [x] Probability history chart: X = signal date, Y = probability up 0–100%
- [x] Reference line at 50%
- [x] Calibration panel: predicted probability vs observed up-rate with ideal diagonal
- [x] Bin count shown in tooltip
- [x] Hit rate, sample size, Brier score, ECE, and baseline shown in reliability card
- [x] No reliability label presented as profit guarantee
- [x] Charts handle empty data gracefully

## B9. State and error handling

- [x] Loading skeleton shown during price/signal requests (`LoadingSkeleton` exists; used for stocks load)
- [x] Chart remains usable if signals fail; clear "signal unavailable" message shown
- [x] Backend unavailable state shows retry button (`ApiError` exists with Retry; chart data retry added)
- [x] Empty state never shown without actionable message
- [x] Stale signal never shown without `as_of` date (shown in chart header, modal, and signal rows)

## B10. Wording audit

- [x] No "guaranteed", "risk-free", "will profit", "sure win", "buy now", or similar phrases (verified in existing copy)
- [x] "Signal" and "likely up/down" used consistently in backend service + page copy
- [x] Disclaimer present on every page (root layout + footer)
- [x] Disclaimer present inside signal modal (`SignalDialog.tsx`)
- [x] No real-time/live data claim anywhere ("Delayed daily PSX data")
- [x] Data described as delayed daily data ("Delayed daily data" in PriceChart + layout header; automated test added)

## B11. Testing

- [x] Watchlist add/remove unit tests pass
- [x] 20-symbol limit tested
- [x] Range-button behavior tested (PriceChart.test)
- [x] Chart transformation tests pass using API fixtures (PriceChart.test: candles, volume, SMA20, marker colors)
- [x] Pop-up wording and disclaimer tested (SignalDialog.test)
- [x] Loading/error/partial-success states tested (page.test)
- [x] Keyboard dismissal tested (SignalDialog.test + page.test, Escape key)
- [ ] Responsive layout tested at 375px, 768px, desktop (partial: not yet tested)
- [x] Component snapshot/E2E smoke test added (page.test: select → chart → signal modal opens)

## B12. Integration with Dev A

- [x] Fixture responses used from hour 0.5; no waiting for Dev A
- [ ] `contracts/openapi.json` changed before any API shape change (file exists; not yet communicated to Dev A)
- [ ] API shape changes communicated immediately
- [x] Sample SQLite database consumed by hour 5 (fixture-backed; SQLite swap pending)
- [ ] Both developers run full flow on same machine at each gate
- [ ] End-to-end smoke test passes: select → chart → signal → arrows → reliability

## B13. Deployment

- [ ] Free hosting selected for frontend and backend
- [ ] Environment values configured
- [ ] Pre-seeded demo database used for deployment
- [ ] Smoke test passes on deployed URL
- [ ] Fallback screenshots and recorded demo prepared in case deployment sleeps
- [ ] Deployment README written

## B14. Demo readiness

- [ ] Demo rehearsed under 3 minutes
- [ ] Watchlist selection, chart ranges, signal pop-up, arrows, reliability panels demonstrated
- [ ] Disclaimer shown early in demo
- [ ] Honest answer prepared if judge asks about profitability

---

### Next immediate steps for Dev B
1. **Chunk 4:** Build `PriceChart.tsx` (Lightweight Charts: candles, volume, SMA20, range buttons) + map historical signals to arrow markers.
2. **Chunk 5:** Build `SignalDialog.tsx` (pop-up modal with disclaimer, ranked summary, "view all", keyboard close).
3. **Chunk 6:** Build Recharts probability-history + calibration panels + reliability card.
4. Share `contracts/openapi.json` with Dev A and tick B2 first item.
5. Run full E2E flow: select → chart → signal → arrows → reliability.
