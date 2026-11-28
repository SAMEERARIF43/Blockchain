"use client"

import { useEffect, useRef, useCallback } from "react"
import {
  createChart,
  ColorType,
  type IChartApi,
} from "lightweight-charts"

import type { Candle } from "@/types/api"
import type { HistoricalSignal } from "@/types/api"

type Range = "1M" | "3M" | "6M" | "1Y"

const UP_COLOR = "#15803d" // green — resolved correct / up candle
const DOWN_COLOR = "#b91c1c" // red — resolved incorrect / down candle
const PENDING_COLOR = "#94a3b8" // slate — unresolved/pending
const SMA20_COLOR = "#22d3ee" // cyan — SMA20 overlay
const SMA50_COLOR = "#a855f7" // purple — SMA50 overlay

interface PriceChartProps {
  symbol: string
  candles: Candle[]
  signals: HistoricalSignal[]
  range: Range
  onRangeChange?: (range: Range) => void
}

/** Build marker data for historical signal arrows at signal date t. */
export function buildMarkers(signals: HistoricalSignal[]) {
  return signals.map((s) => {
    const isUp = s.direction === "UP"
    let color: string
    if (s.outcome === "correct") color = UP_COLOR
    else if (s.outcome === "incorrect") color = DOWN_COLOR
    else color = PENDING_COLOR
    return {
      time: s.signal_date,
      position: isUp ? ("belowBar" as const) : ("aboveBar" as const),
      shape: isUp ? ("arrowUp" as const) : ("arrowDown" as const),
      color,
      text: s.outcome !== "pending" ? `${Math.round(s.probability_up * 100)}%` : undefined,
    }
  })
}

/** Map API candles to candlestick series data. */
export function mapCandles(candles: Candle[]) {
  return candles.map((c) => ({
    time: c.date,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
  }))
}

/** Map API candles to volume histogram data. */
export function mapVolume(candles: Candle[]) {
  return candles.map((c) => ({
    time: c.date,
    value: c.volume,
    color: c.close >= c.open ? UP_COLOR : DOWN_COLOR,
  }))
}

/** Map API candles to SMA overlay data. */
export function mapSMA(candles: Candle[], field: "sma20" | "sma50") {
  return candles
    .filter((c) => (c as any)[field] != null)
    .map((c) => ({ time: c.date, value: (c as any)[field]! }))
}

export default function PriceChart({
  symbol,
  candles,
  signals,
  range,
  onRangeChange,
}: PriceChartProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const candleSeriesRef = useRef<any>(null)
  const volumeSeriesRef = useRef<any>(null)
  const sma20SeriesRef = useRef<any>(null)
  const sma50SeriesRef = useRef<any>(null)

  const updateChart = useCallback(() => {
    const chart = chartRef.current
    const candleSeries = candleSeriesRef.current
    const volumeSeries = volumeSeriesRef.current
    const sma20Series = sma20SeriesRef.current
    const sma50Series = sma50SeriesRef.current
    if (!chart || !candleSeries || !volumeSeries) return

    const candleData = candles.map((c) => ({
      time: c.date,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }))
    candleSeries.setData(candleData)

    const volumeData = candles.map((c) => ({
      time: c.date,
      value: c.volume,
      color: c.close >= c.open ? UP_COLOR : DOWN_COLOR,
    }))
    volumeSeries.setData(volumeData)

    if (sma20Series) {
      sma20Series.setData(mapSMA(candles, "sma20"))
    }
    if (sma50Series) {
      sma50Series.setData(mapSMA(candles, "sma50"))
    }

    candleSeries.setMarkers(buildMarkers(signals))
  }, [candles, signals])

  useEffect(() => {
    const container = chartContainerRef.current
    if (!container || chartRef.current) return

    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: "#0f172a" },
        textColor: "#94a3b8",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: "#1e293b" },
        horzLines: { color: "#1e293b" },
      },
      width: container.clientWidth || 700,
      height: 420,
      rightPriceScale: {
        scaleMargins: { top: 0.15, bottom: 0.25 },
        borderVisible: false,
      },
      leftPriceScale: {
        borderVisible: false,
      },
      timeScale: {
        timeVisible: true,
        borderVisible: false,
      },
      handleScroll: {
        vertTouchDrag: false,
        horzTouchDrag: false,
        mouseWheel: false,
      },
      crosshair: {
        mode: 1,
        vertLine: { color: "#64748b", width: 1, style: 2 },
        horzLine: { color: "#64748b", width: 1, style: 2 },
      },
    })
    chartRef.current = chart

    const candleSeries = chart.addCandlestickSeries({
      upColor: UP_COLOR,
      downColor: DOWN_COLOR,
      wickUpColor: UP_COLOR,
      wickDownColor: DOWN_COLOR,
      borderVisible: false,
      wickVisible: true,
      priceFormat: { type: "price", precision: 2 },
    })
    candleSeriesRef.current = candleSeries

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: "volume" },
      priceScaleId: "volume",
    })
    volumeSeriesRef.current = volumeSeries

    chart.priceScale("volume").applyOptions({ visible: false })

    const sma20Series = chart.addLineSeries({
      color: SMA20_COLOR,
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    })
    sma20SeriesRef.current = sma20Series

    const sma50Series = chart.addLineSeries({
      color: SMA50_COLOR,
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    })
    sma50SeriesRef.current = sma50Series

    updateChart()

    const handleResize = () => {
      const w = container.clientWidth || 700
      chart.applyOptions({ width: w, height: 420 })
    }
    const ro = new ResizeObserver(handleResize)
    ro.observe(container)

    return () => {
      ro.disconnect()
      chart.remove()
      chartRef.current = null
      candleSeriesRef.current = null
      volumeSeriesRef.current = null
      sma20SeriesRef.current = null
      sma50SeriesRef.current = null
    }
  }, [updateChart])

  useEffect(() => {
    updateChart()
  }, [updateChart])

  const handleRangeClick = (next: Range) => {
    if (next === range) return
    onRangeChange?.(next)
  }

  return (
    <div className="w-full rounded-xl border border-slate-700 bg-slate-900 overflow-hidden">
      <div className="flex items-center justify-between gap-2 mb-2 px-3 py-1">
        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          <span className="font-mono text-slate-200">{symbol}</span>
          <span className="text-slate-500">|</span>
          <span>Delayed daily data</span>
        </div>
        <div className="flex gap-0.5">
          {["1M", "3M", "6M", "1Y"].map((r) => (
            <button
              key={r}
              onClick={() => handleRangeClick(r as Range)}
              className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors ${
                r === range
                  ? "bg-blue-600 border-blue-600 text-white"
                  : "bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <div ref={chartContainerRef} className="w-full h-[420px]" />
    </div>
  )
}
