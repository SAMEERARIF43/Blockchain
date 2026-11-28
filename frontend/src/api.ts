import type {
  HistoryResponse,
  MetricsResponse,
  PricesResponse,
  SignalBatchResponse,
  SymbolInfo,
} from './types'

const BASE = '/api/v1'

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) {
    const body = await res.text()
    throw new Error(body || `Request failed: ${res.status}`)
  }
  return res.json() as Promise<T>
}

export function fetchSymbols(): Promise<{ count: number; symbols: SymbolInfo[] }> {
  return getJson('/symbols')
}

export function fetchSignals(symbols: string[]): Promise<SignalBatchResponse> {
  return getJson(`/signals?symbols=${symbols.join(',')}`)
}

export function fetchPrices(symbol: string, limit = 750): Promise<PricesResponse> {
  return getJson(`/prices/${symbol}?limit=${limit}`)
}

export function fetchHistory(symbol: string, limit = 60): Promise<HistoryResponse> {
  return getJson(`/signals/${symbol}/history?limit=${limit}`)
}

export function fetchMetrics(): Promise<MetricsResponse> {
  return getJson('/metrics')
}
