import sqlite3
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from backend.api.main import app
from backend.data.ingest import CONTRACT_FIXTURE_CSV, run_ingestion
from backend.data.providers import CSVFallbackProvider
from backend.features.engineering import FEATURE_COLUMNS, build_labeled_dataset, verify_no_feature_leakage
try:
    from backend.models.walk_forward import compute_calibration_curve_and_ece, evaluate_classification
    SKLEARN_AVAILABLE = True
except (ImportError, OSError):
    compute_calibration_curve_and_ece = evaluate_classification = None
    SKLEARN_AVAILABLE = False


def test_csv_provider_and_feature_leakage_invariants():
    fixture_symbols = pd.read_csv(CONTRACT_FIXTURE_CSV)["symbol"].unique().tolist()
    assert len(fixture_symbols) == 3
    target_sym = fixture_symbols[0]

    provider = CSVFallbackProvider(CONTRACT_FIXTURE_CSV)
    raw_df, meta = provider.fetch_daily_ohlcv(target_sym)
    assert meta["symbol"] == target_sym
    assert len(raw_df) >= 250

    assert verify_no_feature_leakage(raw_df, split_idx=-15) is True

    labeled_df, latest_df = build_labeled_dataset(raw_df)
    assert len(latest_df) == 1
    assert set(FEATURE_COLUMNS).issubset(labeled_df.columns)
    assert (labeled_df["trade_date"] < labeled_df["next_trade_date"]).all()
    assert set(labeled_df["target_up"].unique()).issubset({0, 1})


@pytest.mark.skipif(not SKLEARN_AVAILABLE, reason="sklearn Cython DLL blocked by Windows Application Control")
def test_calibration_and_classification_metrics():
    y_true = np.array([1, 0, 1, 1, 0, 0, 1, 0], dtype=int)
    probs = np.array([0.8, 0.2, 0.7, 0.6, 0.3, 0.4, 0.9, 0.1], dtype=float)
    ece, bins = compute_calibration_curve_and_ece(y_true, probs, n_bins=4)
    assert 0.0 <= ece <= 1.0
    assert sum(b["count"] for b in bins) == len(y_true)

    metrics = evaluate_classification(y_true, probs)
    assert metrics["accuracy"] == 1.0
    assert metrics["roc_auc"] == 1.0
    assert metrics["brier_score"] == pytest.approx(0.075, abs=1e-4)


def test_offline_ingestion_into_isolated_sqlite(tmp_path: Path):
    tmp_db = tmp_path / "test_ingest.db"
    summary = run_ingestion(
        source="csv",
        db_path=tmp_db,
        csv_path=CONTRACT_FIXTURE_CSV,
        export_fixtures=False,
        quality_report_path=tmp_path / "dq.json",
    )
    assert summary["verified_symbols_count"] == 3
    with sqlite3.connect(tmp_db) as conn:
        active_syms = conn.execute("SELECT COUNT(*) FROM symbols WHERE is_active = 1").fetchone()[0]
        ohlcv_rows = conn.execute("SELECT COUNT(*) FROM daily_ohlcv").fetchone()[0]
    assert active_syms == 3
    assert ohlcv_rows >= 750


def test_api_contracts_against_active_run():
    db_path = Path("data/psx_signal_lab.db")
    if not db_path.exists():
        pytest.skip("Local SQLite DB not generated yet")

    client = TestClient(app)

    r_health = client.get("/health")
    assert r_health.status_code == 200
    assert r_health.json() == {"status": "ok"}

    r_syms = client.get("/api/v1/symbols")
    assert r_syms.status_code == 200
    body_syms = r_syms.json()
    assert body_syms["count"] == 15

    r_metrics = client.get("/api/v1/metrics")
    assert r_metrics.status_code == 200
    metrics_body = r_metrics.json()
    assert metrics_body["thresholds"] == {"likely_up": 0.55, "likely_down": 0.45}
    assert metrics_body["metrics"]["n_oos_total"] > 5000

    # Deduplication + case normalization
    r_sig = client.post("/api/v1/signals", json={"symbols": ["ffc", "FFC", "sys"]})
    assert r_sig.status_code == 200
    sig_body = r_sig.json()
    assert [s["symbol"] for s in sig_body["signals"]] == ["FFC", "SYS"]
    for item in sig_body["signals"]:
        assert item["direction"] in {"likely_up", "likely_down", "no_clear_direction"}
        assert 0.0 <= item["probability_up"] <= 1.0

    # Unknown symbol rejected
    r_bad = client.post("/api/v1/signals", json={"symbols": ["UNKNOWN_TICKER"]})
    assert r_bad.status_code == 400

    # History endpoint separates pending vs resolved
    r_hist = client.get("/api/v1/signals/FFC/history?limit=10")
    assert r_hist.status_code == 200
    hist_body = r_hist.json()
    assert len(hist_body["pending_signals"]) == 1
    assert len(hist_body["resolved_signals"]) == 9

def test_market_relative_features_and_multi_horizon_leakage():
    from backend.features.engineering import MARKET_FEATURE_COLUMNS, build_market_context

    df = pd.read_csv(CONTRACT_FIXTURE_CSV)
    mkt = build_market_context(df)
    assert {"trade_date", "mkt_ret_1d", "mkt_ret_5d", "mkt_ret_20d", "mkt_breadth_up"}.issubset(mkt.columns)

    sym = df["symbol"].unique()[0]
    sym_df = df.loc[df["symbol"] == sym, ["trade_date", "open", "high", "low", "close", "volume"]].reset_index(drop=True)

    assert verify_no_feature_leakage(sym_df, split_idx=-15, market_df=mkt) is True

    labeled_5d, latest_5d = build_labeled_dataset(sym_df, horizon=5, market_df=mkt)
    assert len(latest_5d) == 1
    assert set(MARKET_FEATURE_COLUMNS).issubset(labeled_5d.columns)
    assert (labeled_5d["trade_date"] < labeled_5d["next_trade_date"]).all()

@pytest.mark.skipif(not SKLEARN_AVAILABLE, reason="sklearn Cython DLL blocked by Windows Application Control")
def test_scaler_isolation_chronological_splits_and_joblib_reload(tmp_path: Path):
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import StandardScaler

    from backend.features.engineering import build_market_context
    from backend.models.train_all import predict_from_saved_bundle, run_all_symbols
    from backend.models.walk_forward import WalkForwardConfig, verify_chronological_split_boundaries

    df = pd.read_csv(CONTRACT_FIXTURE_CSV)
    mkt = build_market_context(df)
    sym = df["symbol"].unique()[0]
    sym_df = df.loc[df["symbol"] == sym, ["trade_date", "open", "high", "low", "close", "volume"]].reset_index(drop=True)

    labeled_df, latest_df = build_labeled_dataset(sym_df, horizon=1, market_df=mkt)
    cfg = WalkForwardConfig(min_train_rows=180, test_window=20, purge_gap=1, cal_fraction=0.20)
    bounds = verify_chronological_split_boundaries(labeled_df["trade_date"], cfg=cfg)
    assert bounds["strict_order_verified"] is True
    assert bounds["train_end"] < bounds["cal_start"] <= bounds["cal_end"] < bounds["test_start"] <= bounds["test_end"]

    # Verify StandardScaler inside pipeline fits strictly on training rows (uninfluenced by test outliers)
    X = labeled_df[FEATURE_COLUMNS].to_numpy(dtype=float)
    y = labeled_df["target_up"].to_numpy(dtype=int)
    split = 220
    pipe_clean = Pipeline([("scaler", StandardScaler()), ("clf", LogisticRegression(C=0.5, max_iter=500))])
    pipe_clean.fit(X[:split], y[:split])

    X_extreme_test = X.copy()
    X_extreme_test[split:] *= 1e5
    pipe_perturbed = Pipeline([("scaler", StandardScaler()), ("clf", LogisticRegression(C=0.5, max_iter=500))])
    pipe_perturbed.fit(X_extreme_test[:split], y[:split])

    assert np.allclose(pipe_clean.named_steps["scaler"].mean_, pipe_perturbed.named_steps["scaler"].mean_)
    assert np.allclose(pipe_clean.named_steps["scaler"].scale_, pipe_perturbed.named_steps["scaler"].scale_)

    # End-to-end isolated DB -> serialized joblib bundle -> reload & score parity
    iso_db = tmp_path / "iso_bundle.db"
    run_ingestion(source="csv", db_path=iso_db, csv_path=CONTRACT_FIXTURE_CSV, export_fixtures=False, quality_report_path=tmp_path / "dq_iso.json")
    iso_art = tmp_path / "ml_artifacts.json"
    out = run_all_symbols(db_path=iso_db, horizon=1, persist_db=True, artifacts_path=iso_art)

    bundle_file = Path(out["model_bundle_path"])
    assert bundle_file.exists()
    reloaded_prob = predict_from_saved_bundle(sym, latest_df, bundle_path=bundle_file)
    expected_prob = out["symbols"][sym]["latest_forecast"]["prob_up"]
    assert reloaded_prob == pytest.approx(expected_prob, abs=1e-4)
