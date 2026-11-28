"""Run end-to-end leakage-free feature engineering, walk-forward ML, calibration, and backtesting."""

from __future__ import annotations

import argparse
import hashlib
import json
import joblib
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from backend.backtest.engine import run_cost_aware_backtest
from backend.db.database import DEFAULT_DB_PATH, get_connection, init_db
from backend.features.engineering import (
    FEATURE_COLUMNS,
    build_labeled_dataset,
    build_market_context,
    verify_no_feature_leakage,
)
from backend.models.walk_forward import (
    WalkForwardConfig,
    _apply_platt,
    _fit_temporal_platt,
    _make_estimator,
    compute_calibration_curve_and_ece,
    run_walk_forward_for_symbol,
    verify_chronological_split_boundaries,
)

ARTIFACTS_PATH = Path("data/processed/ml_artifacts.json")
MODEL_BUNDLE_PATH = Path("data/processed/fitted_models.joblib")
UP_THRESHOLD = 0.55
DOWN_THRESHOLD = 0.45


def _prob_to_api_direction(prob_up: float) -> str:
    if prob_up >= UP_THRESHOLD:
        return "likely_up"
    if prob_up <= DOWN_THRESHOLD:
        return "likely_down"
    return "no_clear_direction"


def load_verified_symbols(db_path: Path = DEFAULT_DB_PATH) -> list[dict[str, Any]]:
    with get_connection(db_path) as conn:
        rows = conn.execute(
            """
            SELECT symbol, company_name, sector, usable_rows, min_date, max_date
            FROM symbols
            WHERE is_active = 1
            ORDER BY symbol
            """
        ).fetchall()
    return [dict(r) for r in rows]


def load_universe_ohlcv(db_path: Path = DEFAULT_DB_PATH) -> pd.DataFrame:
    with get_connection(db_path) as conn:
        rows = conn.execute(
            """
            SELECT o.symbol, o.trade_date, o.open, o.high, o.low, o.close, o.volume
            FROM daily_ohlcv o
            JOIN symbols s ON s.symbol = o.symbol
            WHERE s.is_active = 1
            ORDER BY o.symbol ASC, o.trade_date ASC
            """
        ).fetchall()
    return pd.DataFrame([dict(r) for r in rows])


def _persist_run_to_sqlite(
    db_path: Path,
    run_id: str,
    generated_at: str,
    horizon: int,
    results_by_symbol: dict[str, Any],
    oof_selected_by_symbol: dict[str, list[dict[str, Any]]],
    date_bounds: dict[str, str],
) -> None:
    """Persist active model_runs metadata and OOS + pending signals into SQLite."""
    init_db(db_path)

    all_oof_rows: list[dict[str, Any]] = []
    for sym, recs in oof_selected_by_symbol.items():
        for r in recs:
            all_oof_rows.append({"symbol": sym, **r})

    y_all = np.array([r["target_up"] for r in all_oof_rows], dtype=int)
    p_all = np.array([r["prob_up"] for r in all_oof_rows], dtype=float)
    ece_all, cal_bins = compute_calibration_curve_and_ece(y_all, p_all)

    directional_mask = (p_all >= UP_THRESHOLD) | (p_all <= DOWN_THRESHOLD)
    dir_preds = (p_all[directional_mask] >= UP_THRESHOLD).astype(int)
    dir_hit_rate = float((dir_preds == y_all[directional_mask]).mean()) if directional_mask.any() else 0.0

    aggregate_metrics = {
        "n_oos_total": int(len(all_oof_rows)),
        "symbol_count": len(results_by_symbol),
        "baseline_up_rate": round(float(y_all.mean()), 4),
        "overall_accuracy_50": round(float(((p_all >= 0.50).astype(int) == y_all).mean()), 4),
        "directional_signal_count": int(directional_mask.sum()),
        "directional_hit_rate": round(dir_hit_rate, 4),
        "brier_score": round(float(np.mean((p_all - y_all) ** 2)), 4),
        "ece": ece_all,
        "calibration_bins": cal_bins,
        "per_symbol": {
            sym: {
                "selected_model": data["selected_model"],
                **data["metrics_by_model"][data["selected_model"]],
            }
            for sym, data in results_by_symbol.items()
        },
    }

    calibration_meta = {
        "method": "temporal_platt_sigmoid",
        "version": f"platt_{run_id}",
        "cal_start": date_bounds["cal_start"],
        "cal_end": date_bounds["cal_end"],
        "sample_size": int(date_bounds["cal_sample_size"]),
    }

    signal_records: list[tuple[Any, ...]] = []
    for sym, recs in oof_selected_by_symbol.items():
        for r in recs:
            prob = float(r["prob_up"])
            direction = _prob_to_api_direction(prob)
            actual_up = int(r["target_up"])
            entry_close = float(r["close"])
            resolved_close = round(entry_close * (1.0 + float(r["next_return"])), 4)
            if direction == "likely_up":
                is_correct: int | None = 1 if actual_up == 1 else 0
            elif direction == "likely_down":
                is_correct = 1 if actual_up == 0 else 0
            else:
                is_correct = None

            signal_records.append(
                (
                    sym,
                    str(r["trade_date"]),
                    str(r["next_trade_date"]),
                    horizon,
                    run_id,
                    f"fold_{int(r['fold']):02d}",
                    round(prob, 6),
                    direction,
                    entry_close,
                    resolved_close,
                    actual_up,
                    1,
                    is_correct,
                    1,
                )
            )

        lf = results_by_symbol[sym]["latest_forecast"]
        latest_prob = float(lf["prob_up"])
        signal_records.append(
            (
                sym,
                str(lf["as_of_date"]),
                None,
                horizon,
                run_id,
                "live_latest",
                round(latest_prob, 6),
                _prob_to_api_direction(latest_prob),
                float(lf["last_close"]),
                None,
                None,
                0,
                None,
                1,
            )
        )

    with get_connection(db_path) as conn:
        conn.execute("UPDATE model_runs SET is_active = 0")
        conn.execute(
            """
            INSERT INTO model_runs (
                model_version, created_at, horizon,
                train_start, train_end, cal_start, cal_end, cal_sample_size,
                test_start, test_end, up_threshold, down_threshold,
                features_json, metrics_json, calibration_json, data_as_of, is_active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
            """,
            (
                run_id,
                generated_at,
                horizon,
                date_bounds["train_start"],
                date_bounds["train_end"],
                date_bounds["cal_start"],
                date_bounds["cal_end"],
                int(date_bounds["cal_sample_size"]),
                date_bounds["test_start"],
                date_bounds["test_end"],
                UP_THRESHOLD,
                DOWN_THRESHOLD,
                json.dumps(FEATURE_COLUMNS),
                json.dumps(aggregate_metrics),
                json.dumps(calibration_meta),
                date_bounds["data_as_of"],
            ),
        )
        conn.executemany(
            """
            INSERT OR REPLACE INTO signals (
                symbol, signal_date, target_date, horizon, model_version, fold_id,
                probability_up, direction, entry_close, resolved_close,
                actual_up, is_resolved, is_correct, is_out_of_sample
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            signal_records,
        )
        conn.commit()

def run_all_symbols(
    db_path: Path = DEFAULT_DB_PATH,
    horizon: int = 1,
    prob_threshold: float = 0.52,
    cost_bps_per_side: float = 15.0,
    persist_db: bool = True,
    artifacts_path: Path = ARTIFACTS_PATH,
) -> dict[str, Any]:
    symbols = load_verified_symbols(db_path)
    universe_df = load_universe_ohlcv(db_path)
    market_df = build_market_context(universe_df)

    run_id = datetime.now(timezone.utc).strftime(f"wf_h{horizon}_%Y%m%dT%H%M%SZ")
    generated_at = datetime.now(timezone.utc).isoformat()

    results_by_symbol: dict[str, Any] = {}
    fitted_bundle_models: dict[str, Any] = {}
    oof_selected_by_symbol: dict[str, list[dict[str, Any]]] = {}
    summary_rows: list[dict[str, Any]] = []
    leakage_passed_all = True

    train_starts: list[str] = []
    train_ends: list[str] = []
    cal_starts: list[str] = []
    cal_ends: list[str] = []
    test_starts: list[str] = []
    test_ends: list[str] = []
    as_of_dates: list[str] = []
    total_cal_samples = 0

    cfg = WalkForwardConfig(purge_gap=horizon)

    for sym_info in symbols:
        sym = sym_info["symbol"]
        ohlcv = universe_df.loc[universe_df["symbol"] == sym, ["trade_date", "open", "high", "low", "close", "volume"]].reset_index(drop=True)

        leakage_ok = verify_no_feature_leakage(ohlcv, market_df=market_df)
        if not leakage_ok:
            leakage_passed_all = False
            raise RuntimeError(f"Feature leakage detected for {sym}!")

        labeled_df, latest_df = build_labeled_dataset(ohlcv, horizon=horizon, market_df=market_df)
        split_audit = verify_chronological_split_boundaries(labeled_df["trade_date"], cfg=cfg)
        wf = run_walk_forward_for_symbol(sym, labeled_df, latest_df, cfg=cfg)

        n_lbl = len(labeled_df)
        cal_sz = max(30, int(n_lbl * cfg.cal_fraction))
        fit_cut = n_lbl - cal_sz - cfg.purge_gap
        X_sym = labeled_df[FEATURE_COLUMNS].to_numpy(dtype=float)
        y_sym = labeled_df["target_up"].to_numpy(dtype=int)

        est_cal = _make_estimator(wf["selected_model"], cfg.random_state)
        est_cal.fit(X_sym[:fit_cut], y_sym[:fit_cut])
        platt_cal = _fit_temporal_platt(
            est_cal.predict_proba(X_sym[fit_cut + cfg.purge_gap :])[:, 1],
            y_sym[fit_cut + cfg.purge_gap :],
        )
        est_prod = _make_estimator(wf["selected_model"], cfg.random_state)
        est_prod.fit(X_sym, y_sym)

        fitted_bundle_models[sym] = {
            "selected_model": wf["selected_model"],
            "feature_columns": list(FEATURE_COLUMNS),
            "estimator": est_prod,
            "calibrator": platt_cal,
            "split_audit": split_audit,
        }

        n = len(labeled_df)
        cal_size = max(30, int(n * cfg.cal_fraction))
        fit_end = n - cal_size - cfg.purge_gap
        cal_start_idx = fit_end + cfg.purge_gap

        train_starts.append(str(labeled_df["trade_date"].iloc[0]))
        train_ends.append(str(labeled_df["trade_date"].iloc[fit_end - 1]))
        cal_starts.append(str(labeled_df["trade_date"].iloc[cal_start_idx]))
        cal_ends.append(str(labeled_df["trade_date"].iloc[-1]))
        test_starts.append(str(wf["oos_start_date"]))
        test_ends.append(str(wf["oos_end_date"]))
        as_of_dates.append(str(wf["latest_forecast"]["as_of_date"]))
        total_cal_samples += n - cal_start_idx

        best_model = wf["selected_model"]
        oof_selected_by_symbol[sym] = wf["oof_predictions"][best_model]
        bt = run_cost_aware_backtest(
            oof_records=wf["oof_predictions"][best_model],
            momentum_records=wf["oof_predictions"]["momentum_5d"],
            prob_threshold=prob_threshold,
            cost_bps_per_side=cost_bps_per_side,
        )

        results_by_symbol[sym] = {
            "symbol": sym,
            "company_name": sym_info["company_name"],
            "sector": sym_info["sector"],
            "horizon": horizon,
            "leakage_check_passed": leakage_ok,
            "n_folds": wf["n_folds"],
            "labeled_rows": wf["labeled_rows"],
            "oos_start_date": wf["oos_start_date"],
            "oos_end_date": wf["oos_end_date"],
            "selected_model": best_model,
            "metrics_by_model": wf["metrics_by_model"],
            "feature_importance": wf["feature_importance"],
            "latest_forecast": wf["latest_forecast"],
            "backtest": bt,
        }

        m_best = wf["metrics_by_model"][best_model]
        bt_net = bt["strategy_net"]
        bt_bh = bt["buy_and_hold"]
        summary_rows.append(
            {
                "symbol": sym,
                "model": best_model,
                "oos_n": m_best["n_oos"],
                "acc": m_best["accuracy"],
                "auc": m_best["roc_auc"],
                "brier": m_best["brier_score"],
                "ece": m_best["ece"],
                "strat_ret": bt_net["total_return"],
                "bh_ret": bt_bh["total_return"],
                "sharpe": bt_net["sharpe_ratio"],
                "max_dd": bt_net["max_drawdown"],
                "next_prob": wf["latest_forecast"]["prob_up"],
                "signal": wf["latest_forecast"]["signal"],
            }
        )

    date_bounds = {
        "train_start": min(train_starts),
        "train_end": max(train_ends),
        "cal_start": min(cal_starts),
        "cal_end": max(cal_ends),
        "cal_sample_size": str(total_cal_samples),
        "test_start": min(test_starts),
        "test_end": max(test_ends),
        "data_as_of": max(as_of_dates),
    }

    if persist_db:
        _persist_run_to_sqlite(
            db_path=db_path,
            run_id=run_id,
            generated_at=generated_at,
            horizon=horizon,
            results_by_symbol=results_by_symbol,
            oof_selected_by_symbol=oof_selected_by_symbol,
            date_bounds=date_bounds,
        )

    payload = {
        "run_id": run_id,
        "generated_at": generated_at,
        "horizon": horizon,
        "feature_count": len(FEATURE_COLUMNS),
        "leakage_check_passed_all": leakage_passed_all,
        "walk_forward_config": {
            "min_train_rows": cfg.min_train_rows,
            "test_window": cfg.test_window,
            "purge_gap": cfg.purge_gap,
            "cal_fraction": cfg.cal_fraction,
        },
        "backtest_config": {
            "prob_threshold": prob_threshold,
            "cost_bps_per_side": cost_bps_per_side,
        },
        "symbol_count": len(summary_rows),
        "summary": summary_rows,
        "symbols": results_by_symbol,
    }

    bundle_path = artifacts_path.with_name(MODEL_BUNDLE_PATH.name)
    bundle_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "run_id": run_id,
            "generated_at": generated_at,
            "horizon": horizon,
            "feature_columns": list(FEATURE_COLUMNS),
            "thresholds": {"likely_up": UP_THRESHOLD, "likely_down": DOWN_THRESHOLD},
            "models": fitted_bundle_models,
        },
        bundle_path,
    )
    payload["model_bundle_path"] = str(bundle_path)
    payload["model_bundle_sha256"] = hashlib.sha256(bundle_path.read_bytes()).hexdigest()

    artifacts_path.parent.mkdir(parents=True, exist_ok=True)
    artifacts_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return payload


def predict_from_saved_bundle(
    symbol: str,
    latest_features_df: pd.DataFrame,
    bundle_path: Path = MODEL_BUNDLE_PATH,
) -> float:
    """Reload serialized estimator + scaler + Platt calibrator and score a feature row."""
    bundle = joblib.load(bundle_path)
    entry = bundle["models"][symbol]
    X = latest_features_df[entry["feature_columns"]].to_numpy(dtype=float)
    raw_p = entry["estimator"].predict_proba(X)[:, 1]
    cal_p = _apply_platt(entry["calibrator"], raw_p)
    return float(cal_p[0])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Walk-forward training for PSX Signal Lab.")
    parser.add_argument("--horizon", type=int, default=1, help="Forward return horizon in trading days (default: 1)")
    parser.add_argument("--no-db", action="store_true", help="Skip updating SQLite active model run")
    parser.add_argument("--artifacts-path", default=str(ARTIFACTS_PATH))
    args = parser.parse_args()

    out = run_all_symbols(
        horizon=args.horizon,
        persist_db=not args.no_db,
        artifacts_path=Path(args.artifacts_path),
    )
    mean_auc = float(np.mean([r["auc"] for r in out["summary"]]))
    mean_acc = float(np.mean([r["acc"] for r in out["summary"]]))
    mean_brier = float(np.mean([r["brier"] for r in out["summary"]]))
    print(f"Run ID: {out['run_id']} | Horizon: {out['horizon']}d | Features: {out['feature_count']} | Leakage OK: {out['leakage_check_passed_all']}")
    print(f"Universe Mean -> ACC={mean_acc:.3f} | AUC={mean_auc:.3f} | BRIER={mean_brier:.3f}")
    print(f"{'SYM':<6} {'MODEL':<14} {'OOS':>4} {'ACC':>6} {'AUC':>6} {'BRIER':>6} {'ECE':>6} {'NET%':>7} {'B&H%':>7} {'SHARPE':>7} {'NEXT_P':>7} {'SIG':<8}")
    print("-" * 96)
    for r in out["summary"]:
        print(
            f"{r['symbol']:<6} {r['model']:<14} {r['oos_n']:>4} "
            f"{r['acc']:>6.3f} {r['auc']:>6.3f} {r['brier']:>6.3f} {r['ece']:>6.3f} "
            f"{r['strat_ret']*100:>6.1f}% {r['bh_ret']*100:>6.1f}% {r['sharpe']:>7.2f} "
            f"{r['next_prob']:>7.3f} {r['signal']:<8}"
        )