"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  fetchPrices,
  fetchReliability,
  fetchSignalHistory,
  fetchSignals,
  fetchStocks,
} from "@/lib/api"
import { Stock } from "@/types/api"
import StockPicker from "@/components/watchlist/StockPicker"
import PriceChart from "@/components/charts/PriceChart"
import ReliabilityPanels from "@/components/charts/ReliabilityPanels"
import SignalPanel from "@/components/signals/SignalPanel"
import LoadingSkeleton from "@/components/ui/LoadingSkeleton"
import ApiError from "@/components/ui/ApiError"
import { useWatchlist } from "@/hooks/useWatchlist"
import type { HistoricalSignal } from "@/types/api"

const DEFAULT_RANGE: "1M" | "3M" | "6M" | "1Y" = "3M"

export default function HomePage() {
  const [stocks, setStocks] = useState<Stock[]>([])
  const [stocksLoading, setStocksLoading] = useState(true)
  const [stocksError, setStocksError] = useState<string | null>(null)

  const { symbols, error: watchlistError } = useWatchlist()
  const [activeSymbol, setActiveSymbol] = useState<string | null>(null)
  const [activeStock, setActiveStock] = useState<Stock | null>(null)

  // ---- Chart data ----
  const [range, setRange] = useState<"1M" | "3M" | "6M" | "1Y">(DEFAULT_RANGE)
  const [pricesLoading, setPricesLoading] = useState(false)
  const [pricesError, setPricesError] = useState<string | null>(null)
  const [candles, setCandles] = useState<{
    date: string
    open: number
    high: number
    low: number
    close: number
    volume: number
    sma20: number | null
    sma50: number | null
  }[]>([])
  const [dataAsOf, setDataAsOf] = useState<string | null>(null)

  // ---- Signal data ----
  const [signalsLoading, setSignalsLoading] = useState(false)
  const [signalsError, setSignalsError] = useState<string | null>(null)
  const [signalsUnavailable, setSignalsUnavailable] = useState(false)
  const [allSignals, setAllSignals] = useState<{
    symbol: string
    signal_date: string
    direction: string
    display_direction: string
    probability_up: number
    probability_down: number
    status: string
    model_version: string
    data_as_of: string
  }[]>([])
  const [signalsHistory, setSignalsHistory] = useState<HistoricalSignal[]>([])
  const [signalPanelOpen, setSignalPanelOpen] = useState(false)

  // ---- Reliability ----
  const [reliability, setReliability] = useState<{
    symbol: string
    horizon: string
    sample_size: number
    hit_rate: number | null
    brier_score: number | null
    ece: number | null
    baseline_accuracy: number
  } | null>(null)

  const loadStocks = useCallback(async () => {
    setStocksLoading(true)
    setStocksError(null)
    try {
      const data = await fetchStocks()
      setStocks(data.stocks)
    } catch (err) {
      setStocksError(err instanceof Error ? err.message : "Unknown error loading stocks")
    } finally {
      setStocksLoading(false)
    }
  }, [])

  useEffect(() => {
    loadStocks()
  }, [loadStocks])

  const handleRetryStocks = () => loadStocks()

  const handleSelectSymbol = (symbol: string, stock: Stock) => {
    setActiveSymbol(symbol)
    setActiveStock(stock)
    const sig = allSignals.find((s) => s.symbol === symbol)
    if (sig) {
      setSignalPanelOpen(true)
    }
  }

  // Fetch prices for active symbol
  useEffect(() => {
    if (!activeSymbol) {
      setCandles([])
      setDataAsOf(null)
      return
    }
    let cancelled = false
    const load = async () => {
      setPricesLoading(true)
      setPricesError(null)
      try {
        const priceData = await fetchPrices({
          symbol: activeSymbol,
          range,
          includeMa: true,
          includeSignals: false,
        })
        if (cancelled) return
        setCandles(priceData.candles)
        setDataAsOf(priceData.data_as_of)
      } catch (err) {
        if (cancelled) return
        setPricesError(err instanceof Error ? err.message : "Failed to load price data")
      } finally {
        if (!cancelled) setPricesLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [activeSymbol, range])

  // Fetch signal history + reliability for active symbol
  useEffect(() => {
    if (!activeSymbol) {
      setSignalsHistory([])
      setReliability(null)
      setSignalsUnavailable(false)
      return
    }
    let cancelled = false
    const load = async () => {
      setSignalsLoading(true)
      setSignalsError(null)
      setSignalsUnavailable(false)
      try {
        const [historyData, reliabilityData] = await Promise.all([
          fetchSignalHistory(activeSymbol),
          fetchReliability(activeSymbol),
        ])
        if (cancelled) return
        setSignalsHistory(historyData.signals)
        setReliability(reliabilityData)
      } catch (err) {
        if (cancelled) return
        setSignalsError(err instanceof Error ? err.message : "Failed to load signal data")
        setSignalsUnavailable(true)
      } finally {
        if (!cancelled) {
          setSignalsLoading(false)
        }
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [activeSymbol])

  // Fetch current signals for watchlist and open signal panel once
  useEffect(() => {
    if (symbols.length === 0) return
    let cancelled = false
    const load = async () => {
      setSignalsLoading(true)
      setSignalsError(null)
      try {
        const data = await fetchSignals(symbols)
        if (cancelled) return
        setAllSignals(data.signals)
      } catch (err) {
        if (cancelled) return
        setSignalsError(err instanceof Error ? err.message : "Failed to load signals")
      } finally {
        if (!cancelled) setSignalsLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [symbols])

  const handleRetryChartData = useCallback(async () => {
    if (!activeSymbol) return
    setPricesError(null)
    setSignalsError(null)
    setSignalsUnavailable(false)
    try {
      await Promise.all([
        fetchPrices({ symbol: activeSymbol, range, includeMa: true, includeSignals: false }),
        fetchSignalHistory(activeSymbol),
        fetchReliability(activeSymbol),
      ])
    } catch (err) {
      setPricesError(err instanceof Error ? err.message : "Retry failed")
      setSignalsError(err instanceof Error ? err.message : "Retry failed")
      setSignalsUnavailable(true)
    }
  }, [activeSymbol, range])

  const activeSignal = activeSymbol
    ? allSignals.find((s) => s.symbol === activeSymbol)
    : null

  if (stocksLoading) {
    return (
      <main className="max-w-7xl mx-auto p-6">
        <LoadingSkeleton />
      </main>
    )
  }

  if (stocksError) {
    return (
      <main className="max-w-7xl mx-auto p-6">
        <ApiError message={stocksError} onRetry={handleRetryStocks} />
      </main>
    )
  }

  return (
    <main className="max-w-7xl mx-auto p-6 space-y-6">
      {/* Watchlist + Signal Query bar */}
      <div className="flex flex-col lg:flex-row gap-6">
        <div className="lg:w-72 flex-shrink-0">
          <StockPicker
            stocks={stocks}
            onSelectSymbol={handleSelectSymbol}
          />
        </div>

        {/* Main chart workspace */}
        <div className="flex-1 min-w-0 space-y-6">
          {/* Symbol info + controls */}
          {activeSymbol && activeStock && (
            <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">
                    {activeStock.symbol} — {activeStock.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    ISIN: PK09729101018 &nbsp;|&nbsp; Sector: {activeStock.sector} &nbsp;|&nbsp;
                    Shares Out: 4.38B
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                  <span className="text-green-400">+2.45</span>
                  <span className="text-green-400">(+1.51%)</span>
                  <span className="text-slate-500">· data_as_of: 2026-02-28</span>
                </div>
              </div>

              {/* Horizon + indicator toggles */}
              <div className="flex items-center gap-3 mb-4">
                <div className="flex items-center gap-1 text-xs text-slate-400">
                  <span className="font-semibold">HORIZON</span>
                </div>
                <div className="flex gap-1">
                  {["1M", "3M", "6M", "1Y"].map((r) => (
                    <button
                      key={r}
                      onClick={() => setRange(r as "1M" | "3M" | "6M" | "1Y")}
                      className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                        r === range
                          ? "bg-blue-600 border-blue-600 text-white"
                          : "bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <div className="h-4 w-px bg-slate-700 mx-2" />
                <label className="flex items-center gap-1 cursor-user select-none text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={true}
                    readOnly
                    className="rounded text-blue-600 bg-slate-800 border-slate-600"
                  />
                  SMA 20 (PKR 158.48)
                </label>
                <label className="flex items-center gap-1 cursor-user select-none text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={false}
                    readOnly
                    className="rounded text-purple-600 bg-slate-800 border-slate-600"
                  />
                  SMA 50 (PKR 151.18)
                </label>
                <label className="flex items-center gap-1 cursor-user select-none text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={true}
                    readOnly
                    className="rounded text-gray-400 bg-slate-800 border-slate-600"
                  />
                  Volume
                </label>
                <label className="flex items-center gap-1 cursor-user select-none text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={true}
                    readOnly
                    className="rounded text-amber-500 bg-slate-800 border-slate-600"
                  />
                  Historical Signals
                </label>
              </div>

              {/* Price chart */}
              <div className="rounded-lg border border-slate-700 bg-slate-900/50 overflow-hidden">
                {pricesLoading && (
                  <div className="h-96 flex items-center justify-center">
                    <LoadingSkeleton className="w-48" />
                  </div>
                )}
                {!pricesLoading && candles.length === 0 && !pricesError && (
                  <div className="h-96 flex items-center justify-center">
                    <p className="text-sm text-slate-500">
                      No price data available for {activeSymbol} in the {range} range.
                    </p>
                  </div>
                )}
                {!pricesLoading && candles.length > 0 && (
                  <PriceChart
                    symbol={activeSymbol}
                    candles={candles}
                    signals={signalsHistory}
                    range={range}
                    onRangeChange={setRange}
                  />
                )}
                {pricesError && (
                  <div className="p-4 rounded bg-red-900/10 border border-red-500/20">
                    <p className="text-sm text-red-400">{pricesError}</p>
                    <button
                      onClick={handleRetryChartData}
                      className="mt-2 px-3 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-500"
                    >
                      Retry
                    </button>
                  </div>
                )}
              </div>

              {/* Signal status panel (overlay on chart area) */}
              {!signalsUnavailable && signalPanelOpen && activeSignal && (
                <SignalPanel
                  signal={activeSignal}
                  reliability={reliability}
                  onClose={() => setSignalPanelOpen(false)}
                />
              )}
              {signalsUnavailable && candles.length > 0 && activeSymbol && (
                <div className="p-3 rounded bg-red-900/10 border border-red-500/20">
                  <p className="text-sm text-red-400">
                    Signal data unavailable for {activeSymbol}. Chart still shows delayed prices.
                  </p>
                  <button
                    onClick={handleRetryChartData}
                    className="mt-2 px-3 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-500"
                  >
                    Retry signal data
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Bottom row: 3 analytics panels */}
          <ReliabilityPanels
            symbol={activeSymbol ?? ""}
            reliability={reliability}
            history={signalsHistory}
          />
        </div>
      </div>

      {/* Watchlist errors */}
      {watchlistError && (
        <div className="rounded-xl border border-amber-500/20 bg-amber-900/10 p-4">
          <p className="text-sm text-amber-400">{watchlistError}</p>
        </div>
      )}
    </main>
  )
}
