"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  fetchPrices,
  fetchReliability,
  fetchSignalHistory,
  fetchSignals,
  fetchStocks,
} from "@/lib/api"
import type { Candle, HistoricalSignal, ReliabilityResponse, SignalItem, Stock } from "@/types/api"
import { useWatchlist } from "@/hooks/useWatchlist"
import StockPicker from "@/components/watchlist/StockPicker"
import PriceChart from "@/components/charts/PriceChart"
import ReliabilityPanels from "@/components/charts/ReliabilityPanels"
import SignalPanel from "@/components/signals/SignalPanel"
import LoadingSkeleton from "@/components/ui/LoadingSkeleton"
import ApiError from "@/components/ui/ApiError"
import LearningGuide from "@/components/education/LearningGuide"
import ConfidenceExplorer from "@/components/education/ConfidenceExplorer"
import FeatureBreakdown from "@/components/education/FeatureBreakdown"
import ChatPanel from "@/components/chat/ChatPanel"

const SYMBOL_ORDER = [
  "OGDC", "HBL", "MEBL", "FFC", "LUCK", "EFERT", "MARI", "MCB",
  "POL", "PPL", "PSO", "SYS", "UBL", "BAHL", "HUBC",
]
type PriceRange = "1M" | "3M" | "6M" | "1Y"

export default function SignalLabDashboard() {
  const [stocks, setStocks] = useState<Stock[]>([])
  const [stocksLoading, setStocksLoading] = useState(true)
  const [stocksError, setStocksError] = useState<string | null>(null)
  const [stocksAsOf, setStocksAsOf] = useState<string | null>(null)
  const { symbols, error: watchlistError, add, remove, canAdd } = useWatchlist()

  const [activeSymbol, setActiveSymbol] = useState<string | null>("OGDC")
  const [range, setRange] = useState<PriceRange>("3M")
  const [candles, setCandles] = useState<Candle[]>([])
  const [pricesLoading, setPricesLoading] = useState(false)
  const [pricesError, setPricesError] = useState<string | null>(null)
  const [dataAsOf, setDataAsOf] = useState<string | null>(null)

  const [allSignals, setAllSignals] = useState<SignalItem[]>([])
  const [modelVersion, setModelVersion] = useState<string | null>(null)
  const [signalsAsOf, setSignalsAsOf] = useState<string | null>(null)
  const [currentSignalsLoading, setCurrentSignalsLoading] = useState(false)
  const [currentSignalsError, setCurrentSignalsError] = useState<string | null>(null)
  const [history, setHistory] = useState<HistoricalSignal[]>([])
  const [reliability, setReliability] = useState<ReliabilityResponse | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [signalPanelOpen, setSignalPanelOpen] = useState(false)

  const orderedStocks = useMemo(() => [...stocks].sort((a, b) => {
    const indexA = SYMBOL_ORDER.indexOf(a.symbol)
    const indexB = SYMBOL_ORDER.indexOf(b.symbol)
    return (indexA < 0 ? SYMBOL_ORDER.length : indexA) - (indexB < 0 ? SYMBOL_ORDER.length : indexB)
  }), [stocks])
  const activeStock = orderedStocks.find((stock) => stock.symbol === activeSymbol) ?? null
  const activeSignal = allSignals.find((signal) => signal.symbol === activeSymbol) ?? null

  const loadStocks = useCallback(async () => {
    setStocksLoading(true)
    setStocksError(null)
    try {
      const response = await fetchStocks()
      setStocks(response.stocks)
      setStocksAsOf(response.data_as_of)
      if (response.stocks.length === 0) setStocksError("The API returned no symbols to explore.")
    } catch (error) {
      setStocksError(error instanceof Error ? error.message : "Unable to load listed symbols.")
    } finally {
      setStocksLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchStocks()
      .then((response) => {
        if (cancelled) return
        setStocks(response.stocks)
        setStocksAsOf(response.data_as_of)
        if (response.stocks.length === 0) setStocksError("The API returned no symbols to explore.")
      })
      .catch((error: unknown) => {
        if (!cancelled) setStocksError(error instanceof Error ? error.message : "Unable to load listed symbols.")
      })
      .finally(() => {
        if (!cancelled) setStocksLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (orderedStocks.length === 0) return
    let cancelled = false
    async function loadCurrentSignals() {
      setCurrentSignalsLoading(true)
      setCurrentSignalsError(null)
      try {
        const response = await fetchSignals(orderedStocks.map((stock) => stock.symbol))
        if (cancelled) return
        setAllSignals(response.signals)
        setModelVersion(response.model_version)
        setSignalsAsOf(response.as_of)
      } catch (error) {
        if (cancelled) return
        setCurrentSignalsError(error instanceof Error ? error.message : "Unable to load current signals.")
      } finally {
        if (!cancelled) setCurrentSignalsLoading(false)
      }
    }
    void loadCurrentSignals()
    return () => { cancelled = true }
  }, [orderedStocks])

  useEffect(() => {
    if (!activeSymbol) return
    let cancelled = false
    async function loadPrices() {
      setPricesLoading(true)
      setPricesError(null)
      try {
        const response = await fetchPrices({ symbol: activeSymbol!, range, includeMa: true, includeSignals: false })
        if (cancelled) return
        setCandles(response.candles)
        setDataAsOf(response.data_as_of)
      } catch (error) {
        if (cancelled) return
        setPricesError(error instanceof Error ? error.message : "Unable to load price history.")
      } finally {
        if (!cancelled) setPricesLoading(false)
      }
    }
    void loadPrices()
    return () => { cancelled = true }
  }, [activeSymbol, range])

  useEffect(() => {
    if (!activeSymbol) return
    let cancelled = false
    async function loadHistory() {
      setHistoryLoading(true)
      setHistoryError(null)
      try {
        const [historyResponse, reliabilityResponse] = await Promise.all([
          fetchSignalHistory(activeSymbol!),
          fetchReliability(activeSymbol!),
        ])
        if (cancelled) return
        setHistory(historyResponse.signals)
        setReliability(reliabilityResponse)
      } catch (error) {
        if (cancelled) return
        setHistoryError(error instanceof Error ? error.message : "Unable to load historical signal data.")
        setHistory([])
        setReliability(null)
      } finally {
        if (!cancelled) setHistoryLoading(false)
      }
    }
    void loadHistory()
    return () => { cancelled = true }
  }, [activeSymbol])

  const retryPrices = useCallback(async () => {
    if (!activeSymbol) return
    setPricesLoading(true)
    setPricesError(null)
    try {
      const response = await fetchPrices({ symbol: activeSymbol, range, includeMa: true, includeSignals: false })
      setCandles(response.candles)
      setDataAsOf(response.data_as_of)
    } catch (error) {
      setPricesError(error instanceof Error ? error.message : "Unable to reload price history.")
    } finally {
      setPricesLoading(false)
    }
  }, [activeSymbol, range])

  function selectSymbol(symbol: string) {
    setActiveSymbol(symbol)
    setSignalPanelOpen(true)
  }

  const retryHistory = useCallback(async () => {
    if (!activeSymbol) return
    setHistoryLoading(true)
    setHistoryError(null)
    try {
      const [historyResponse, reliabilityResponse] = await Promise.all([
        fetchSignalHistory(activeSymbol),
        fetchReliability(activeSymbol),
      ])
      setHistory(historyResponse.signals)
      setReliability(reliabilityResponse)
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : "Unable to reload historical signal data.")
    } finally {
      setHistoryLoading(false)
    }
  }, [activeSymbol])

  if (stocksLoading) return <main className="app-shell"><LoadingSkeleton /></main>
  if (stocksError) {
    return (
      <main className="app-shell">
        <ApiError message={stocksError} onRetry={() => void loadStocks()} />
      </main>
    )
  }

  const activeDataAsOf = dataAsOf ?? activeSignal?.data_as_of ?? signalsAsOf ?? stocksAsOf ?? "Not reported"
  const activeModel = activeSignal?.model_version ?? modelVersion ?? "Model version unavailable"

  return (
    <main className="app-shell">
      <section className="hero-panel">
        <div className="hero-copy">
          <span className="eyebrow">PSX · Daily research dashboard</span>
          <h1>Understand the signal.<br /><span>See the evidence.</span></h1>
          <p>Explore delayed end-of-day Pakistan Stock Exchange data, one-day probability estimates, and how historical predictions performed.</p>
        </div>
        <div className="hero-status">
          <span className="status-dot" aria-hidden="true" />
          <span>Research view</span>
          <p>No execution or investment advice</p>
        </div>
      </section>

      <LearningGuide />

      <section className="trust-strip" aria-label="Model and data details">
        <div><span>Active model</span><strong title={activeModel}>{activeModel}</strong></div>
        <div><span>Data as of</span><strong>{activeDataAsOf}</strong></div>
        <div><span>Forecast horizon</span><strong>1 trading day</strong></div>
        <div><span>Universe</span><strong>{orderedStocks.length} listed symbols</strong></div>
      </section>

      <div className="dashboard-grid">
        <aside className="sidebar-column">
          <StockPicker
            stocks={orderedStocks}
            activeSymbol={activeSymbol}
            selectedSymbols={symbols}
            canAdd={canAdd}
            watchlistError={watchlistError}
            onSelectSymbol={selectSymbol}
            onToggleWatchlist={(symbol, selected) => selected ? remove(symbol) : add(symbol)}
          />
        </aside>

        <div className="main-column">
          <section className="card active-symbol-card">
            <div className="active-symbol-heading">
              <div>
                <span className="eyebrow">{activeStock?.sector ?? "PSX listed equity"}</span>
                <h2>{activeStock?.symbol ?? "Select a symbol"} <span>{activeStock?.name}</span></h2>
              </div>
              <span className="data-chip">Price history · {range}</span>
            </div>
            <div className="chart-legend">
              <span><i className="legend-swatch candle-up" /> Daily close</span>
              <span><i className="legend-swatch sma20" /> 20-day SMA</span>
              <span><i className="legend-swatch sma50" /> 50-day SMA</span>
              <span><i className="legend-swatch volume" /> Volume</span>
              <span><i className="legend-swatch signal-mark" /> Historical signal</span>
            </div>
            <div className="chart-frame">
              {pricesLoading ? <div className="chart-skeleton"><LoadingSkeleton /></div> : null}
              {!pricesLoading && pricesError ? (
                <div className="inline-error" role="alert">
                  <p>{pricesError}</p>
                  <button type="button" className="button-secondary" onClick={() => void retryPrices()}>Retry price history</button>
                </div>
              ) : null}
              {!pricesLoading && !pricesError && candles.length === 0 ? (
                <p className="empty-note">No price history is available for {activeSymbol} in this range.</p>
              ) : null}
              {!pricesLoading && candles.length > 0 && activeSymbol ? (
                <PriceChart
                  symbol={activeSymbol}
                  candles={candles}
                  signals={history}
                  range={range}
                  onRangeChange={(next) => setRange(next)}
                />
              ) : null}
            </div>
          </section>

          <div className="insight-grid">
            <ConfidenceExplorer signal={activeSignal} history={history} />
            <section className="card current-signal-card">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">Latest model output</span>
                  <h2>Today’s estimate</h2>
                </div>
                <span className={`signal-pill ${activeSignal?.direction === "UP" ? "up" : activeSignal?.direction === "DOWN" ? "down" : "neutral"}`}>
                  {activeSignal?.display_direction ?? (currentSignalsLoading ? "Loading" : "Unavailable")}
                </span>
              </div>
              {activeSignal ? (
                <>
                  <div className="probability-pair">
                    <div><span>Probability up</span><strong>{(activeSignal.probability_up * 100).toFixed(1)}%</strong></div>
                    <div><span>Probability down</span><strong>{(activeSignal.probability_down * 100).toFixed(1)}%</strong></div>
                  </div>
                  <p className="fine-print">Issued {activeSignal.signal_date} · {activeSignal.status === "new" ? "Outcome pending" : "Historical result available"}</p>
                </>
              ) : (
                <p className="empty-note">
                  {currentSignalsError ?? (currentSignalsLoading ? "Fetching the latest available estimate…" : "No estimate was returned for this symbol.")}
                </p>
              )}
              {currentSignalsError && <p className="inline-error-text">{currentSignalsError}</p>}
            </section>
          </div>

          {historyError && (
            <div className="inline-error" role="alert">
              <p>Signal data unavailable for {activeSymbol}. Historical results could not be loaded: {historyError}</p>
              <button type="button" className="button-secondary" onClick={() => void retryHistory()}>Retry historical data</button>
            </div>
          )}
          {historyLoading && <div className="small-loading" role="status">Refreshing out-of-sample history…</div>}
          <ReliabilityPanels symbol={activeSymbol ?? ""} reliability={reliability} history={history} />
          <FeatureBreakdown candles={candles} />
        </div>
      </div>

      {watchlistError && <p className="watchlist-error" role="status">{watchlistError}</p>}

      <footer className="research-footer">
        <p><strong>Research and education only.</strong> Estimates are uncertain, historical results do not predict future outcomes, and this tool is not financial advice or a recommendation to buy or sell.</p>
        <p>Delayed daily data · Forecast horizon: 1 trading day · Active model: {activeModel} · Data as of: {activeDataAsOf}</p>
      </footer>

      {signalPanelOpen && activeSignal && (
        <SignalPanel signal={activeSignal} reliability={reliability} onClose={() => setSignalPanelOpen(false)} />
      )}

      <ChatPanel symbols={symbols} activeSymbol={activeSymbol} />
    </main>
  )
}
