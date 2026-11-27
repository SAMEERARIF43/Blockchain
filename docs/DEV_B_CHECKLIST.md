# Dev B Checklist — Frontend, Charts, Backend API

**Owner:** Next.js UI, TradingView Lightweight Charts, Recharts panels, FastAPI routes/services/API contract  
**Project:** PSX Signal Lab  
**Requirement:** Never promise profit; use “signal” / “likely up/down”; exact disclaimer on every page and signal modal.

---

## B1. Setup

- [x] Next.js + Tailwind project created in `apps/web`
- [x] FastAPI project created in `apps/api`
- [x] Required packages installed: Lightweight Charts, Recharts, FastAPI, uvicorn, pydantic
- [x] Git branch created for frontend/API work
- [x] Environment variables defined in `.env.example` (API base URL, watchlist defaults)
- [ ] Local script created to start both dev servers together (partial: Makefile created; both servers verified individually but `make dev` not yet run end-to-end)
- [x] `.gitignore` excludes `node_modules`, `.next`, `__pycache__`, `*.pyc`

## B2. Backend API contract

- [ ] OpenAPI draft shared with Dev A before implementation (partial: file ready at contracts/openapi.json, not yet sent)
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

- [ ] Stock service reads SQLite stock metadata (partial: working on fixtures, SQLite pending Dev A)
- [x] Price service filters by symbol and date range
- [x] Signal service returns only requested symbols
- [ ] Reliability service reads model metrics tables (partial: working on fixtures, SQLite pending Dev A)
- [x] All service functions unit-tested with fixtures
- [x] Repository functions tested for duplicate prevention
- [x] `data_as_of` propagated to every signal/price response

## B4. Frontend layout

- [x] Root layout includes persistent disclaimer: “AI estimate for education, not financial advice.”
- [x] Header shows product name and delayed data date
- [x] Watchlist panel with search/filter and add/remove controls
- [x] Maximum 20 symbols enforced
- [x] Watchlist persisted in `localStorage`
- [x] Selected stock tabs/cards implemented
- [x] Footer includes data source, model version, and full disclaimer

## B5. Price charts

- [ ] TradingView Lightweight Charts installed and configured
- [ ] Price line/candlestick series rendered from API candles
- [ ] Volume histogram pane rendered
- [ ] SMA20 overlay rendered (SMA50 optional)
- [ ] Range buttons: `1M`, `3M`, `6M`, `1Y`
- [ ] Candles ascending by date
- [ ] OHLC mapping verified against API fixture
- [ ] Date displayed in PSX local calendar; no accidental UTC shift
- [ ] Chart range button changes visible dataset
- [ ] Chart respects requested range; no data beyond `data_as_of`

## B6. Signal arrows

- [ ] Arrow markers placed at signal date `t`, not future outcome date
- [ ] Up arrow for UP signal, down arrow for DOWN signal
- [ ] Green marker when resolved outcome agreed with signal
- [ ] Red marker when resolved outcome disagreed
- [ ] Gray/hollow marker for unresolved/pending signals
- [ ] Probability label shown only if marker readability is preserved
- [ ] Arrow data mapped from API `signals[]` response

## B7. Signal pop-up and reliability

- [ ] Signal modal triggers after watchlist query succeeds
- [ ] Single-stock view shows that stock’s signal
- [ ] Multi-stock view shows ranked summary with strongest first
- [ ] “View all” option for multiple selected stocks
- [ ] Dismiss button present
- [ ] Keyboard-accessible close behavior
- [ ] Modal includes exact disclaimer
- [ ] Example text: “OGDC: likely UP, probability 63%. Past accuracy of similar signals: 58%.”
- [ ] Low-history case shows count and “not enough history”
- [ ] Ranking does not imply investment advice

## B8. Recharts panels

- [ ] Probability history chart: X = signal date, Y = probability up 0–100%
- [ ] Reference line at 50%
- [ ] Calibration panel: predicted probability vs observed up-rate with ideal diagonal
- [ ] Bin count shown in tooltip
- [ ] Hit rate, sample size, Brier score, ECE, and baseline shown in reliability card
- [ ] No reliability label presented as profit guarantee
- [ ] Charts handle empty data gracefully

## B9. State and error handling

- [ ] Loading skeleton shown during price/signal requests
- [ ] Chart remains usable if signals fail; clear “signal unavailable” message shown
- [ ] Backend unavailable state shows retry button
- [ ] Empty state never shown without actionable message
- [ ] Stale signal never shown without `as_of` date

## B10. Wording audit

- [ ] No “guaranteed”, “risk-free”, “will profit”, “sure win”, “buy now”, or similar phrases
- [ ] “Signal” and “likely up/down” used consistently
- [ ] Disclaimer present on every page
- [ ] Disclaimer present inside signal modal
- [ ] No real-time/live data claim anywhere
- [ ] Data described as delayed daily data

## B11. Testing

- [x] Watchlist add/remove unit tests pass
- [x] 20-symbol limit tested
- [ ] Range-button behavior tested
- [ ] Chart transformation tests pass using API fixtures
- [ ] Pop-up wording and disclaimer tested
- [x] Loading/error/partial-success states tested
- [ ] Keyboard dismissal tested
- [ ] Responsive layout tested at 375px, 768px, desktop
- [ ] Component snapshot/E2E smoke test added

## B12. Integration with Dev A

- [ ] Fixture responses used from hour 0.5; no waiting for Dev A
- [ ] `contracts/openapi.json` changed before any API shape change
- [ ] API shape changes communicated immediately
- [ ] Sample SQLite database consumed by hour 5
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
