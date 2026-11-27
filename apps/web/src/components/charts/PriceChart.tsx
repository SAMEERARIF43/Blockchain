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

const UP_COLOR = "#15803d" // green — resolved correct
const DOWN_COLOR = "#b91c1c" // red — resolved incorrect
const PENDING_COLOR = "#94a3b8" // gray — unresolved/pending
const SMA_COLOR = "#2563eb" // blue — SMA20 overlay

interface PriceChartProps {
  symbol: string
  candles: Candle[]
  signals: HistoricalSignal[]
  range: Range
  includeMa: boolean
  onRangeChange?: (range: Range) => void
}

/** Build marker data for historical signal arrows.
   Marker is placed at the signal date t (not the future outcome date).
   Color encodes correctness (green/red) and arrow encodes direction.
   Pending signals are gray/hollow.
*/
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

/** Map API candles to candlestick series data (ascending by date). */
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

/** Map API candles to SMA20 overlay data. */
export function mapSMA(candles: Candle[]) {
  return candles
    .filter((c) => c.sma20 != null)
    .map((c) => ({ time: c.date, value: c.sma20! }))
}

export default function PriceChart({
  symbol,
  candles,
  signals,
  range,
  includeMa,
  onRangeChange,
}: PriceChartProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const candleSeriesRef = useRef<any>(null)
  const volumeSeriesRef = useRef<any>(null)
  const smaSeriesRef = useRef<any>(null)

  const updateChart = useCallback(() => {
    const chart = chartRef.current
    const candleSeries = candleSeriesRef.current
    const volumeSeries = volumeSeriesRef.current
    const smaSeries = smaSeriesRef.current
    if (!chart || !candleSeries || !volumeSeries) return

    // Candlestick data: time strings stay in PSX local calendar (no UTC shift).
    const candleData = candles.map((c) => ({
      time: c.date,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }))
    candleSeries.setData(candleData)

    // Volume histogram: green on up days, red on down days.
    const volumeData = candles.map((c) => ({
      time: c.date,
      value: c.volume,
      color: c.close >= c.open ? UP_COLOR : DOWN_COLOR,
    }))
    volumeSeries.setData(volumeData)

    // SMA20 overlay line.
    if (includeMa && smaSeries) {
      const smaData = candles
        .filter((c) => c.sma20 != null)
        .map((c) => ({ time: c.date, value: c.sma20! }))
      smaSeries.setData(smaData)
    }

    // Signal arrows mapped from API signals[] response.
    candleSeries.setMarkers(buildMarkers(signals))
  }, [candles, signals, includeMa])

  // One-time chart creation.
  useEffect(() => {
    const container = chartContainerRef.current
    if (!container || chartRef.current) return

    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: "#ffffff" },
        textColor: "#374151",
        fontSize: 12,
      },
      grid: {
        vertLines: { color: "#e5e7eb" },
        horzLines: { color: "#e5e7eb" },
      },
      width: container.clientWidth || 640,
      height: 360,
      rightPriceScale: {
        scaleMargins: { top: 0.22, bottom: 0.28 },
      },
      timeScale: {
        timeVisible: true,
      },
    })
    chartRef.current = chart

    const candleSeries = chart.addCandlestickSeries({
      upColor: UP_COLOR,
      downColor: DOWN_COLOR,
      wickUpColor: UP_COLOR,
      wickDownColor: DOWN_COLOR,
      priceFormat: { type: "price", precision: 2 },
    })
    candleSeriesRef.current = candleSeries

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: "volume" },
      priceScaleId: "volume",
    })
    volumeSeriesRef.current = volumeSeries

    // Keep volume scale labels subtle.
    chart.priceScale("volume").applyOptions({ visible: false })

    if (includeMa) {
      const smaSeries = chart.addLineSeries({
        color: SMA_COLOR,
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      })
      smaSeriesRef.current = smaSeries
    }

    updateChart()

    const handleResize = () => {
      const w = container.clientWidth || 640
      chart.applyOptions({ width: w, height: 360 })
    }
    const ro = new ResizeObserver(handleResize)
    ro.observe(container)

    return () => {
      ro.disconnect()
      chart.remove()
      chartRef.current = null
      candleSeriesRef.current = null
      volumeSeriesRef.current = null
      smaSeriesRef.current = null
    }
  }, [includeMa, updateChart])

  // Re-render chart when data/range changes (without destroying the chart instance).
  useEffect(() => {
    updateChart()
  }, [updateChart])

  const handleRangeClick = (next: Range) => {
    if (next === range) return
    onRangeChange?.(next)
  }

  return (
    <div className="w-full rounded-xl border border-gray-200 bg-white shadow-sm p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-gray-700">
          <span className="font-mono">{symbol}</span>
          <span className="text-gray-400">|</span>
          <span>Delayed daily data</span>
        </div>
        <div className="flex gap-1 text-xs">
          {["1M", "3M", "6M", "1Y"].map((r) => (
            <button
              key={r}
              onClick={() => handleRangeClick(r as Range)}
              className={`px-2.5 py-1 rounded border text-sm font-medium transition-colors ${
                r === range
                  ? "bg-blue-600 border-blue-600 text-white"
                  : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <div ref={chartContainerRef} className="w-full h-[360px]" />
    </div>
  )
}
