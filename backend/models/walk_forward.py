"""Leakage-free expanding walk-forward CV, temporal Platt calibration, and baseline comparison."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    brier_score_loss,
    f1_score,
    log_loss,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from backend.features.engineering import FEATURE_COLUMNS


@dataclass(frozen=True)
class WalkForwardConfig:
    min_train_rows: int = 180
    test_window: int = 20
    purge_gap: int = 1
    cal_fraction: float = 0.20
    random_state: int = 42


def _safe_logit(p: np.ndarray) -> np.ndarray:
    p_clip = np.clip(p, 1e-6, 1.0 - 1e-6)
    return np.log(p_clip / (1.0 - p_clip))


def _fit_temporal_platt(raw_probs_cal: np.ndarray, y_cal: np.ndarray) -> LogisticRegression | None:
    if len(y_cal) < 20 or len(np.unique(y_cal)) < 2:
        return None
    cal = LogisticRegression(C=1.0, solver="lbfgs")
    cal.fit(_safe_logit(raw_probs_cal).reshape(-1, 1), y_cal)
    return cal


def _apply_platt(cal: LogisticRegression | None, raw_probs: np.ndarray) -> np.ndarray:
    if cal is None:
        return np.clip(raw_probs, 1e-4, 1.0 - 1e-4)
    return np.clip(cal.predict_proba(_safe_logit(raw_probs).reshape(-1, 1))[:, 1], 1e-4, 1.0 - 1e-4)


def _make_estimator(model_name: str, random_state: int = 42) -> Any:
    if model_name == "logistic_l2":
        return Pipeline(
            [
                ("scaler", StandardScaler()),
                ("clf", LogisticRegression(C=0.5, max_iter=1000, random_state=random_state)),
            ]
        )
    if model_name == "hist_gbdt":
        return HistGradientBoostingClassifier(
            max_depth=3,
            learning_rate=0.05,
            max_iter=120,
            min_samples_leaf=20,
            l2_regularization=1.0,
            random_state=random_state,
        )
    if model_name == "random_forest":
        return RandomForestClassifier(
            n_estimators=150,
            max_depth=4,
            min_samples_leaf=15,
            random_state=random_state,
            n_jobs=1,
        )
    raise ValueError(f"Unknown model_name: {model_name}")


def compute_calibration_curve_and_ece(
    y_true: np.ndarray,
    probs: np.ndarray,
    n_bins: int = 8,
) -> tuple[float, list[dict[str, Any]]]:
    """Compute Expected Calibration Error (ECE) and bin statistics."""
    edges = np.linspace(0.0, 1.0, n_bins + 1)
    bins: list[dict[str, Any]] = []
    ece = 0.0
    n = len(y_true)
    if n == 0:
        return 0.0, []

    for i in range(n_bins):
        lo, hi = edges[i], edges[i + 1]
        if i == n_bins - 1:
            mask = (probs >= lo) & (probs <= hi)
        else:
            mask = (probs >= lo) & (probs < hi)
        cnt = int(mask.sum())
        if cnt == 0:
            continue
        mean_pred = float(probs[mask].mean())
        true_freq = float(y_true[mask].mean())
        ece += (cnt / n) * abs(mean_pred - true_freq)
        bins.append(
            {
                "bin_lower": round(float(lo), 4),
                "bin_upper": round(float(hi), 4),
                "count": cnt,
                "mean_predicted_prob": round(mean_pred, 4),
                "observed_up_rate": round(true_freq, 4),
            }
        )
    return round(float(ece), 5), bins


def evaluate_classification(y_true: np.ndarray, probs: np.ndarray, threshold: float = 0.50) -> dict[str, Any]:
    preds = (probs >= threshold).astype(int)
    p_clip = np.clip(probs, 1e-6, 1.0 - 1e-6)
    auc = float(roc_auc_score(y_true, probs)) if len(np.unique(y_true)) == 2 else 0.5
    ece, cal_bins = compute_calibration_curve_and_ece(y_true, probs)

    return {
        "n_oos": int(len(y_true)),
        "up_rate": round(float(y_true.mean()), 4),
        "accuracy": round(float(accuracy_score(y_true, preds)), 4),
        "balanced_accuracy": round(float(balanced_accuracy_score(y_true, preds)), 4),
        "precision": round(float(precision_score(y_true, preds, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, preds, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, preds, zero_division=0)), 4),
        "roc_auc": round(auc, 4),
        "log_loss": round(float(log_loss(y_true, p_clip, labels=[0, 1])), 4),
        "brier_score": round(float(brier_score_loss(y_true, p_clip)), 4),
        "ece": ece,
        "calibration_bins": cal_bins,
    }


def _extract_feature_importance(model_name: str, fitted_model: Any, X: np.ndarray, y: np.ndarray) -> list[dict[str, Any]]:
    if model_name == "logistic_l2":
        coefs = np.abs(fitted_model.named_steps["clf"].coef_[0])
        weights = coefs / (coefs.sum() + 1e-12)
    elif model_name == "random_forest":
        weights = fitted_model.feature_importances_
    else:
        # Lightweight permutation importance on last 100 rows for HistGBDT
        rng = np.random.default_rng(42)
        base_probs = fitted_model.predict_proba(X)[:, 1]
        base_brier = brier_score_loss(y, base_probs)
        imps = np.zeros(X.shape[1], dtype=float)
        for j in range(X.shape[1]):
            X_perm = X.copy()
            X_perm[:, j] = rng.permutation(X_perm[:, j])
            perm_brier = brier_score_loss(y, fitted_model.predict_proba(X_perm)[:, 1])
            imps[j] = max(0.0, perm_brier - base_brier)
        total = imps.sum()
        weights = imps / total if total > 0 else np.full(X.shape[1], 1.0 / X.shape[1])

    pairs = sorted(
        zip(FEATURE_COLUMNS, weights),
        key=lambda kv: float(kv[1]),
        reverse=True,
    )
    return [{"feature": name, "importance": round(float(val), 4)} for name, val in pairs[:8]]


def run_walk_forward_for_symbol(
    symbol: str,
    labeled_df: pd.DataFrame,
    latest_df: pd.DataFrame,
    cfg: WalkForwardConfig = WalkForwardConfig(),
) -> dict[str, Any]:
    """Run expanding walk-forward evaluation for baselines + ML models, select best, and forecast next session."""
    n = len(labeled_df)
    if n < cfg.min_train_rows + cfg.test_window + cfg.purge_gap:
        raise ValueError(f"{symbol}: insufficient labeled rows ({n}) for walk-forward CV.")

    X_all = labeled_df[FEATURE_COLUMNS].to_numpy(dtype=float)
    y_all = labeled_df["target_up"].to_numpy(dtype=int)

    ml_models = ["logistic_l2", "hist_gbdt", "random_forest"]
    oof_store: dict[str, list[dict[str, Any]]] = {
        "always_up": [],
        "momentum_5d": [],
        **{m: [] for m in ml_models},
    }

    fold_id = 0
    train_end = cfg.min_train_rows
    while train_end + cfg.purge_gap < n:
        test_start = train_end + cfg.purge_gap
        test_end = min(test_start + cfg.test_window, n)
        if test_end <= test_start:
            break

        fold_id += 1
        X_tr_full = X_all[:train_end]
        y_tr_full = y_all[:train_end]
        X_te = X_all[test_start:test_end]
        y_te = y_all[test_start:test_end]
        te_slice = labeled_df.iloc[test_start:test_end]

        # Chronological inner split for temporal Platt calibration (with 1-day purge)
        cal_size = max(25, int(len(X_tr_full) * cfg.cal_fraction))
        fit_end = len(X_tr_full) - cal_size - cfg.purge_gap
        use_inner_cal = fit_end >= 80 and len(np.unique(y_tr_full[:fit_end])) == 2

        # Baseline 1: always_up (empirical base rate from training window)
        base_rate = float(np.clip(y_tr_full.mean(), 0.5001, 0.99)) if y_tr_full.mean() >= 0.5 else 0.5001
        for i in range(len(y_te)):
            row = te_slice.iloc[i]
            oof_store["always_up"].append(
                {
                    "fold": fold_id,
                    "trade_date": str(row["trade_date"]),
                    "next_trade_date": str(row["next_trade_date"]),
                    "close": float(row["close"]),
                    "next_return": float(row["next_return"]),
                    "target_up": int(y_te[i]),
                    "prob_up": round(base_rate, 6),
                }
            )
            # Baseline 2: momentum_5d
            mom_prob = 0.60 if float(row["ret_5d"]) > 0.0 else 0.40
            oof_store["momentum_5d"].append(
                {
                    "fold": fold_id,
                    "trade_date": str(row["trade_date"]),
                    "next_trade_date": str(row["next_trade_date"]),
                    "close": float(row["close"]),
                    "next_return": float(row["next_return"]),
                    "target_up": int(y_te[i]),
                    "prob_up": mom_prob,
                }
            )

        # ML models (fit strictly on fold train, calibrate chronologically)
        for m_name in ml_models:
            if len(np.unique(y_tr_full)) < 2:
                probs_cal = np.full(len(y_te), float(y_tr_full.mean()))
            elif use_inner_cal:
                est_inner = _make_estimator(m_name, cfg.random_state)
                est_inner.fit(X_tr_full[:fit_end], y_tr_full[:fit_end])
                cal_start = fit_end + cfg.purge_gap
                raw_cal = est_inner.predict_proba(X_tr_full[cal_start:])[:, 1]
                platt = _fit_temporal_platt(raw_cal, y_tr_full[cal_start:])

                # Refit base model on full fold training data, apply temporal calibration
                est_full = _make_estimator(m_name, cfg.random_state)
                est_full.fit(X_tr_full, y_tr_full)
                raw_te = est_full.predict_proba(X_te)[:, 1]
                probs_cal = _apply_platt(platt, raw_te)
            else:
                est_full = _make_estimator(m_name, cfg.random_state)
                est_full.fit(X_tr_full, y_tr_full)
                probs_cal = np.clip(est_full.predict_proba(X_te)[:, 1], 1e-4, 1.0 - 1e-4)

            for i in range(len(y_te)):
                row = te_slice.iloc[i]
                oof_store[m_name].append(
                    {
                        "fold": fold_id,
                        "trade_date": str(row["trade_date"]),
                        "next_trade_date": str(row["next_trade_date"]),
                        "close": float(row["close"]),
                        "next_return": float(row["next_return"]),
                        "target_up": int(y_te[i]),
                        "prob_up": round(float(probs_cal[i]), 6),
                    }
                )

        train_end += cfg.test_window

    # Evaluate every model strictly out-of-sample
    model_metrics: dict[str, dict[str, Any]] = {}
    for name, records in oof_store.items():
        y_oos = np.array([r["target_up"] for r in records], dtype=int)
        p_oos = np.array([r["prob_up"] for r in records], dtype=float)
        model_metrics[name] = evaluate_classification(y_oos, p_oos)

    # Select best ML model by lowest out-of-sample Brier score (tie-break by higher ROC-AUC)
    best_model_name = min(
        ml_models,
        key=lambda m: (model_metrics[m]["brier_score"], -model_metrics[m]["roc_auc"]),
    )

    # Train final selected model + temporal Platt calibration on full labeled history for live forecast
    cal_size = max(30, int(n * cfg.cal_fraction))
    fit_end = n - cal_size - cfg.purge_gap
    est_inner = _make_estimator(best_model_name, cfg.random_state)
    est_inner.fit(X_all[:fit_end], y_all[:fit_end])
    raw_cal = est_inner.predict_proba(X_all[fit_end + cfg.purge_gap :])[:, 1]
    platt_final = _fit_temporal_platt(raw_cal, y_all[fit_end + cfg.purge_gap :])

    est_final = _make_estimator(best_model_name, cfg.random_state)
    est_final.fit(X_all, y_all)

    X_latest = latest_df[FEATURE_COLUMNS].to_numpy(dtype=float)
    raw_latest = est_final.predict_proba(X_latest)[:, 1]
    prob_latest = float(_apply_platt(platt_final, raw_latest)[0])

    # Confidence band & directional signal
    if prob_latest >= 0.55:
        signal = "BULLISH"
    elif prob_latest <= 0.45:
        signal = "BEARISH"
    else:
        signal = "NEUTRAL"

    confidence = round(abs(prob_latest - 0.5) * 2.0, 4)
    feature_importance = _extract_feature_importance(best_model_name, est_final, X_all[-120:], y_all[-120:])

    latest_row = latest_df.iloc[0]
    latest_forecast = {
        "symbol": symbol,
        "as_of_date": str(latest_row["trade_date"]),
        "last_close": round(float(latest_row["close"]), 4),
        "selected_model": best_model_name,
        "prob_up": round(prob_latest, 4),
        "prob_down": round(1.0 - prob_latest, 4),
        "signal": signal,
        "confidence": confidence,
        "key_drivers": [
            {
                "feature": fi["feature"],
                "importance": fi["importance"],
                "current_value": round(float(latest_row[fi["feature"]]), 4),
            }
            for fi in feature_importance[:5]
        ],
    }

    return {
        "symbol": symbol,
        "n_folds": fold_id,
        "labeled_rows": n,
        "oos_start_date": oof_store[best_model_name][0]["trade_date"],
        "oos_end_date": oof_store[best_model_name][-1]["trade_date"],
        "selected_model": best_model_name,
        "metrics_by_model": model_metrics,
        "feature_importance": feature_importance,
        "latest_forecast": latest_forecast,
        "oof_predictions": oof_store,
    }

def verify_chronological_split_boundaries(
    dates: pd.Series,
    cfg: WalkForwardConfig = WalkForwardConfig(),
) -> dict[str, Any]:
    """Verify strict chronological ordering: max(train) < min(cal) <= max(cal) < min(test)."""
    n = len(dates)
    if n < cfg.min_train_rows + cfg.test_window + cfg.purge_gap:
        raise ValueError(f"Insufficient rows ({n}) for chronological split verification.")

    # Final held-out test block is the last test_window rows
    test_start_idx = n - cfg.test_window
    pre_test_end = test_start_idx - cfg.purge_gap
    cal_size = max(25, int(pre_test_end * cfg.cal_fraction))
    train_end_idx = pre_test_end - cal_size - cfg.purge_gap
    cal_start_idx = train_end_idx + cfg.purge_gap

    train_dates = dates.iloc[:train_end_idx]
    cal_dates = dates.iloc[cal_start_idx:pre_test_end]
    test_dates = dates.iloc[test_start_idx:]

    assert str(train_dates.max()) < str(cal_dates.min()), "Overlap between train and calibration blocks"
    assert str(cal_dates.max()) < str(test_dates.min()), "Overlap between calibration and held-out test blocks"

    return {
        "train_start": str(train_dates.min()),
        "train_end": str(train_dates.max()),
        "train_rows": int(len(train_dates)),
        "cal_start": str(cal_dates.min()),
        "cal_end": str(cal_dates.max()),
        "cal_rows": int(len(cal_dates)),
        "test_start": str(test_dates.min()),
        "test_end": str(test_dates.max()),
        "test_rows": int(len(test_dates)),
        "strict_order_verified": True,
    }