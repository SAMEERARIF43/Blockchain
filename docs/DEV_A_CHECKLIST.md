# Dev A Checklist — Data and ML

**Owner:** Data pipeline, SQLite, ML model, backtesting, and metrics  
**Project:** PSX Signal Lab  
**Requirement:** Never promise profit; use “signal” / “likely up/down”; delayed daily data only; time-based splits only.

---

## A1. Setup

- [ ] Environment ready: Python, pip/uv, virtual environment, FastAPI dependencies pinned
- [ ] SQLite driver available and schema script created
- [ ] Git branch created for data/ML work
- [ ] Notebook/script scratchpad separated from source code
- [ ] Sample fallback CSV created for the fixed watchlist (in case live provider fails)
- [ ] `.gitignore` excludes `data/raw/`, `data/processed/`, and `*.db` by default
- [ ] Fixture CSV committed for frontend contract tests

## A2. Data ingestion and quality

- [ ] Provider adapter interface created (same call signature for real source and CSV fallback)
- [ ] Fixed watchlist defined: approximately 15 PSX symbols
- [ ] Daily OHLCV downloaded for all candidate symbols
- [ ] Source, retrieval time, and delay documented in README
- [ ] Trade date parsed as calendar date; no accidental UTC shift
- [ ] Duplicate `(symbol, trade_date)` rows rejected
- [ ] `low <= close <= high` and `low <= open <= high` validated
- [ ] Volume validated as non-negative
- [ ] Missing dates treated as non-trading days; no forward filling
- [ ] At least 250 usable trading rows per demo symbol verified
- [ ] At least 12–15 verified symbols identified before hour 1.5
- [ ] Raw response saved and normalized rows stored in SQLite
- [ ] Data-quality report produced per symbol
- [ ] Bad symbols removed/replaced before hour 1.5
- [ ] Seed script created so Dev B can run offline with demo data

## A3. Model pipeline

- [ ] Chronological train/calibration/test split defined
- [ ] Split verified: `max(train_date) < min(calibration_date) < min(test_date)`
- [ ] Final test block held out until final evaluation
- [ ] Feature list finalized: returns, SMA ratios, RSI(14), volume change, volume z-score, 20-day volatility
- [ ] Features use only data available at close of date `t` (no leakage)
- [ ] Target label defined: `close[t+h] / close[t] - 1 > 0`, default `h = 1`
- [ ] Zero-return tie rule documented
- [ ] Symbol one-hot encoding added if needed
- [ ] Baseline model trained: regularized logistic regression with standardized numeric features
- [ ] Scaler/encoder fitted on training data only
- [ ] Model artifact saved with version and feature list

## A4. Calibration

- [ ] Calibration block used only for probability calibration, not model training
- [ ] Sigmoid calibration fitted on calibration block
- [ ] Calibrated probabilities applied to final test and walk-forward predictions
- [ ] Calibration metadata saved: version, block dates, sample size

## A5. Backtesting and track record

- [ ] Walk-forward backtest implemented with date-cutoff metadata
- [ ] Historical signals stored with `signal_date`, horizon, direction, probability, model/fold ID
- [ ] Signals resolved only after future close `t+h` exists
- [ ] Arrow correctness determined after resolution: green = correct, red = wrong
- [ ] Pending signals shown separately until resolved
- [ ] Final test predictions never used to tune threshold or features

## A6. Metrics

- [ ] Hit rate / accuracy computed on resolved out-of-sample signals
- [ ] Balanced accuracy computed
- [ ] Brier score computed
- [ ] Log loss computed
- [ ] ECE computed and reliability bins created
- [ ] Baseline accuracy computed (majority class or prior up-rate)
- [ ] Per-symbol hit rate computed from resolved same-symbol signals only
- [ ] Rule defined for sample size < 30: show count + “not enough history”
- [ ] Metrics saved to SQLite/JSON with model version
- [ ] Metrics displayed to Dev B through reliable JSON response fields

## A7. Leakage prevention

- [ ] Unit test: no feature date after its label origin date
- [ ] Unit test: scaler/encoder fitted only on training rows
- [ ] Unit test: calibration rows occur after all training rows
- [ ] Unit test: test rows occur after all calibration rows
- [ ] Unit test: shifted future row does not change current-row features
- [ ] Walk-forward fold boundaries validated
- [ ] Final test metrics not used to tune displayed direction threshold

## A8. API-facing ML contract

- [ ] Signal query input validated: 1–20 symbols, uppercase, deduplicated
- [ ] Unknown symbols rejected
- [ ] Only requested symbols returned
- [ ] Response fields: `direction`, `probability_up`, `model_version`, `signal_date`, `as_of`, `past_hit_rate`, `past_signal_count`, `calibration`
- [ ] `past_hit_rate: null` when resolved signals < 30
- [ ] Direction thresholds fixed before final test: `>= 0.55` likely UP, `<= 0.45` likely DOWN, else no clear direction

## A9. Testing

- [ ] Feature/label unit tests pass
- [ ] Date-handling unit tests pass
- [ ] ECE/Brier/log-loss unit tests pass
- [ ] Leakage tests pass
- [ ] Provider tests pass against fixture CSV
- [ ] Backtest reproducibility verified from clean checkout
- [ ] Clean-checkout run completed before hour 7:30

## A10. Demo readiness

- [ ] Pre-seeded SQLite database available for Dev B deployment
- [ ] `data_as_of` date documented in README
- [ ] Model limitations documented honestly in README
- [ ] Answers prepared for “is this profitable?” — no; it is an AI estimate for education
- [ ] Local verification one-command script ready
- [ ] One-command database seed verified by Dev B
