"""Cost-aware walk-forward backtest engine with Buy & Hold and Momentum benchmarks."""

from __future__ import annotations

from typing import Any

import numpy as np


def _compute_perf_metrics(returns: np.ndarray, positions: np.ndarray, trades: int) -> dict[str, Any]:
    if len(returns) == 0:
        return {
            "total_return": 0.0,
            "cagr": 0.0,
            "annualized_volatility": 0.0,
            "sharpe_ratio": 0.0,
            "max_drawdown": 0.0,
            "win_rate": 0.0,
            "profit_factor": 0.0,
            "exposure_pct": 0.0,
            "trade_count": 0,
        }

    equity = np.cumprod(1.0 + returns)
    total_ret = float(equity[-1] - 1.0)
    n_days = len(returns)
    cagr = float((equity[-1] ** (252.0 / n_days)) - 1.0) if equity[-1] > 0 else -1.0

    std = float(np.std(returns, ddof=1)) if n_days > 1 else 0.0
    ann_vol = std * np.sqrt(252.0)
    sharpe = float((np.mean(returns) / std) * np.sqrt(252.0)) if std > 1e-12 else 0.0

    running_max = np.maximum.accumulate(np.insert(equity, 0, 1.0))[1:]
    drawdowns = equity / running_max - 1.0
    max_dd = float(np.min(drawdowns))

    active_mask = positions > 0
    active_rets = returns[active_mask]
    win_rate = float((active_rets > 0).mean()) if len(active_rets) > 0 else 0.0

    gross_profit = float(active_rets[active_rets > 0].sum()) if len(active_rets) > 0 else 0.0
    gross_loss = float(abs(active_rets[active_rets < 0].sum())) if len(active_rets) > 0 else 0.0
    if gross_loss > 1e-12:
        profit_factor = min(gross_profit / gross_loss, 99.0)
    elif gross_profit > 0:
        profit_factor = 99.0
    else:
        profit_factor = 0.0

    return {
        "total_return": round(total_ret, 4),
        "cagr": round(cagr, 4),
        "annualized_volatility": round(ann_vol, 4),
        "sharpe_ratio": round(sharpe, 4),
        "max_drawdown": round(max_dd, 4),
        "win_rate": round(win_rate, 4),
        "profit_factor": round(float(profit_factor), 4),
        "exposure_pct": round(float(active_mask.mean()), 4),
        "trade_count": int(trades),
    }


def run_cost_aware_backtest(
    oof_records: list[dict[str, Any]],
    momentum_records: list[dict[str, Any]],
    prob_threshold: float = 0.52,
    cost_bps_per_side: float = 15.0,
) -> dict[str, Any]:
    """Simulate a long-only / flat daily strategy strictly on out-of-sample predictions.

    - Signal at close of day t: position = 1 if prob_up >= prob_threshold else 0.
    - Realizes next_return = close[t+1] / close[t] - 1.0.
    - Transaction cost (cost_bps_per_side / 10000) charged on every position change (entry or exit).
    """
    cost_rate = cost_bps_per_side / 10_000.0
    n = len(oof_records)

    strat_positions = np.zeros(n, dtype=int)
    strat_gross_rets = np.zeros(n, dtype=float)
    strat_net_rets = np.zeros(n, dtype=float)
    bh_net_rets = np.zeros(n, dtype=float)
    mom_positions = np.zeros(n, dtype=int)
    mom_net_rets = np.zeros(n, dtype=float)

    prev_pos = 0
    prev_mom_pos = 0
    strat_trades = 0
    mom_trades = 0

    for i, rec in enumerate(oof_records):
        nxt_ret = float(rec["next_return"])
        pos = 1 if float(rec["prob_up"]) >= prob_threshold else 0
        turnover = abs(pos - prev_pos)
        if turnover > 0:
            strat_trades += 1
        gross = pos * nxt_ret
        net = gross - turnover * cost_rate

        strat_positions[i] = pos
        strat_gross_rets[i] = gross
        strat_net_rets[i] = net
        prev_pos = pos

        # Buy & Hold over exact same OOS window (1 entry cost on day 0)
        bh_cost = cost_rate if i == 0 else 0.0
        bh_net_rets[i] = nxt_ret - bh_cost

        # 5-day Momentum baseline with same cost model
        m_pos = 1 if float(momentum_records[i]["prob_up"]) >= 0.50 else 0
        m_turn = abs(m_pos - prev_mom_pos)
        if m_turn > 0:
            mom_trades += 1
        mom_positions[i] = m_pos
        mom_net_rets[i] = m_pos * nxt_ret - m_turn * cost_rate
        prev_mom_pos = m_pos

    strat_eq = np.cumprod(1.0 + strat_net_rets)
    gross_eq = np.cumprod(1.0 + strat_gross_rets)
    bh_eq = np.cumprod(1.0 + bh_net_rets)
    mom_eq = np.cumprod(1.0 + mom_net_rets)

    run_max = np.maximum.accumulate(np.insert(strat_eq, 0, 1.0))[1:]
    strat_dd = strat_eq / run_max - 1.0

    equity_curve: list[dict[str, Any]] = []
    for i, rec in enumerate(oof_records):
        equity_curve.append(
            {
                "trade_date": rec["trade_date"],
                "next_trade_date": rec["next_trade_date"],
                "prob_up": round(float(rec["prob_up"]), 4),
                "position": int(strat_positions[i]),
                "net_return": round(float(strat_net_rets[i]), 6),
                "strategy_equity": round(float(strat_eq[i]), 4),
                "buy_hold_equity": round(float(bh_eq[i]), 4),
                "momentum_equity": round(float(mom_eq[i]), 4),
                "drawdown": round(float(strat_dd[i]), 4),
            }
        )

    return {
        "config": {
            "prob_threshold": prob_threshold,
            "cost_bps_per_side": cost_bps_per_side,
            "round_trip_bps": cost_bps_per_side * 2.0,
            "execution_assumption": "Close-to-close long/flat signal with PSX brokerage+fee+slippage cost on every entry/exit.",
        },
        "strategy_net": _compute_perf_metrics(strat_net_rets, strat_positions, strat_trades),
        "strategy_gross": _compute_perf_metrics(strat_gross_rets, strat_positions, strat_trades),
        "buy_and_hold": _compute_perf_metrics(bh_net_rets, np.ones(n, dtype=int), 1),
        "momentum_5d": _compute_perf_metrics(mom_net_rets, mom_positions, mom_trades),
        "cost_drag_total_return": round(float(gross_eq[-1] - strat_eq[-1]), 4) if n > 0 else 0.0,
        "equity_curve": equity_curve,
    }