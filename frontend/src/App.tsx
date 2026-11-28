import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchHistory, fetchMetrics, fetchPrices, fetchSignals, fetchSymbols } from './api'
import type { Candle, HistoricalSignalItem, MetricsResponse, SymbolInfo, SymbolSignal } from './types'
import PriceChart from './components/PriceChart'
import SignalPanel from './components/SignalPanel'
import SymbolSidebar from './components/SymbolSidebar'
import './App.css'

const REFRESH_MS = 60_000

export default function App() {
  const [symbols, setSymbols] = useState<SymbolInfo[]>([])
  const [signals, setSignals] = useState<Map<string, SymbolSignal>>(new Map())
  const [selected, setSelected] = useState<string>('')
  const [candles, setCandles] = useState<Candle[]>([])
  const [history, setHistory] = useState<HistoricalSignalItem[]>([])
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchMetrics()
      .then(setMetrics)
      .catch(() => {})
    fetchSymbols()
      .then((res) => {
        setSymbols(res.symbols)
        if (res.symbols.length > 0) setSelected((cur) => cur || res.symbols[0].symbol)
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false))
  }, [])

  const loadSignals = useCallback(async (syms: string[]) => {
    if (syms.length === 0) return
    try {
      const res = await fetchSignals(syms)
      setSignals(new Map(res.signals.map((s) => [s.symbol, s])))
    } catch (e) {
      setError(String(e))
    }
  }, [])

  useEffect(() => {
    if (symbols.length === 0) return
    const tickers = symbols.map((s) => s.symbol)
    loadSignals(tickers)
    const id = setInterval(() => loadSignals(tickers), REFRESH_MS)
    return () => clearInterval(id)
  }, [symbols, loadSignals])

  useEffect(() => {
    if (!selected) return
    let cancelled = false
    const load = () => {
      fetchPrices(selected)
        .then((res) => {
          if (!cancelled) setCandles(res.candles)
        })
        .catch((e) => setError(String(e)))
      fetchHistory(selected)
        .then((res) => {
          if (!cancelled) setHistory(res.resolved_signals)
        })
        .catch(() => {})
    }
    load()
    const id = setInterval(load, REFRESH_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [selected])

  const activeSignal = useMemo(() => signals.get(selected), [signals, selected])
  const selectedInfo = useMemo(
    () => symbols.find((s) => s.symbol === selected),
    [symbols, selected],
  )

  if (loading) return <div className="app-loading">Loading PSX Signal Lab…</div>

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">◈</span>
          <div>
            <h1>PSX Signal Lab</h1>
            <p>Delayed daily directional estimates · KSE-100 watchlist</p>
          </div>
        </div>
        <div className="topbar-meta">
          {metrics && <span className="meta-chip">model {metrics.model_version}</span>}
          {metrics && <span className="meta-chip">data as of {metrics.data_as_of}</span>}
          <span className="meta-chip live">auto-refresh 60s</span>
        </div>
      </header>

      {error && <div className="error-banner">{error} — is the backend running on :8000?</div>}

      <div className="layout">
        <SymbolSidebar
          symbols={symbols}
          signals={signals}
          selected={selected}
          onSelect={setSelected}
        />

        <main className="main">
          <section className="chart-card">
            <div className="chart-head">
              <div>
                <span className="chart-symbol">{selected}</span>
                {selectedInfo && <span className="chart-company">{selectedInfo.company_name}</span>}
              </div>
              <span className="chart-note">Daily candles · delayed data · educational only</span>
            </div>
            <PriceChart symbol={selected} candles={candles} signalDate={activeSignal?.signal_date} />
          </section>

          <section className="panel-row">
            <SignalPanel signal={activeSignal} history={history} />
            <div className="disclaimer-card">
              <div className="disclaimer-title">DISCLAIMER</div>
              <p>
                Signals indicate directional likelihood only and never promise profit.
                This is an educational statistical model — not investment advice.
                Out-of-sample hit rates reflect historical resolved signals and do not
                guarantee future performance. Slippage, liquidity, and macro events are
                not modeled.
              </p>
              {metrics && (
                <div className="thresholds">
                  <span className="meta-chip">likely_up ≥ {metrics.thresholds.likely_up}</span>
                  <span className="meta-chip">likely_down ≤ {metrics.thresholds.likely_down}</span>
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  )
}
