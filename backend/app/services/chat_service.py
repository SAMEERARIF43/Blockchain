"""Chat service — answers questions about the user's selected watchlist.

Gathers signals/reliability only for the requested symbols, tries the LLM
client, and falls back to a deterministic template that never gives
buy/sell advice.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

from backend.app.repositories.fixture_repo import (
    get_current_signals,
    get_historical_signals,
    get_model_version,
    get_reliability,
    get_signal_data_as_of,
    get_stocks,
)
from backend.app.services import llm_client

DISCLAIMER = "AI estimate for education, not financial advice."
MIN_SAMPLE_FOR_HIT_RATE = 30
MAX_HISTORY_PER_SYMBOL = 10

_SYSTEM_PROMPT = (
    "You are a read-only assistant for a stock-signal watchlist. "
    "Answer only using the provided signal context. "
    "Never give buy or sell advice; describe signals and reliability metrics "
    "as educational estimates only. Keep answers short."
)

_SUMMARY_WORDS = ("all", "watchlist", "summary")


def _direction_label(probability_up: Optional[float], direction: Any) -> str:
    if isinstance(probability_up, (int, float)):
        if probability_up >= 0.55:
            return "likely UP"
        if probability_up <= 0.45:
            return "likely DOWN"
    d = str(direction or "").lower()
    if d == "up":
        return "UP"
    if d == "down":
        return "DOWN"
    return "no clear direction"


def _normalize_symbols(symbols: List[str]) -> List[str]:
    known = {s["symbol"] for s in get_stocks()}
    out: List[str] = []
    for raw in symbols or []:
        sym = str(raw).strip().upper()
        if sym in known and sym not in out:
            out.append(sym)
    return out


def _mentioned_symbols(question: str, selected: List[str]) -> List[str]:
    q = question.upper()
    return [s for s in selected if re.search(rf"\b{re.escape(s)}\b", q)]


def _gather_context(selected: List[str]) -> Dict[str, Any]:
    """Fetch signals, metrics and history only for the requested symbols."""
    wanted = set(selected)
    current = {s["symbol"]: s for s in get_current_signals() if s["symbol"] in wanted}
    history: Dict[str, List[Dict[str, Any]]] = {}
    for s in get_historical_signals():
        if s["symbol"] in wanted:
            history.setdefault(s["symbol"], []).append(s)
    reliability = {
        r["symbol"]: r for r in get_reliability() if r["symbol"] in wanted
    }
    return {
        "data_as_of": get_signal_data_as_of(),
        "model_version": get_model_version(),
        "current": current,
        "history": history,
        "reliability": reliability,
    }


def _context_string(ctx: Dict[str, Any], selected: List[str]) -> str:
    lines = [
        f"data_as_of: {ctx['data_as_of']}",
        f"model_version: {ctx['model_version']}",
    ]
    for sym in selected:
        cur = ctx["current"].get(sym)
        rel = ctx["reliability"].get(sym, {})
        lines.append(f"\n{sym}:")
        if cur:
            lines.append(
                f"  latest signal: {cur.get('direction')} "
                f"(probability_up={cur.get('probability_up')}) "
                f"date={cur.get('signal_date')} status={cur.get('status')}"
            )
        else:
            lines.append("  latest signal: none")
        n = int(rel.get("sample_size", 0) or 0)
        hit = rel.get("hit_rate")
        lines.append(
            f"  reliability: sample_size={n} "
            f"hit_rate={hit if n >= MIN_SAMPLE_FOR_HIT_RATE and hit is not None else 'n/a'} "
            f"brier_score={rel.get('brier_score')} ece={rel.get('ece')} "
            f"baseline_accuracy={rel.get('baseline_accuracy')}"
        )
        recent = (ctx["history"].get(sym) or [])[-MAX_HISTORY_PER_SYMBOL:]
        if recent:
            outcomes = {}
            for h in recent:
                outcomes[h.get("outcome", "?")] = outcomes.get(h.get("outcome", "?"), 0) + 1
            lines.append(f"  recent history ({len(recent)} shown): {outcomes}")
    return "\n".join(lines)


def _fallback_detail(sym: str, ctx: Dict[str, Any]) -> str:
    cur = ctx["current"].get(sym)
    rel = ctx["reliability"].get(sym, {})
    prob = float(cur["probability_up"]) if cur and cur.get("probability_up") is not None else None
    direction = _direction_label(prob, cur.get("direction") if cur else None)
    prob_txt = f"{prob:.2f}" if prob is not None else "n/a"
    signal_date = cur.get("signal_date", ctx["data_as_of"]) if cur else ctx["data_as_of"]

    n = int(rel.get("sample_size", 0) or 0)
    hit = rel.get("hit_rate")
    if n >= MIN_SAMPLE_FOR_HIT_RATE and hit is not None:
        reliability_txt = f"hit rate {hit:.1%} over {n} resolved signals"
    else:
        reliability_txt = "not enough resolved history yet"
    metrics_txt = ""
    if rel.get("brier_score") is not None or rel.get("ece") is not None:
        metrics_txt = (
            f" (brier={rel.get('brier_score')}, ece={rel.get('ece')}, "
            f"baseline={rel.get('baseline_accuracy')})"
        )

    return (
        f"{sym}: {direction} (probability up {prob_txt}), "
        f"signal date {signal_date}, data as of {ctx['data_as_of']}, "
        f"model {ctx['model_version']}. Reliability: {reliability_txt}{metrics_txt}."
    )


def _fallback_summary(ctx: Dict[str, Any], selected: List[str]) -> str:
    parts = []
    for sym in selected:
        cur = ctx["current"].get(sym)
        prob = float(cur["probability_up"]) if cur and cur.get("probability_up") is not None else None
        direction = _direction_label(prob, cur.get("direction") if cur else None)
        prob_txt = f" p(up)={prob:.2f}" if prob is not None else ""
        parts.append(f"{sym} {direction}{prob_txt}")
    return "; ".join(parts) if parts else "No signals available for your watchlist."


def answer_question(question: str, symbols: List[str]) -> str:
    """Answer a user question restricted to their selected watchlist symbols."""
    selected = _normalize_symbols(symbols)
    mentioned = _mentioned_symbols(question or "", selected)
    ctx = _gather_context(selected)

    reply = llm_client.generate_reply(
        _SYSTEM_PROMPT, f"Context:\n{_context_string(ctx, selected)}\n\nQuestion: {question}"
    )
    if reply is None:
        q = (question or "").lower()
        if mentioned:
            reply = " ".join(_fallback_detail(sym, ctx) for sym in mentioned)
        elif any(w in q for w in _SUMMARY_WORDS):
            reply = _fallback_summary(ctx, selected)
        else:
            reply = "I can only answer questions about your selected watchlist stocks."

    return f"{reply.strip()}\n\n{DISCLAIMER}"
