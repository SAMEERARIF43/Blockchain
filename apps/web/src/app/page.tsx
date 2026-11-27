"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  fetchPrices,
  fetchReliability,
  fetchSignalHistory,
  fetchSignals,
  fetchStocks,
  healthCheck,
} from "@/lib/api"
import { Stock } from "@/types/api"
import StockPicker from "@/components/watchlist/StockPicker"
import WatchlistTabs from "@/components/watchlist/WatchlistTabs"
import LoadingSkeleton from "@/components/ui/LoadingSkeleton"
import ApiError from "@/components/ui/ApiError"
import PriceChart from "@/components/charts/PriceChart"
import SignalDialog from "@/components/signals/SignalDialog"
import ReliabilityPanels from "@/components/charts/ReliabilityPanels"
import { useWatchlist } from "@/hooks/useWatchlist"
import type { HistoricalSignal } from "@/types/api"

const DEFAULT_RANGE: "1M" | "3M" | "6M" | "1Y" = "3M"

export default function HomePage() {
  const [stocks, setStocks] = useState<Stock[]>([])
  const [stocksLoading, setStocksLoading] = useState(true)
  const [stocksError, setStocksError] = useState<string | null>(null)

  const { symbols, error: watchlistError } = useWatchlist()
  const [activeSymbol, setActiveSymbol] = useState<string | null>(null)

  // ---- Chart (price) data for the active symbol ----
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
  }[]>([])
  const [dataAsOf, setDataAsOf] = useState<string | null>(null)

  // ---- Signal data (current signals for all watchlist + history for active) ----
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
  const [signalDialogOpen, setSignalDialogOpen] = useState(false)
  const dialogOpenedRef = useRef(false)

  // ---- Reliability for the active symbol ----
  const [reliabilityLoading, setReliabilityLoading] = useState(false)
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

  const handleSelectSymbol = (symbol: string) => {
    setActiveSymbol(symbol)
    setSignalDialogOpen(false)
  }

  // Fetch prices (candles) for the active symbol. Chart works even if signals fail.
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
        setPricesError(
          err instanceof Error ? err.message : "Failed to load price data",
        )
      } finally {
        if (!cancelled) setPricesLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [activeSymbol, range])

  // Fetch signal history + reliability for the active symbol.
  // Kept separate from prices so a signal failure does not break the chart.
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
      setReliabilityLoading(true)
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
        // Chart stays usable; show a clear "signal unavailable" message.
        setSignalsError(
          err instanceof Error ? err.message : "Failed to load signal data",
        )
        setSignalsUnavailable(true)
      } finally {
        if (!cancelled) {
          setSignalsLoading(false)
          setReliabilityLoading(false)
        }
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [activeSymbol])

  // Retry price + signal data for the active symbol.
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
      // Prices are loaded by the range effect; just clear error flags here.
    } catch (err) {
      setPricesError(err instanceof Error ? err.message : "Retry failed")
      setSignalsError(err instanceof Error ? err.message : "Retry failed")
      setSignalsUnavailable(true)
    }
  }, [activeSymbol, range])

  // Fetch current signals for the whole watchlist and open the pop-up once.
  useEffect(() => {
    if (symbols.length === 0 || dialogOpenedRef.current) return
    let cancelled = false
    const load = async () => {
      setSignalsLoading(true)
      setSignalsError(null)
      try {
        const data = await fetchSignals(symbols)
        if (cancelled) return
        setAllSignals(data.signals)
        if (!dialogOpenedRef.current) {
          dialogOpenedRef.current = true
          setSignalDialogOpen(true)
        }
      } catch (err) {
        if (cancelled) return
        setSignalsError(
          err instanceof Error ? err.message : "Failed to load signals",
        )
      } finally {
        if (!cancelled) setSignalsLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [symbols])

  const activeStock = stocks.find((s) => s.symbol === activeSymbol)

  if (stocksLoading) {
    return (
      <main className="max-w-2xl mx-auto p-6">
        <LoadingSkeleton />
      </main>
    )
  }

  if (stocksError) {
    return (
      <main className="max-w-2xl mx-auto p-6">
        <ApiError message={stocksError} onRetry={handleRetryStocks} />
      </main>
    )
  }

  return (
    <main className="max-w-2xl mx-auto p-6 space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4">
          <StockPicker stocks={stocks} />
        </div>
        <div className="lg:col-span-8">
          <WatchlistTabs
            stocks={stocks}
            onSelectSymbol={handleSelectSymbol}
            activeSymbol={activeSymbol}
          />
        </div>
      </section>

      {/* Watchlist-level errors */}
      {watchlistError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-800">{watchlistError}</p>
        </div>
      )}

      {/* Active stock workspace */}
      {activeSymbol && activeStock && (
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {activeStock.symbol} — {activeStock.name}
              </h2>
              <p className="text-sm text-gray-600">
                Data as of {dataAsOf ?? activeStock.data_as_of}
              </p>
            </div>
            {signalsUnavailable && (
              <span className="text-xs font-medium text-red-700 bg-red-50 px-2 py-1 rounded">
                Signal data unavailable — chart still shows delayed prices
              </span>
            )}
          </div>

          {/* Price chart — always renders when candles are available. */}
          {pricesLoading && (
            <div className="rounded-xl border border-gray-200 bg-white p-6">
              <LoadingSkeleton />
            </div>
          )}
          {!pricesLoading && candles.length === 0 && !pricesError && (
            <div className="rounded-xl border border-gray-200 bg-white p-6">
              <p className="text-sm text-gray-500">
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
              includeMa={true}
              onRangeChange={setRange}
            />
          )}
          {pricesError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm text-red-800">{pricesError}</p>
              <button
                onClick={handleRetryChartData}
                className="mt-2 px-4 py-2 bg-red-600 text-white rounded text-sm hover:bg-red-700"
              >
                Retry
              </button>
            </div>
          )}

          {/* Signal history load/skeleton state for the active symbol. */}
          {signalsLoading && candles.length > 0 && (
            <div className="rounded-xl border border-gray-200 bg-white p-6">
              <LoadingSkeleton />
              <p className="mt-2 text-xs text-gray-500">Loading signal track record…</p>
            </div>
          )}
          {/* "signal unavailable" message — chart still works. */}
          {signalsUnavailable && candles.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm text-red-800">
                Signal data unavailable for {activeSymbol}. The price chart still
                shows delayed daily data.
              </p>
              <button
                onClick={handleRetryChartData}
                className="mt-2 px-4 py-2 bg-red-600 text-white rounded text-sm hover:bg-red-700"
              >
                Retry signal data
              </button>
            </div>
          )}

          <ReliabilityPanels
            symbol={activeSymbol}
            reliability={reliability}
            history={signalsHistory}
          />
        </section>
      )}

      {/* Signal pop-up modal (opens once after watchlist query succeeds)} */}
      <SignalDialog
        open={signalDialogOpen}
        signals={allSignals}
        reliabilityBySymbol={reliability ? { [activeSymbol ?? ""]: reliability } : {}}
        activeSymbol={activeSymbol}
        onClose={() => setSignalDialogOpen(false)}
      />
    </main>
  )
}
