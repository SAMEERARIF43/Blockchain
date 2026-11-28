/* Types matching the OpenAPI contract (contracts/openapi.json).
   Dev B owns these. Keep them in sync with the FastAPI schemas.
*/

export interface Stock {
  symbol: string
  name: string
  sector: string
  data_as_of: string
}

export interface StocksResponse {
  stocks: Stock[]
  data_as_of: string
}

export interface Candle {
  date: string
  open: number
  high: number
  low: number
  close: number
  volume: number
  sma20: number | null
  sma50: number | null
}

export interface PriceResponse {
  symbol: string
  name: string | null
  range: string
  data_as_of: string
  candles: Candle[]
  indicators: Record<string, unknown> | null
}

export interface SignalItem {
  symbol: string
  signal_date: string
  direction: string // "UP" | "DOWN" | "no clear direction"
  display_direction: string // "likely UP" | "likely DOWN" | "no clear direction"
  probability_up: number
  probability_down: number
  status: string // "new" | "resolved"
  model_version: string
  data_as_of: string
}

export interface SignalsQueryRequest {
  symbols: string[]
  horizon?: string
}

export interface SignalsQueryResponse {
  as_of: string
  model_version: string
  horizon: string
  signals: SignalItem[]
  disclaimer: string
}

export interface HistoricalSignal {
  signal_date: string
  direction: string
  probability_up: number
  outcome: string // "correct" | "incorrect" | "pending"
  fold_id: string
  train_cutoff: string
}

export interface SignalHistoryResponse {
  symbol: string
  horizon: string
  signals: HistoricalSignal[]
}

export interface ReliabilityResponse {
  symbol: string
  horizon: string
  sample_size: number
  hit_rate: number | null
  brier_score: number | null
  ece: number | null
  baseline_accuracy: number
}

export interface ChatRequest {
  message: string
  symbols: string[]
  active_symbol?: string | null
}

export interface ChatResponse {
  reply: string
  sources: string[]
  model_version: string
  data_as_of: string
  disclaimer: string
}

/* Standard error envelope from the API */
export interface ApiError {
  error: {
    code: string
    message: string
  }
}
