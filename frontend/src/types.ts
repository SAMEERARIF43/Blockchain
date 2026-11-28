export type Direction = 'likely_up' | 'likely_down' | 'no_clear_direction'
export type SignalStatus = 'green' | 'red' | 'pending' | 'neutral'

export interface CalibrationInfo {
  method: string
  version: string
  cal_start: string
  cal_end: string
  sample_size: number
}

export interface SymbolSignal {
  symbol: string
  direction: Direction
  probability_up: number
  model_version: string
  signal_date: string
  as_of: string
  past_hit_rate: number | null
  past_signal_count: number
  history_note: string | null
  calibration: CalibrationInfo
}

export interface SignalBatchResponse {
  disclaimer: string
  model_version: string
  as_of: string
  signals: SymbolSignal[]
}

export interface SymbolInfo {
  symbol: string
  company_name: string
  sector: string
  usable_rows: number
  min_date: string
  max_date: string
  quality_status: string
}

export interface Candle {
  time: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface PricesResponse {
  symbol: string
  count: number
  candles: Candle[]
}

export interface HistoricalSignalItem {
  symbol: string
  signal_date: string
  target_date: string | null
  horizon: number
  direction: Direction
  probability_up: number
  model_version: string
  fold_id: string
  status: SignalStatus
  is_resolved: boolean
}

export interface HistoryResponse {
  symbol: string
  model_version: string
  pending_signals: HistoricalSignalItem[]
  resolved_signals: HistoricalSignalItem[]
}

export interface MetricsResponse {
  model_version: string
  data_as_of: string
  horizon: number
  thresholds: { likely_up: number; likely_down: number }
  metrics: Record<string, unknown>
  calibration: CalibrationInfo
}
