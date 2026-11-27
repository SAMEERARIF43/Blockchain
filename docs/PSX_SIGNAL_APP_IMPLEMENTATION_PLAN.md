# PSX Signal Lab — 10-Hour Hackathon Implementation Plan

**Status:** Ready for team review; implementation has not started  
**Team:** 2 developers  
**Duration:** 10 hours  
**Primary stack:** Next.js, Tailwind CSS, TradingView Lightweight Charts, Recharts, FastAPI, scikit-learn, SQLite  
**Data type:** Delayed end-of-day PSX data only  
**Required disclaimer on every page and signal pop-up:**  
> AI estimate for education, not financial advice.

---

## 1. Product Goal and Demo Scope

Build a web app where a PSX user:

1. Selects 10–20 available PSX stocks in a watchlist.
2. Views an interactive price chart, volume, time ranges, and signal markers for each selected stock.
3. Receives a daily model signal for only the selected stocks.
4. Sees the probability, the signal direction, the out-of-sample backtest hit rate, and calibration information.
5. Sees historical signal arrows: green for a correct resolved signal and red for an incorrect resolved signal.

### Recommended 10-hour MVP boundary

- Use a fixed research universe of approximately 15 liquid/known PSX symbols.
- Default prediction horizon: **next trading day**. Keep next-week predictions as optional.
- Store and use only completed daily candles.
- No user accounts, payments, real-time data, order execution, or broker integration.
- No live model training on every page request.
- No blockchain work until the complete web flow is green.

### Fixed watchlist candidates

Start with these, then verify that each symbol has sufficient, usable history before launch:

`OGDC, HBL, LUCK, ENGRO, PSO, HUBC, MCB, BAFL, NBP, FBL, BOP, KAPCO, DGKC, SNGP, PPL`

If any symbol has poor data quality or a corporate-action problem, replace it before the demo. Do not wait until the final hour to validate the universe.

---

## 2. Architecture Overview

```mermaid
flowchart LR
    A[Delayed daily PSX data source] --> B[Data adapter]
    B --> C[Raw files + SQLite daily_prices]
    C --> D[Feature and label pipeline]
    D --> E[Time split + calibration + walk-forward backtest]
    E --> F[Model artifact + signal/metrics tables]
    F --> G[FastAPI]
    H[Browser watchlist] --> I[Next.js UI]
    I --> G
    G --> J[Price + indicator response]
    G --> K[Signal + reliability response]
    J --> I
    K --> I
    I --> L[Charts + signal pop-up]
    F -. optional .-> M[Canonical prediction JSON]
    M --> N[Hash + Avalanche Fuji contract]
```

### Components

1. **Next.js frontend**
   - Watchlist selection stored in browser `localStorage`.
   - TradingView Lightweight Charts for price, volume, moving averages, and signal arrows.
   - Recharts for historical probability and calibration/reliability charts.
   - Calls only the FastAPI service.

2. **FastAPI backend**
   - Serves stock metadata, price history, current signals, and reliability metrics.
   - Filters analysis responses to the symbols in the request.
   - Reads precomputed model artifacts and SQLite tables.
   - Does not scrape data or train a model during a user request.

3. **Data pipeline**
   - Downloads delayed daily OHLCV data through a replaceable provider adapter.
   - Stores the raw response and normalized rows in SQLite.
   - Records source, fetch time, and data cutoff.

4. **ML pipeline**
   - Creates features and labels from past daily rows.
   - Trains on older dates, calibrates on a later date block, and evaluates once on the newest untouched block.
   - Runs a walk-forward backtest to create genuinely historical signals.
   - Saves the final model, metadata, backtest signals, and metrics.

5. **SQLite**
   - Stores stock metadata, daily prices, model versions, signals, metrics, and optional hash records.
   - For free hosting with ephemeral disks, the demo database can be pre-generated and included in the deployment artifact.

6. **Optional Avalanche Fuji module**
   - Hashes a canonical daily prediction snapshot.
   - Stores only the hash and timestamp on-chain.
   - The full predictions remain off-chain. Blockchain proves that a snapshot was recorded; it does **not** prove the predictions are correct.

### Data-flow rules

- The browser sends only selected symbols to the backend.
- The backend returns signals only for those symbols.
- A signal generated after close on date `T` predicts the close-to-close direction from `T` to `T+1` trading day.
- Historical arrows are based only on walk-forward, out-of-sample predictions.
- The final test period is never used to tune features, thresholds, or model hyperparameters.
- The API returns `data_as_of`, `signal_date`, and `model_version` with every signal response.

---

## 3. Important Scope Interpretation

“Backend analyzes only the selected stocks” should mean:

- The product maintains a small fixed research universe, not all of PSX.
- The ingestion cache may contain that fixed universe.
- The model may be trained/backtested on that fixed universe.
- At runtime, inference and API output are filtered to the user’s selected symbols.
- The app does not score or return signals for unselected stocks.

Training one model once is safer and faster than retraining a separate model whenever a watchlist changes. The API must still clearly return only the requested symbols.

---

## 4. Recommended Repository Structure

```text
psx-signal-lab/
├── apps/
│   ├── web/                              # Next.js + Tailwind
│   │   ├── app/
│   │   │   ├── layout.tsx               # Global disclaimer
│   │   │   ├── page.tsx                 # Watchlist + stock dashboard
│   │   │   └── error.tsx
│   │   ├── components/
│   │   │   ├── charts/
│   │   │   │   ├── PriceChart.tsx
│   │   │   │   ├── VolumeChart.tsx
│   │   │   │   ├── ProbabilityChart.tsx
│   │   │   │   └── CalibrationChart.tsx
│   │   │   ├── watchlist/
│   │   │   │   ├── StockPicker.tsx
│   │   │   │   └── WatchlistTabs.tsx
│   │   │   └── signals/
│   │   │       ├── SignalDialog.tsx
│   │   │       ├── SignalSummaryCard.tsx
│   │   │       └── ReliabilityBadge.tsx
│   │   ├── hooks/
│   │   │   ├── useWatchlist.ts
│   │   │   └── useStockSeries.ts
│   │   ├── lib/
│   │   │   ├── api.ts
│   │   │   ├── chartTransformers.ts
│   │   │   └── format.ts
│   │   ├── types/
│   │   │   └── api.ts
│   │   └── tests/
│   ├── public/
│   ├── package.json
│   ├── tailwind.config.ts
│   └── next.config.ts
│   └── api/                              # FastAPI
│       ├── app/
│       │   ├── main.py
│       │   ├── api/
│       │   │   ├── dependencies.py
│       │   │   └── routes/
│       │   │       ├── health.py
│       │   │       ├── stocks.py
│       │   │       ├── prices.py
│       │   │       ├── signals.py
│       │   │       └── reliability.py
│       │   ├── core/
│       │   │   ├── config.py
│       │   │   └── logging.py
│       │   ├── db/
│       │   │   ├── database.py
│       │   │   ├── models.py
│       │   │   └── repositories.py
│       │   ├── schemas/
│       │   │   ├── stock.py
│       │   │   ├── price.py
│       │   │   └── signal.py
│       │   ├── services/
│       │   │   ├── price_service.py
│       │   │   └── signal_service.py
│       │   └── ml/
│       │       ├── features.py
│       │       ├── labels.py
│       │       ├── model.py
│       │       ├── calibration.py
│       │       ├── backtest.py
│       │       ├── metrics.py
│       │       └── artifacts.py
│       ├── scripts/
│       │   ├── ingest_data.py
│       │   ├── train_model.py
│       │   └── seed_demo_db.py
│       ├── tests/
│       │   ├── unit/
│       │   ├── integration/
│       │   └── fixtures/
│       ├── requirements.txt
│       └── pyproject.toml
├── data/
│   ├── raw/                              # Git-ignored by default
│   ├── processed/                        # Git-ignored by default
│   ├── fixtures/                         # Small checked-in demo fallback
│   └── psx_signals.db                    # Generated; Git-ignored by default
├── contracts/
│   └── openapi.json                      # Exported and reviewed API contract
├── blockchain/                           # Optional; do not build initially
│   ├── contracts/
│   │   └── PredictionHash.sol
│   ├── scripts/
│   └── tests/
├── docs/
│   ├── IMPLEMENTATION_PLAN.md
│   ├── DEV_A_CHECKLIST.md
│   ├── DEV_B_CHECKLIST.md
│   ├── IDEA_REVIEW.md
│   └── API.md
├── scripts/
│   ├── dev.ps1
│   ├── verify.ps1
│   └── seed_demo_data.ps1
├── .env.example
├── .gitignore
└── README.md
```

### Ownership boundary

- **Dev A owns:** `apps/api/app/db`, `apps/api/app/ml`, ingestion/training scripts, data files, model tests.
- **Dev B owns:** `apps/web`, FastAPI routes/schemas/services, API contract, frontend tests, deployment configuration.
- **Shared:** `contracts/openapi.json`, root scripts, README, optional blockchain.

Avoid both developers editing the same files. Dev A exposes small Python interfaces; Dev B consumes them through the API.

---

## 5. Data Design

### Daily-price schema

```text
symbol          TEXT
trade_date      DATE
open            REAL
high            REAL
low             REAL
close           REAL
adjusted_close  REAL NULL
volume          INTEGER
source          TEXT
fetched_at      TIMESTAMP
```

Primary key: `(symbol, trade_date)`.

### Required data-quality checks

- Date is parsed as a calendar date, not shifted by UTC conversion.
- Rows are sorted by symbol and ascending date.
- Duplicate symbol/date rows are rejected or deterministically deduplicated.
- `low <= close <= high` and `low <= open <= high` where values are positive.
- Volume is non-negative.
- Missing dates are treated as non-trading days; prices are **not** forward-filled.
- At least 250 usable trading rows are available per demo symbol.
- The last included candle is a completed trading day.
- Source, retrieval time, and adjustment method are stored.

### Data-source strategy

Use an adapter so the source can change without touching the API:

```text
DataProvider
├── OfficialPsxProvider       # preferred, if usable and permitted
├── CsvSnapshotProvider       # checked-in fallback for a reliable demo
└── PublicMarketProvider      # only if terms permit stable delayed daily access
```

**Hour 0.5–1.5 gate:** Dev A must prove that one source returns enough clean history for at least 12 of the 15 symbols. If not, switch immediately to a pre-generated CSV snapshot. The source attribution and limitations must appear in the README and app footer.

### Corporate actions

- Prefer an adjusted close for returns and labels.
- Keep the displayed OHLC values clearly identified.
- If only raw closes are available, document that bonus shares/dividends may distort some historical returns and reduce the backtest date range.
- Do not spend more than 30 minutes building a custom adjustment system during the hackathon.

---

## 6. API Contract

All endpoints use `/api/v1`. Dates are ISO `YYYY-MM-DD`. Errors use one envelope:

```json
{
  "error": {
    "code": "invalid_symbol",
    "message": "Unknown or inactive symbol: XYZ",
    "request_id": "..."
  }
}
```

### 6.1 Health

**Method/path:** `GET /api/v1/health`

**Request:** No body.

**Response:**

```json
{
  "status": "ok",
  "data_as_of": "2026-02-20",
  "model_version": "psx-logreg-1d-20260220",
  "database": "ok"
}
```

### 6.2 Available stocks

**Method/path:** `GET /api/v1/stocks`

**Request:** Optional `?active=true`.

**Response:**

```json
{
  "stocks": [
    {
      "symbol": "OGDC",
      "name": "Oil and Gas Development Corporation",
      "exchange": "PSX",
      "currency": "PKR",
      "is_active": true
    }
  ]
}
```

### 6.3 Price history for charts

**Method/path:** `GET /api/v1/stocks/{symbol}/prices`

**Query parameters:**

| Name | Required | Values | Meaning |
|---|---:|---|---|
| `range` | No | `1m`, `3m`, `6m`, `1y` | Calendar lookback; default `3m` |
| `include_ma` | No | `true`, `false` | Include SMA20/SMA50; default `true` |
| `include_signals` | No | `true`, `false` | Include resolved/pending arrows; default `true` |

**Example request:**

```http
GET /api/v1/stocks/OGDC/prices?range=6m&include_ma=true&include_signals=true
```

**Response:**

```json
{
  "symbol": "OGDC",
  "name": "Oil and Gas Development Corporation",
  "currency": "PKR",
  "range": "6m",
  "data_as_of": "2026-02-20",
  "candles": [
    {
      "date": "2026-02-19",
      "open": 118.2,
      "high": 119.7,
      "low": 117.9,
      "close": 119.1,
      "volume": 18420000
    }
  ],
  "indicators": {
    "sma_20": [{ "date": "2026-02-19", "value": 116.4 }],
    "sma_50": [{ "date": "2026-02-19", "value": 113.9 }]
  },
  "signals": [
    {
      "id": "sig_20260219_OGDC_1d",
      "signal_date": "2026-02-19",
      "horizon": "1d",
      "direction": "up",
      "probability_up": 0.63,
      "resolved": true,
      "outcome": "up",
      "was_correct": true
    }
  ]
}
```

Contract rules:

- Arrays are ascending by date.
- Empty indicators/signals return `[]`, not `null`.
- Prices and probabilities are JSON numbers; the UI formats them for display.
- The endpoint does not expose rows after `data_as_of`.

### 6.4 Current signals for selected stocks

**Method/path:** `POST /api/v1/signals/query`

**Request:**

```json
{
  "symbols": ["OGDC", "HBL", "LUCK"],
  "horizon": "1d"
}
```

**Response:**

```json
{
  "as_of": "2026-02-20",
  "model_version": "psx-logreg-1d-20260220",
  "horizon": "1d",
  "signals": [
    {
      "symbol": "OGDC",
      "signal_date": "2026-02-20",
      "horizon": "1d",
      "direction": "up",
      "display_direction": "likely UP",
      "probability_up": 0.63,
      "probability_down": 0.37,
      "confidence_pct": 63,
      "status": "new",
      "past_hit_rate": 0.58,
      "past_signal_count": 42,
      "calibration": {
        "brier_score": 0.214,
        "ece": 0.086,
        "reliability": "good"
      }
    }
  ],
  "disclaimer": "AI estimate for education, not financial advice."
}
```

Contract rules:

- Validate 1–20 symbols, uppercase them, remove duplicates, and reject unknown symbols.
- Return signals only for requested symbols.
- `past_hit_rate` and `past_signal_count` use resolved out-of-sample walk-forward signals for the same symbol and horizon.
- If fewer than 30 resolved signals exist, return `past_hit_rate: null` and `past_signal_count: <actual count>`.
- Never return training accuracy as the product’s reliability figure.

### 6.5 Historical signal track record

**Method/path:** `GET /api/v1/signals/{symbol}/history`

**Query:** `?horizon=1d&limit=100`

**Response:**

```json
{
  "symbol": "OGDC",
  "horizon": "1d",
  "signals": [
    {
      "signal_date": "2026-02-19",
      "direction": "up",
      "probability_up": 0.63,
      "resolved": true,
      "outcome": "up",
      "was_correct": true
    }
  ]
}
```

### 6.6 Reliability and calibration metrics

**Method/path:** `GET /api/v1/signals/{symbol}/reliability`

**Query:** `?horizon=1d`

**Response:**

```json
{
  "symbol": "OGDC",
  "horizon": "1d",
  "sample_size": 42,
  "hit_rate": 0.58,
  "baseline_accuracy": 0.51,
  "brier_score": 0.214,
  "log_loss": 0.67,
  "ece": 0.086,
  "reliability": "good",
  "calibration_bins": [
    {
      "range": [0.5, 0.6],
      "mean_predicted_probability": 0.55,
      "observed_up_rate": 0.53,
      "count": 20
    }
  ]
}
```

Reliability presentation rule:

- `insufficient`: fewer than 30 resolved out-of-sample signals.
- `good`: ECE at or below 0.10.
- `fair`: ECE above 0.10 and at or below 0.20.
- `weak`: ECE above 0.20.

These are presentation thresholds, not proof that the model is profitable.

### 6.7 No public data-refresh endpoint

Data refresh and model training run as local scripts. A public refresh endpoint could trigger expensive work and has no authentication in this MVP. If judges require a refresh button, add it only behind a local-only command or a protected scheduled job.

---

## 7. Model Design

### 7.1 Target label

For a row ending at trading day `t` and horizon `h`:

```text
y(t, h) = 1  if adjusted_close(t+h) / adjusted_close(t) - 1 > 0
          0  if adjusted_close(t+h) / adjusted_close(t) - 1 < 0
```

- `h = 1` trading day is the default.
- `h = 5` trading days is optional.
- Exact zero-return rows should be excluded or handled by a documented tie rule; do not silently decide them after seeing results.

The signal date is `t`. The outcome is known only after `t+h`, so the chart must not color a signal green/red until that future row exists.

### 7.2 Features

Every feature for date `t` may use only data available at the close of `t`.

| Feature | Example calculation | Purpose |
|---|---|---|
| 1/5/10/20-day returns | `close[t] / close[t-n] - 1` | Short-term momentum |
| Price vs SMA5/20/50 | `close[t] / SMA_n[t] - 1` | Trend position |
| SMA5 vs SMA20 and SMA20 vs SMA50 | ratio minus one | Trend structure |
| RSI(14) | Wilder or documented smoothing | Momentum/overbought state |
| Volume change | `volume[t] / mean(volume[t-20:t]) - 1` | Participation |
| Volume z-score | 20-day standardized volume | Unusual activity |
| 20-day realized volatility | standard deviation of daily log returns | Risk regime |
| ATR(14) / close | optional | Gap/range risk |
| Symbol category | one-hot ticker | Different baseline behavior by stock |

Keep the first model simple. A regularized logistic regression with standardized numeric features and one-hot symbol is fast, reproducible, interpretable, and easier to calibrate than a large tree ensemble.

### 7.3 Time-based split

Split by **unique trading dates**, not by shuffled rows.

Recommended initial split after the dataset is known:

1. **Train:** earliest 60% of trading dates.
2. **Calibration:** next 20% of dates.
3. **Final test:** newest 20% of dates.

Required ordering:

```text
max(train_date) < min(calibration_date) < min(test_date)
```

All scalers, encoders, feature-selection choices, and model hyperparameters are fitted using training data only. The calibration block is used only for probability calibration. The final test block is opened once for the final evaluation.

### 7.4 Walk-forward backtest

To create the arrows shown to users:

1. Start with an initial training window.
2. Train on all dates before the forecast window.
3. Predict every eligible symbol for the next block, for example 20 trading days.
4. Move the cutoff forward and retrain.
5. Store each prediction with its model/fold ID.
6. Resolve it only after its future close becomes available.

This produces a genuine historical track record rather than in-sample fitted predictions.

### 7.5 Probability calibration

Use sigmoid (Platt) calibration as the MVP because it is stable with moderate sample sizes.

- Fit the base model on the training block.
- Fit the calibrator using only the later calibration block.
- Apply the calibrated probability to the final test and walk-forward predictions.
- If using scikit-learn’s calibration API, pin a supported version and verify whether the API uses a frozen/prefit estimator.

### 7.6 Metrics

Report at minimum:

- **Accuracy:** fraction of resolved directional signals correct.
- **Balanced accuracy:** protects against an imbalanced up/down sample.
- **Brier score:** mean squared error between predicted probability and binary outcome; lower is better.
- **Log loss:** penalizes confident wrong probabilities.
- **ECE (expected calibration error):** compares mean predicted probability with observed up-rate across probability bins.
- **Calibration curve:** predicted probability versus observed up-rate.
- **Baseline accuracy:** majority-class or market-direction baseline.
- **Sample size:** number of resolved out-of-sample signals.

Do not report only accuracy. A model can have a 60% hit rate while its 90% probability signals are wrong most of the time.

### 7.7 Per-symbol reliability

The UI’s “past accuracy of similar signals” means:

- Same symbol.
- Same horizon.
- Resolved walk-forward predictions only.
- Never the fitted training accuracy.

If there are fewer than 30 resolved signals, show the sample count and “not enough history” rather than a prominent percentage.

### 7.8 Leakage-prevention tests

Automate these checks:

- No row has a feature date later than its label origin date.
- Scaler/encoder is fitted only on training rows.
- Calibration rows occur after all training rows.
- Test rows occur after all calibration rows.
- Feature code can be tested with a deliberately shifted future row; the current row’s features must not change.
- Walk-forward fold predictions are stored with fold boundaries.
- Final test metrics are not used to tune the displayed direction threshold.

### 7.9 Direction rule

- `probability_up >= 0.55`: “likely UP”.
- `probability_up <= 0.45`: “likely DOWN”.
- Between `0.45` and `0.55`: “no clear direction”.

This avoids forcing a low-information UP/DOWN call. The threshold is fixed before the final test evaluation.

---

## 8. Frontend and Chart Design

### 8.1 Screen layout

1. **Header**
   - Product name.
   - Data status: “Delayed daily data as of YYYY-MM-DD”.
   - Persistent disclaimer.

2. **Watchlist panel**
   - Search/filter for available stocks.
   - Add/remove controls.
   - Selected stock tabs or cards.
   - Minimum one and maximum 20 symbols.

3. **Selected-stock workspace**
   - Stock name/symbol.
   - Current signal summary.
   - Chart toolbar: `1M`, `3M`, `6M`, `1Y`.
   - Candlestick/line toggle only if candlesticks already work reliably.

4. **Price chart**
   - Candlestick series preferred; line series is the fallback.
   - SMA20 and SMA50 optional line overlays.
   - Volume histogram in a separate lower pane or clearly separated price scale.

5. **Reliability panel**
   - Recharts probability history.
   - Recharts calibration chart or a simple accuracy-by-bin chart.
   - Hit rate, sample count, Brier score, ECE, and baseline.

6. **Footer**
   - Data source and delay.
   - Model version.
   - Full disclaimer.

### 8.2 Signal arrows

For each historical signal:

- Place the marker at the **signal date** `t`, not the future outcome date.
- Use an up arrow for an UP signal and a down arrow for a DOWN signal.
- Green marker: the resolved outcome agreed with the signal.
- Red marker: the resolved outcome disagreed.
- Gray or hollow marker: unresolved/pending signal.
- Add a short label such as `63%` only if markers remain readable.
- If both green/red color and arrow direction are used, users can distinguish predicted direction from correctness.

Use the current Lightweight Charts marker API supported by the pinned package version. Do not copy old v4 examples blindly.

### 8.3 API-to-chart transformation

```text
FastAPI candles[]
  -> sort by date
  -> map to { time, open, high, low, close }

FastAPI volume[]
  -> map to { time, value, color }

FastAPI indicators.sma_20[]
  -> map to { time, value }

FastAPI signals[]
  -> map to {
       time: signal_date,
       position: aboveBar | belowBar,
       shape: arrowUp | arrowDown,
       color: green | red | gray,
       text: "63%"
     }
```

Use date strings or business-day timestamps consistently. Do not convert a PSX date to UTC midnight and accidentally shift it to the previous day.

### 8.4 Range behavior

- `1M`: calendar month ending at the latest completed trading day.
- `3M`: three calendar months.
- `6M`: six calendar months.
- `1Y`: one calendar year.

The backend returns the requested date window. The chart may still support zoom/pan, but the range buttons must clearly change the visible dataset.

### 8.5 Recharts panels

**Probability history**

- X-axis: signal date.
- Y-axis: probability of UP, 0–100%.
- Reference line at 50%.
- Tooltip: date, probability, predicted direction, resolved outcome.

**Calibration/reliability**

- X-axis: mean predicted probability in each bin.
- Y-axis: observed UP rate.
- Add the ideal diagonal `y = x`.
- Bin count is included in the tooltip.
- Do not chart a reliability label as if it were a performance guarantee.

### 8.6 Signal pop-up behavior

- Trigger once after a watchlist query succeeds.
- If one stock is selected, show that stock’s signal.
- If several stocks are selected, show a ranked summary with the strongest signal first and allow “view all.”
- Do not show a modal for every selected stock automatically.
- Include a dismiss button and keyboard-accessible close behavior.
- Show “AI estimate for education, not financial advice.” inside the modal, not only in the page footer.

**Required example:**

> OGDC: likely UP, probability 63%. Past accuracy of similar signals: 58% (42 resolved out-of-sample signals).  
> AI estimate for education, not financial advice.

**Low-history example:**

> OGDC: likely UP, probability 63%. Past accuracy: not enough resolved signals yet (8).  
> AI estimate for education, not financial advice.

### 8.7 State and error handling

- Store the watchlist in `localStorage`; no account is required.
- Show a skeleton/loading state while price and signal requests run.
- If prices load but signals fail, keep the chart usable and show a clear “signal unavailable” message.
- If the backend is unavailable, show a retry button; do not leave an empty screen.
- Never display a stale signal without its `as_of` date.

---

## 9. Hour-by-Hour Parallel Plan

Assume a 30-minute lunch/snack break is taken around hour 5.5–6. Keep integration checkpoints as hard gates.

| Time | Dev A — Data and ML | Dev B — Frontend, charts, API | Integration/output |
|---|---|---|---|
| 0:00–0:30 | Confirm stock universe; test one delayed daily source for 3 symbols; identify corporate-action limitations. | Create `apps/web` and `apps/api` skeletons; draft OpenAPI shapes for stocks, prices, and signals. | **Gate 0:** agree on symbols, source strategy, JSON field names, and disclaimer placement. |
| 0:30–1:30 | Build provider adapter; fetch and cache one symbol; define SQLite schema and data-quality checks. | Build Tailwind shell, watchlist UI, stock API route, and a mock price chart. | **Gate 1:** mock `/stocks` and `/prices/{symbol}` responses render in the chart. |
| 1:30–2:00 | Extend ingestion to all candidate symbols; report missing/bad symbols. | Implement watchlist add/remove, 10–20 validation, localStorage persistence, and stock tabs. | Demo the watchlist flow using mocked or real stock names. |
| 2:00–3:00 | Normalize data; validate OHLCV; implement feature and label functions with warm-up handling. | Implement real price-history endpoint, range slicing, volume, and frontend data adapter. | **Gate 2:** real candles and volume appear for at least 12 symbols. |
| 3:00–3:30 | Write feature/label unit tests; verify no future data affects a row. | Implement SMA20/SMA50 overlays and 1M/3M/6M/1Y buttons. | Review one real chart at all four ranges. |
| 3:30–4:30 | Build chronological train/calibration/test split; train baseline logistic regression; save metrics. | Implement `POST /signals/query`, signal schemas, and mock signal dialog. | **Gate 3:** API returns one valid signal response for selected symbols only. |
| 4:30–5:00 | Calibrate probabilities on the calibration block only. | Connect real signal endpoint to pop-up; add “not enough history” case. | **Gate 4:** real pop-up shows direction, probability, history count, and disclaimer. |
| 5:00–5:30 | Implement walk-forward backtest; store resolved signal rows. | Implement signal-history endpoint and map arrows to the price chart. | **Gate 5:** chart shows green/red/gray historical markers. |
| 5:30–6:00 | **Break.** | **Break.** | Preserve working commits/notes; no scope changes during break. |
| 6:00–7:00 | Calculate hit rate, Brier, log loss, ECE, baseline, calibration bins, per-symbol metrics. | Add Recharts probability/calibration panels; signal/reliability summary cards. | **Gate 6:** user sees probability plus factual reliability metrics. |
| 7:00–7:30 | Add leakage tests; validate reproducibility from a clean run; fix only critical ML issues. | Responsive layout, loading/error states, keyboard close, contrast, global disclaimer audit. | Run the complete selected-stock flow on desktop and mobile widths. |
| 7:30–8:00 | Write data/model README notes and output artifact manifest. | Write API/frontend setup notes; remove placeholder copy. | **Scope freeze:** only blocker fixes. Optional blockchain is still allowed only if all core gates are green. |
| 8:00–9:00 | Add API-side integration tests for ML/service boundaries; support seed script and deployed DB. | Add frontend component/E2E smoke tests; fix the highest-impact UI/API bugs. | End-to-end test: select → chart → signal → arrows → reliability. |
| 9:00–9:30 | Prepare one-command local verification and deployment seed data. | Deploy frontend/backend to free-tier hosts; configure CORS and environment values. | **Gate 7:** deployed URL passes smoke test with real demo data. |
| 9:30–10:00 | Verify metrics/artifacts match local output; prepare answers on model limits. | Rehearse demo, capture fallback screenshots, finalize README/disclaimer, monitor deployment. | **Gate 8:** demo runs in under 3 minutes; second developer can run locally from README. |

### Integration rules

- Dev B uses fixture responses from hour 0.5 and does not wait for Dev A.
- Dev A publishes one sample SQLite database and a stable artifact path by hour 5.
- At every gate, both developers run the flow on the same machine and record what worked.
- Any change to the API shape is made in `contracts/openapi.json` first and communicated immediately.
- After hour 7:30, do not add new features unless a judge-facing requirement is broken.

---

## 10. Testing Strategy

### Backend

- Unit tests for date handling, feature calculations, labels, ECE, and Brier score.
- Leakage tests for chronological splits.
- Provider tests using a small fixed CSV fixture.
- API integration tests for all documented endpoints.
- Unknown symbol, empty result, and invalid horizon tests.
- Test that a signal query returns only requested symbols.
- Test that insufficient history returns `null` hit rate rather than a misleading value.

### Frontend

- Watchlist add/remove and 20-symbol limit.
- Range-button behavior.
- Chart transformation from API fixture to marker objects.
- Pop-up exact wording and disclaimer.
- Loading, API error, and partial-success states.
- Keyboard dismissal and visible focus.
- Responsive layout at 375px, 768px, and desktop widths.

### End-to-end

1. Load app.
2. Select OGDC, HBL, and LUCK.
3. Confirm one stock tab/chart opens.
4. Change from 1M to 1Y.
5. Confirm the signal pop-up appears with disclaimer.
6. Confirm arrows, hit rate, sample count, and calibration are visible.
7. Confirm only selected symbols appear in the signal summary.

### Mandatory content audit

Search the entire UI for risky wording. Allowed: “signal”, “likely up/down”, “historical hit rate”, “calibration”. Forbidden: “guaranteed”, “risk-free”, “will profit”, “sure win”, “buy now”, or similar profit claims.

---

## 11. Risks and Fallback Plans

| Risk | Likelihood | Impact | Early detection | Fallback |
|---|---|---|---|---|
| Free PSX daily data is unavailable, unstable, or restricted | High | Critical | By hour 1.5 | Use a legally obtained, checked-in CSV snapshot for the fixed universe; make ingestion a local script and document the source/date. |
| Symbols have too little history or inconsistent rows | Medium | High | During ingestion | Replace bad symbols; reduce research universe to 10–12 verified symbols. |
| Corporate actions distort returns/labels | Medium | High | Price jump audit | Use adjusted close; otherwise restrict dates and disclose limitation. |
| Model has no useful out-of-sample skill | High | High | Train/calibration/test report | Show the honest baseline and experimental result; use majority baseline for calibration. Never tune on the final test to manufacture an improvement. |
| Per-symbol sample size is too small | High | Medium | Signal count query | Show “not enough history (n)” and pooled calibration; do not show a prominent hit-rate percentage. |
| Probability is poorly calibrated | Medium | High | ECE/Brier on untouched test | Apply sigmoid calibration; if still poor, display wide uncertainty and lower the confidence/no-clear-direction band. |
| API/frontend schema drift | Medium | High | First integration | Use OpenAPI file and fixture-based contract tests before each gate. |
| SQLite is ephemeral on free hosting | High | Medium | Deployment test | Pre-generate and seed the database during build/startup; keep raw refresh local. |
| Frontend chart work takes too long | Medium | High | At 3-hour gate | Use line chart first, then volume, then MA overlays, then markers. |
| Historical arrows are accidentally in-sample | Medium | Critical | Backtest review | Store fold ID and train cutoff for every arrow; reject rows without those fields. |
| Optional blockchain distracts from core app | High | High | Any blockchain task before hour 7:30 | Cut blockchain completely; it is optional, not a judging requirement. |
| Free-tier deployment sleeps or rate-limits | Medium | Medium | Smoke test | Cache responses, show data-as-of date, and keep a recorded fallback demo video/screenshots. |
| Disclaimer missing from one page/modal | Medium | High | Automated/manual content audit | Put it in the root layout and modal; add a UI test that searches for the exact phrase. |
| Team overrun | High | High | Hour 7 scope review | Apply the cut list below immediately. |

---

## 12. Cut List — Drop in This Order

1. **Avalanche Fuji/Solidity** — optional and adds no core predictive value.
2. **Next-week prediction horizon** — keep next-day only.
3. **Candlestick toggle** — use one chart type reliably.
4. **SMA50** — keep only one moving average, then remove both if needed.
5. **Calibration Recharts panel** — keep numeric ECE/Brier values in a card.
6. **Probability Recharts history** — keep the latest probability and numeric history table.
7. **Market-wide ticker search** — show the fixed list with simple checkboxes.
8. **Responsive/mobile perfection** — keep a usable mobile layout, but polish desktop first.
9. **Number of stocks** — reduce from 15 to the best 10–12 with reliable history.
10. **One-year range** — if it causes slow or broken charts, retain 1M/3M/6M.
11. **Candlestick chart** — use a price line if OHLC mapping becomes a time sink.
12. **Watchlist persistence** — keep state in memory for the demo if `localStorage` blocks delivery.

Do not cut:

- Date-based splits and leakage tests.
- Selected-symbol-only API behavior.
- Historical out-of-sample arrows.
- Probability plus sample size.
- Exact disclaimer on every page and modal.
- Honest fallback when history is insufficient.

---

## 13. Three-Minute Demo Script for Judges

### 0:00–0:30 — Problem and scope

> “We built a delayed-data PSX research tool for a fixed watchlist. It produces educational daily signals, shows the probability, and—most importantly—lets users inspect the signal’s historical out-of-sample track record. It never promises profit.”

Point to the persistent disclaimer and delayed-data date.

### 0:30–1:15 — Watchlist and chart

1. Select OGDC, HBL, and LUCK from the stock picker.
2. Open OGDC.
3. Switch from 1M to 6M and 1Y.
4. Show candles/price line, volume, and one moving average.
5. Point out that the chart ends at the latest completed trading day.

### 1:15–2:15 — Signal and reliability

1. Trigger the signal summary.
2. Read the strongest signal aloud, for example:  
   > “OGDC: likely UP, probability 63%. Past accuracy of similar signals: 58% from 42 resolved out-of-sample signals.”
3. Show the disclaimer inside the pop-up.
4. Show Brier score, ECE, sample size, and baseline accuracy.
5. Explain that “not enough history” is shown instead of a percentage when the sample is small.

### 2:15–2:45 — Track record and leakage protection

1. Show green and red arrows on the OGDC chart.
2. Explain that arrows use walk-forward predictions, not fitted training predictions.
3. State that train, calibration, and test periods are chronological.
4. Briefly mention the baseline comparison.

### 2:45–3:00 — Close

> “The app makes uncertainty visible instead of hiding it. The model is experimental, the data is delayed, and this is an AI estimate for education, not financial advice.”

If blockchain is complete, spend at most 10 seconds showing the daily prediction hash on Avalanche Fuji. If not complete, do not mention it.

---

## 14. Definition of Done

- [ ] At least 10 verified PSX symbols have clean delayed daily history.
- [ ] User can select 1–20 stocks and persist the watchlist.
- [ ] Real price chart works for every range button.
- [ ] Volume and at least one moving average are visible.
- [ ] Backend returns signals only for selected symbols.
- [ ] Signal response contains probability, model version, date, and disclaimer.
- [ ] Model uses chronological train/calibration/test blocks.
- [ ] Historical arrows are generated by walk-forward backtesting.
- [ ] Green/red/pending marker behavior is correct.
- [ ] Reliability includes hit rate, sample count, Brier, ECE, and baseline.
- [ ] Low-sample symbols do not show a misleading hit-rate percentage.
- [ ] Exact disclaimer appears on every page and inside the signal modal.
- [ ] No profit guarantee or trade recommendation appears anywhere.
- [ ] Local setup works from a clean checkout using README instructions.
- [ ] Deployed demo passes a smoke test, or a recorded fallback demo is ready.
- [ ] README documents data source, data cutoff, model design, limitations, and free-tier deployment.

---

## 15. Decisions to Confirm Before Implementation

These do not block planning, but the team should answer them in the first 15 minutes:

1. Which delayed PSX source is legally and technically usable? If none is confirmed, use the CSV snapshot fallback.
2. Is next-day the only required horizon? Recommendation: yes; add next-week only if all gates are green by hour 7:30.
3. Which 10–15 symbols have the cleanest history and acceptable corporate-action treatment?
4. Is the blockchain demo valuable to the judges? Recommendation: no unless the complete core flow is finished by hour 7:30.
5. Which free hosting combination will the team use? Recommendation: frontend on a free static host, backend on a free Python service, with a pre-seeded SQLite snapshot.
