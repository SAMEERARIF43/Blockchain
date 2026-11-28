# AI Chatbot — Implementation Plan (Hackathon)

Add a lightweight assistant that answers questions **only about the user's
selected watchlist stocks**, using data the app already has. No live training,
no scraping, no buy/sell advice.

> Disclaimer (always shown in UI and appended to replies):
> "AI estimate for education, not financial advice."

---

## 1. Scope & Rules

- **Answers about:** the 1–20 symbols in the user's watchlist (from
  `useWatchlist`), plus the currently active stock. Data sources are the same
  ones the UI already uses: delayed daily OHLCV, precomputed signals
  (`likely_up` / `likely_down` / `no_clear_direction` + probability),
  walk-forward hit rates, sample counts, Brier score, ECE — all read from
  `live_repo` / `fixture_repo` (SQLite → fixtures fallback).
- **Never:** trains a model, scrapes data, gives buy/sell advice, or promises
  profit. Refuses off-topic questions politely ("I can only answer about your
  watchlist stocks").
- **Low history:** if `sample_size < 30`, say "not enough resolved history
  yet" instead of quoting a hit rate (same rule as `/reliability`).
- **LLM failure:** deterministic fallback — template answers built directly
  from the same SQLite stats, no API key needed. Demo works with `MOCK_LLM=true`.

---

## 2. Backend tasks (`backend/`)

| File | Change |
|---|---|
| `backend/app/services/chat_service.py` | **New.** Builds context (signals + reliability + last N history per symbol), calls the LLM module, falls back to templates. |
| `backend/app/services/llm_client.py` | **New.** THE ONLY place that talks to the model API. Reads `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL`, `MOCK_LLM` from env. Server-side only — key never reaches the browser. |
| `backend/app/api/routes/chat.py` | **New.** `POST /api/v1/chat` router. |
| `backend/app/main.py` | One line: `app.include_router(chat.router, prefix="/api/v1")` |
| `backend/app/repositories/fixture_repo.py` | Reuse existing getters — no changes expected. |

### Endpoint contract

`POST /api/v1/chat`

```json
// request
{ "message": "Is OGDC a good buy?", "symbols": ["OGDC","HBL"], "active_symbol": "OGDC" }

// 200 response
{
  "reply": "OGDC's latest signal is no clear direction (P(up)=0.537, as of 2026-11-26, model wf_h1_...). Out-of-sample hit rate is not available yet — only 12 resolved signals (<30). This is an AI estimate for education, not financial advice.",
  "sources": ["signals", "reliability"],
  "model_version": "wf_h1_20261128T150820Z",
  "data_as_of": "2026-11-26",
  "disclaimer": "AI estimate for education, not financial advice."
}
```

- `symbols` validated with the same rules as `/signals/query` (1–20, known symbols).
- `400` unknown symbols / bad count — same error envelope as existing routes.
- `503` only if BOTH the LLM and the template fallback fail (shouldn't happen).

### `llm_client.py` behavior

1. `MOCK_LLM=true` or no `LLM_API_KEY` → return `None` (caller uses fallback).
2. Otherwise POST to `LLM_BASE_URL` (OpenAI-compatible `/chat/completions`)
   with a system prompt containing the assembled stock context.
3. Timeout ~15 s; any error → `None` → fallback. Never leak the key or raw
   provider errors to the client.

### Fallback (`chat_service.py`)

Deterministic intent matching, no LLM:
- contains a watchlist symbol → answer with that symbol's latest signal,
  probability, `data_as_of`, model version, and reliability line
  (hit rate only if `sample_size >= 30`, else "not enough resolved history").
- "all" / "watchlist" / "summary" → one-line signal per symbol.
- anything else → "I can only answer questions about your watchlist stocks…"

---

## 3. Frontend tasks (`frontend/`)

| File | Change |
|---|---|
| `frontend/src/lib/api.ts` | Add `sendChat({message, symbols, activeSymbol})` → `POST /api/v1/chat` (relative `/api`, same as other calls). |
| `frontend/src/types/api.ts` | Add `ChatRequest` / `ChatResponse` types. |
| `frontend/src/components/chat/ChatPanel.tsx` | **New.** Floating button → slide-over panel: message list, input, disclaimer footer. |
| `frontend/src/app/page.tsx` | Render `<ChatPanel symbols={symbols} activeSymbol={activeSymbol} />` — `symbols` already comes from `useWatchlist()`, `activeSymbol` from existing state. |

UI rules:
- Disclaimer text visible in the panel header/footer **and** each reply is
  safe to append it server-side (already in `disclaimer` field — render it).
- Show a small "AI estimate" chip + `model_version`/`data_as_of` under replies
  for honesty.
- Loading state while POST is in flight; error state with Retry.
- Keep it dark-theme consistent (slate/amber classes already in use).

---

## 4. Env vars (add to `.env.example`, names only)

```
LLM_API_KEY=
LLM_MODEL=
LLM_BASE_URL=
MOCK_LLM=
```

`MOCK_LLM=true` → demo works with zero keys (fallback answers only).

---

## 5. Timeline (10-hour hackathon) & Cut Rule

| Hours | Work |
|---|---|
| 0–1 | `llm_client.py` + `chat_service.py` fallback + endpoint + curl test |
| 1–2 | `ChatPanel.tsx` + wire into `page.tsx` + disclaimer |
| 2–3 | Polish: sources chip, loading/error, mobile layout |
| 3+  | Buffer / demo rehearsal |

**Cut rule:** if core chart / signal arrows / reliability panels are not
done by hour 5, **cut the chatbot entirely** — it's a bonus feature. If core
is done early, ship chatbot with `MOCK_LLM=true` fallback first, add the real
LLM key only if time remains. The fallback alone is a valid demo.

**Demo script:** open app → pick OGDC → ask "should I buy OGDC?" → bot answers
with signal + hit rate + disclaimer. Ask "what's the weather?" → polite refusal.
