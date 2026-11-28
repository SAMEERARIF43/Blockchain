"""Generate reproducible fixture data for PSX Signal Lab (Chunk 2).

Dev A will replace this with a real SQLite ingestion pipeline.
The fixtures use a fixed random seed so they are reproducible across runs.
"""

import json
import random
from datetime import date, timedelta
from pathlib import Path

FIXTURE_DIR = Path(__file__).resolve().parent.parent / "fixtures"
RANDOM_SEED = 42

# 15 PSX symbols with name and sector
STOCKS = [
    {"symbol": "OGDC", "name": "Oil and Gas Development Corporation", "sector": "Oil & Gas"},
    {"symbol": "HBL", "name": "Habib Bank Limited", "sector": "Banking"},
    {"symbol": "LUCK", "name": "Lucky Cement Limited", "sector": "Cement"},
    {"symbol": "ENGRO", "name": "Engro Corporation", "sector": "Fertilizer"},
    {"symbol": "PSO", "name": "Pakistan State Oil", "sector": "Oil & Gas"},
    {"symbol": "HUBC", "name": "Hub Power Company", "sector": "Power"},
    {"symbol": "MCB", "name": "MCB Bank Limited", "sector": "Banking"},
    {"symbol": "BAFL", "name": "Bank Alfalah Limited", "sector": "Banking"},
    {"symbol": "NBP", "name": "National Bank of Pakistan", "sector": "Banking"},
    {"symbol": "FBL", "name": "Fauji Fertilizer Company", "sector": "Fertilizer"},
    {"symbol": "BOP", "name": "Bank of Punjab", "sector": "Banking"},
    {"symbol": "KAPCO", "name": "Kot Addu Power Company", "sector": "Power"},
    {"symbol": "DGKC", "name": "D.G. Khan Cement", "sector": "Cement"},
    {"symbol": "SNGP", "name": "Sui Northern Gas Pipelines", "sector": "Oil & Gas"},
    {"symbol": "PPL", "name": "Pakistan Petroleum Limited", "sector": "Oil & Gas"},
]

DATA_AS_OF = "2026-01-28"
MODEL_VERSION = "psx-logreg-1d-20260128"

# Base price per symbol (roughly realistic PSX levels in PKR)
BASE_PRICES = {
    "OGDC": 175.0, "HBL": 130.0, "LUCK": 650.0, "ENGRO": 300.0, "PSO": 240.0,
    "HUBC": 160.0, "MCB": 210.0, "BAFL": 55.0, "NBP": 45.0, "FBL": 95.0,
    "BOP": 12.0, "KAPCO": 30.0, "DGKC": 110.0, "SNGP": 40.0, "PPL": 85.0,
}

RNG = random.Random(RANDOM_SEED)


def generate_trading_days(count: int, end_date_str: str):
    """Generate `count` trading days ending on end_date_str, skipping weekends."""
    end = date.fromisoformat(end_date_str)
    days = []
    d = end
    while len(days) < count:
        if d.weekday() < 5:  # Mon-Fri
            days.append(d)
        d -= timedelta(days=1)
    days.sort()
    return [d.isoformat() for d in days]


def generate_prices(symbol: str, count: int = 250):
    """Generate realistic random-walk daily candles for a symbol."""
    base = BASE_PRICES[symbol]
    dates = generate_trading_days(count, DATA_AS_OF)
    candles = []
    price = base
    for i, ds in enumerate(dates):
        # Daily return ~ +/- 2%
        daily_return = RNG.gauss(0, 0.02)
        close = price * (1 + daily_return)
        open_price = price
        # Intraday range
        high = max(open_price, close) * (1 + abs(RNG.gauss(0, 0.005)))
        low = min(open_price, close) * (1 - abs(RNG.gauss(0, 0.005)))
        volume = int(RNG.uniform(500_000, 5_000_000))

        # SMA20: simple average of last 20 closes (or all available)
        prev_closes = [c["close"] for c in candles[-19:]]
        sma20 = sum(prev_closes + [close]) / len(prev_closes + [close])

        candles.append({
            "date": ds,
            "open": round(open_price, 2),
            "high": round(high, 2),
            "low": round(low, 2),
            "close": round(close, 2),
            "volume": volume,
            "sma20": round(sma20, 2),
        })
        price = close
    return candles


def generate_signals():
    """Generate current + historical signals for OGDC, HBL, LUCK."""
    symbols = ["OGDC", "HBL", "LUCK"]
    dates = generate_trading_days(60, DATA_AS_OF)

    current_signals = []
    historical_signals = []

    for symbol in symbols:
        # Current (unresolved) signal for the latest date
        current_signals.append({
            "symbol": symbol,
            "signal_date": dates[-1],
            "direction": RNG.choice(["UP", "DOWN"]),
            "probability_up": round(RNG.uniform(0.45, 0.85), 4),
            "model_version": MODEL_VERSION,
            "status": "new",
        })

        # ~30 historical signals
        hist_dates = RNG.sample(dates[:-5], 30)
        hist_dates.sort()
        for ds in hist_dates:
            direction = RNG.choice(["UP", "DOWN"])
            prob = round(RNG.uniform(0.40, 0.90), 4)
            # Randomly assign outcome; ~20% pending
            roll = RNG.random()
            if roll < 0.2:
                outcome = "pending"
            else:
                outcome = "correct" if RNG.random() < 0.55 else "incorrect"

            historical_signals.append({
                "symbol": symbol,
                "signal_date": ds,
                "direction": direction,
                "probability_up": prob,
                "outcome": outcome,
                "fold_id": f"fold_{symbol}_{ds.replace('-', '')}",
                "train_cutoff": ds,
            })

    return current_signals, historical_signals


def generate_reliability():
    """Reliability metrics per symbol. One symbol has tiny sample + null hit_rate."""
    result = {}
    for stock in STOCKS:
        sym = stock["symbol"]
        if sym == "BOP":
            # Very small sample: hit_rate should be null
            result[sym] = {
                "symbol": sym,
                "sample_size": 8,
                "hit_rate": None,
                "brier_score": None,
                "ece": None,
                "baseline_accuracy": 0.51,
            }
        elif sym == "NBP":
            # Another low-sample but with hit_rate
            result[sym] = {
                "symbol": sym,
                "sample_size": 22,
                "hit_rate": 0.50,
                "brier_score": 0.25,
                "ece": 0.15,
                "baseline_accuracy": 0.51,
            }
        else:
            result[sym] = {
                "symbol": sym,
                "sample_size": RNG.randint(30, 60),
                "hit_rate": round(RNG.uniform(0.50, 0.65), 2),
                "brier_score": round(RNG.uniform(0.20, 0.30), 3),
                "ece": round(RNG.uniform(0.05, 0.12), 3),
                "baseline_accuracy": 0.51,
            }
    return result


def main():
    FIXTURE_DIR.mkdir(parents=True, exist_ok=True)

    # stocks.json
    stocks_payload = {
        "stocks": [
            {**s, "data_as_of": DATA_AS_OF} for s in STOCKS
        ],
        "data_as_of": DATA_AS_OF,
    }
    (FIXTURE_DIR / "stocks.json").write_text(
        json.dumps(stocks_payload, indent=2), encoding="utf-8"
    )

    # prices per symbol (only 3 with full data; others will return [])
    for sym in ["OGDC", "HBL", "LUCK"]:
        candles = generate_prices(sym, 250)
        payload = {
            "symbol": sym,
            "data_as_of": DATA_AS_OF,
            "candles": candles,
        }
        (FIXTURE_DIR / f"prices_{sym}.json").write_text(
            json.dumps(payload, indent=2), encoding="utf-8"
        )

    # signals.json
    current, historical = generate_signals()
    signals_payload = {
        "data_as_of": DATA_AS_OF,
        "model_version": MODEL_VERSION,
        "current_signals": current,
        "historical_signals": historical,
    }
    (FIXTURE_DIR / "signals.json").write_text(
        json.dumps(signals_payload, indent=2), encoding="utf-8"
    )

    # reliability.json
    reliability_payload = {
        "data_as_of": DATA_AS_OF,
        "reliability": list(generate_reliability().values()),
    }
    (FIXTURE_DIR / "reliability.json").write_text(
        json.dumps(reliability_payload, indent=2), encoding="utf-8"
    )

    print(f"Fixtures generated in {FIXTURE_DIR}")
    print(f"  stocks: {len(STOCKS)}")
    print(f"  prices: OGDC, HBL, LUCK (250 candles each)")
    print(f"  signals: current + historical for OGDC, HBL, LUCK")
    print(f"  reliability: all 15 symbols (BOP has null hit_rate)")


if __name__ == "__main__":
    main()
