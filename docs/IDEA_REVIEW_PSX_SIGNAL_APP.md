# Idea Review — PSX Signal Lab

**Purpose:** Review the PSX stock signal web app idea before implementation.  
**Verdict:** Buildable in 10 hours by two developers **if** scope is kept tight, data is delayed and offline-ready, and the team avoids blockchain until the core flow is green.

---

## What is good about the idea

- **Clear user flow:** select stocks → see chart → see signal → see track record.
- **Realistic stack:** Next.js, Tailwind, TradingView Lightweight Charts, Recharts, FastAPI, scikit-learn, SQLite.
- **Honest framing:** probability plus backtested hit rate, explicit disclaimer, no profit promise.
- **Time-boxed:** 10 hours is enough for an MVP with a fixed watchlist and pre-generated database.
- **Optional blockchain:** correctly isolated; it does not block the demo.

---

## Risks that could kill the demo

| Risk | Why it matters | Recommended guardrail |
|---|---|---|
| Delayed PSX data unavailable or restricted | The whole app depends on historical daily prices | Test a source in hour 0–1.5; keep a checked-in CSV snapshot ready |
| Too few verified symbols | 15 symbols may not all have clean history | Reduce to 10–12 verified symbols immediately |
| Corporate-action distortion | Bonus/dividend gaps distort returns and labels | Use adjusted close or restrict dates; disclose limitation |
| Overfitting / fake track record | Random train/test split would manufacture false confidence | Strict chronological train/calibration/test split enforced |
| Insufficient resolved signals per stock | Hit rate percentage would be misleading if n is tiny | Show count + “not enough history” when n < 30 |
| Probability poorly calibrated | Users may treat 63% as reliable when it is not | Report Brier/ECE, show baseline, avoid overconfident wording |
| Scope creep | Blockchain, next-week forecast, candlestick toggles, etc. | Freeze scope after hour 7:30; optional blockchain last |
| Wording violations | Promising profit would fail the demo and is irresponsible | Exact disclaimer on every page; audit wording before demo |

---

## Honest assessment of the ML claim

A daily directional signal model on 10–15 PSX stocks is very unlikely to produce tradable alpha in a hackathon. The honest value proposition is:

- A research tool that shows delay, uncertainty, and historical track record.
- A demonstration of chronological ML validation and calibration.
- An educational UI where “likely up/down” means a model estimate, not a recommendation.

Judges should be told explicitly that the model is experimental and that the backtest is not proof of future performance.

---

## Required wording

Allowed:
- “signal”, “likely up/down”, “historical hit rate”, “calibration”, “probability”, “AI estimate”

Not allowed anywhere in UI, README, or demo:
- “guaranteed”, “risk-free”, “will profit”, “sure win”, “buy now”, “investment advice”, “trade recommendation”

Exact disclaimer required on every page and every signal pop-up:
> AI estimate for education, not financial advice.

---

## Decision

Proceed to implementation only after confirming:

1. One delayed daily data source works for at least 12–15 symbols **or** a checked-in CSV snapshot is ready.
2. Chronological split and leakage prevention are accepted by both developers.
3. Blockchain is explicitly optional and will not be started before hour 7:30.
4. Free hosting plan is selected before hour 9.

If any of these four items cannot be confirmed, reduce scope further or extend the data fallback plan before writing app code.
