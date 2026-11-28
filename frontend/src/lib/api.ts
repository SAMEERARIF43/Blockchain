/* Typed API client using env base URL. Handles the standard error envelope.
   Dev B owns this. Called by hooks/components throughout the app.
*/

import type {
  ApiError,
  ChatResponse,
  PriceResponse,
  ReliabilityResponse,
  SignalsQueryResponse,
  StocksResponse,
} from "@/types/api"

// Relative base: the browser only ever talks to one origin.
// In dev, Next.js rewrites proxy /api/* to the FastAPI backend (see next.config.js).
// In production, FastAPI serves both the static export and /api/v1/* on one port.
const API_BASE_URL =
  typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_BASE_URL
    ? process.env.NEXT_PUBLIC_API_BASE_URL
    : ""

export class ApiErrorWithStatus extends Error {
  constructor(public status: number, public error: ApiError) {
    super(error.error.message)
    this.name = "ApiErrorWithStatus"
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body: ApiError = await response.json().catch(() => ({
      error: { code: "unknown", message: `Request failed with status ${response.status}` },
    }))
    throw new ApiErrorWithStatus(response.status, body)
  }
  return response.json()
}

export async function fetchStocks(): Promise<StocksResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/stocks`, { cache: "no-store" })
  return handleResponse<StocksResponse>(res)
}

export async function healthCheck(): Promise<{ status: string }> {
  const res = await fetch(`${API_BASE_URL}/api/v1/health`, { cache: "no-store" })
  return handleResponse<{ status: string }>(res)
}

export async function fetchPrices({
  symbol,
  range = "3M",
  includeMa = true,
  includeSignals = false,
}: {
  symbol: string
  range?: "1M" | "3M" | "6M" | "1Y"
  includeMa?: boolean
  includeSignals?: boolean
}): Promise<PriceResponse> {
  const params = new URLSearchParams({
    range,
    include_ma: String(includeMa),
    include_signals: String(includeSignals),
  })
  const res = await fetch(
    `${API_BASE_URL}/api/v1/stocks/${encodeURIComponent(symbol)}/prices?${params}`,
    { cache: "no-store" },
  )
  return handleResponse<PriceResponse>(res)
}

export async function fetchSignals(symbols: string[]): Promise<SignalsQueryResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/signals/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ symbols, horizon: "1d" }),
    cache: "no-store",
  })
  return handleResponse<SignalsQueryResponse>(res)
}

export async function sendChat({
  message,
  symbols,
  activeSymbol,
}: {
  message: string
  symbols: string[]
  activeSymbol?: string | null
}): Promise<ChatResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, symbols, active_symbol: activeSymbol ?? null }),
    cache: "no-store",
  })
  return handleResponse<ChatResponse>(res)
}

export async function fetchSignalHistory(symbol: string): Promise<{
  symbol: string
  horizon: string
  signals: {
    signal_date: string
    direction: string
    probability_up: number
    outcome: string
    fold_id: string
    train_cutoff: string
  }[]
}> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/signals/${encodeURIComponent(symbol)}/history?horizon=1d`,
    { cache: "no-store" },
  )
  return handleResponse(res)
}

export async function fetchReliability(symbol: string): Promise<ReliabilityResponse> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/signals/${encodeURIComponent(symbol)}/reliability?horizon=1d`,
    { cache: "no-store" },
  )
  return handleResponse<ReliabilityResponse>(res)
}
