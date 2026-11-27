"""Run end-to-end leakage-free feature engineering, walk-forward ML, calibration, and backtesting."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd

from src.backtest.engine import run_cost_aware_backtest
from src.db.database import DEFAULT_DB_PATH, get_connection
from src.features.engineering import build_labeled_dataset, verify_no_feature_leakage
from src.models.walk_forward import WalkForwardConfig, run_walk_forward_for_symbol

ARTIFACTS_PATH = Path("data/processed/ml_artifacts.json")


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


def load_symbol_ohlcv(symbol: str, db_path: Path = DEFAULT_DB_PATH) -> pd.DataFrame:
    with get_connection(db_path) as conn:
        rows = conn.execute(
            """
            SELECT trade_date, open, high, low, close, volume
            FROM daily_ohlcv
            WHERE symbol = ?
            ORDER BY trade_date ASC
            """,
            (symbol,),
        ).fetchall()
    return pd.DataFrame([dict(r) for r in rows])


def run_all_symbols(
    db_path: Path = DEFAULT_DB_PATH,
    prob_threshold: float = 0.52,
    cost_bps_per_side: float = 15.0,
) -> dict[str, Any]:
    symbols = load_verified_symbols(db_path)
    run_id = datetime.now(timezone.utc).strftime("wf_%Y%m%dT%H%M%SZ")
    generated_at = datetime.now(timezone.utc).isoformat()

    results_by_symbol: dict[str, Any] = {}
    summary_rows: list[dict[str, Any]] = []
    leakage_passed_all = True

    cfg = WalkForwardConfig()

    for sym_info in symbols:
        sym = sym_info["symbol"]
        ohlcv = load_symbol_ohlcv(sym, db_path)

        leakage_ok = verify_no_feature_leakage(ohlcv)
        if not leakage_ok:
            leakage_passed_all = False
            raise RuntimeError(f"Feature leakage detected for {sym}!")

        labeled_df, latest_df = build_labeled_dataset(ohlcv)
        wf = run_walk_forward_for_symbol(sym, labeled_df, latest_df, cfg=cfg)

        best_model = wf["selected_model"]
        bt = run_cost_aware_backtest(
            oof_records=wf["oof_predictions"][best_model],
            momentum_records=wf["oof_predictions"]["momentum_5d"],
            prob_threshold=prob_threshold,
            cost_bps_per_side=cost_bps_per_side,
        )

        # Keep slim OOF predictions for selected model + full metrics for all 5 models
        results_by_symbol[sym] = {
            "symbol": sym,
            "company_name": sym_info["company_name"],
            "sector": sym_info["sector"],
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

    payload = {
        "run_id": run_id,
        "generated_at": generated_at,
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

    ARTIFACTS_PATH.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACTS_PATH.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return payload


if __name__ == "__main__":
    out = run_all_symbols()
    print(f"Run ID: {out['run_id']} | Leakage check passed: {out['leakage_check_passed_all']}")
    print(f"{'SYM':<6} {'MODEL':<14} {'OOS':>4} {'ACC':>6} {'AUC':>6} {'BRIER':>6} {'ECE':>6} {'NET%':>7} {'B&H%':>7} {'SHARPE':>7} {'NEXT_P':>7} {'SIG':<8}")
    print("-" * 96)
    for r in out["summary"]:
        print(
            f"{r['symbol']:<6} {r['model']:<14} {r['oos_n']:>4} "
            f"{r['acc']:>6.3f} {r['auc']:>6.3f} {r['brier']:>6.3f} {r['ece']:>6.3f} "
            f"{r['strat_ret']*100:>6.1f}% {r['bh_ret']*100:>6.1f}% {r['sharpe']:>7.2f} "
            f"{r['next_prob']:>7.3f} {r['signal']:<8}"
        )
    print(f"\nSaved artifacts to: {ARTIFACTS_PATH}")