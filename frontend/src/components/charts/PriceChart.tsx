"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  createChart,
  ColorType,
  type IChartApi,
} from "lightweight-charts"
import type { Candle } from "@/types/api"
import type { HistoricalSignal } from "@/types/api"

type Range = "1M" | "3M" | "6M" | "1Y"
type CandleSeries = ReturnType<IChartApi["addCandlestickSeries"]>
type HistogramSeries = ReturnType<IChartApi["addHistogramSeries"]>
type LineSeries = ReturnType<IChartApi["addLineSeries"]>

const COLORS = {
  up: "#15803d",
  down: "#b91c1c",
  pending: "#94a3b8",
  sma20: "#179c9b",
  sma50: "#8d6ac4",
}

interface PriceChartProps {
  symbol: string
  candles: Candle[]
  signals: HistoricalSignal[]
  range: Range
  onRangeChange?: (range: Range) => void
}

export function buildMarkers(signals: HistoricalSignal[]) {
  return signals.map((signal) => {
    const isUp = signal.direction === "UP"
    const color = signal.outcome === "correct"
      ? COLORS.up
      : signal.outcome === "incorrect"
        ? COLORS.down
        : COLORS.pending
    return {
      time: signal.signal_date,
      position: isUp ? "belowBar" as const : "aboveBar" as const,
      shape: isUp ? "arrowUp" as const : "arrowDown" as const,
      color,
    }
  })
}

export function mapCandles(candles: Candle[]) {
  return candles.map((candle) => ({
    time: candle.date,
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
  }))
}

export function mapVolume(candles: Candle[]) {
  return candles.map((candle) => ({
    time: candle.date,
    value: candle.volume,
    color: candle.close >= candle.open ? COLORS.up : COLORS.down,
  }))
}

export function mapSMA(candles: Candle[], field: "sma20" | "sma50") {
  return candles.flatMap((candle) => {
    const value = candle[field]
    return value == null ? [] : [{ time: candle.date, value }]
  })
}

function themePalette() {
  const dark = document.documentElement.classList.contains("dark")
  return dark
    ? { background: "#142236", text: "#95a7bd", grid: "#293b53", crosshair: "#64748b" }
    : { background: "#f7f9fc", text: "#64748b", grid: "#d7e0ea", crosshair: "#8a9bb0" }
}

export default function PriceChart({
  symbol,
  candles,
  signals,
  range,
  onRangeChange,
}: PriceChartProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const candleSeriesRef = useRef<CandleSeries | null>(null)
  const volumeSeriesRef = useRef<HistogramSeries | null>(null)
  const sma20SeriesRef = useRef<LineSeries | null>(null)
  const sma50SeriesRef = useRef<LineSeries | null>(null)
  const [hoveredDate, setHoveredDate] = useState<string | null>(null)

  const hoveredCandle = useMemo(
    () => candles.find((candle) => candle.date === hoveredDate) ?? null,
    [candles, hoveredDate],
  )
  const hoveredSignal = useMemo(
    () => signals.find((signal) => signal.signal_date === hoveredDate) ?? null,
    [signals, hoveredDate],
  )

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const initialPalette = themePalette()
    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: initialPalette.background },
        textColor: initialPalette.text,
        fontSize: 11,
      },
      grid: {
        vertLines: { color: initialPalette.grid },
        horzLines: { color: initialPalette.grid },
      },
      width: container.clientWidth || 700,
      height: container.clientWidth < 520 ? 300 : 350,
      rightPriceScale: { scaleMargins: { top: 0.12, bottom: 0.23 }, borderVisible: false },
      leftPriceScale: { borderVisible: false },
      timeScale: { timeVisible: true, borderVisible: false },
      handleScroll: { vertTouchDrag: false, horzTouchDrag: true, mouseWheel: true },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
      crosshair: {
        mode: 1,
        vertLine: { color: initialPalette.crosshair, width: 1, style: 2 },
        horzLine: { color: initialPalette.crosshair, width: 1, style: 2 },
      },
    })
    chartRef.current = chart

    const candlesSeries = chart.addCandlestickSeries({
      upColor: COLORS.up,
      downColor: COLORS.down,
      wickUpColor: COLORS.up,
      wickDownColor: COLORS.down,
      borderVisible: false,
      wickVisible: true,
      priceFormat: { type: "price", precision: 2 },
    })
    candleSeriesRef.current = candlesSeries
    const volumeSeries = chart.addHistogramSeries({ priceFormat: { type: "volume" }, priceScaleId: "volume" })
    volumeSeriesRef.current = volumeSeries
    chart.priceScale("volume").applyOptions({
      visible: false,
      scaleMargins: { top: 0.8, bottom: 0.02 },
    })
    sma20SeriesRef.current = chart.addLineSeries({
      color: COLORS.sma20,
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    })
    sma50SeriesRef.current = chart.addLineSeries({
      color: COLORS.sma50,
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    })

    const crosshairHandler = (param: Parameters<typeof chart.subscribeCrosshairMove>[0] extends (arg: infer P) => void ? P : never) => {
      const time = param.time
      if (typeof time === "string") {
        setHoveredDate(time)
      } else if (typeof time === "object" && time !== null && "year" in time && "month" in time && "day" in time) {
        const month = String(time.month).padStart(2, "0")
        const day = String(time.day).padStart(2, "0")
        setHoveredDate(`${time.year}-${month}-${day}`)
      } else {
        setHoveredDate(null)
      }
    }
    chart.subscribeCrosshairMove(crosshairHandler)

    const paletteObserver = new MutationObserver(() => {
      const palette = themePalette()
      chart.applyOptions({
        layout: { background: { type: ColorType.Solid, color: palette.background }, textColor: palette.text },
        grid: { vertLines: { color: palette.grid }, horzLines: { color: palette.grid } },
        crosshair: {
          vertLine: { color: palette.crosshair, width: 1, style: 2 },
          horzLine: { color: palette.crosshair, width: 1, style: 2 },
        },
      })
    })
    paletteObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })

    const resizeObserver = new ResizeObserver(() => {
      const width = container.clientWidth || 700
      chart.applyOptions({ width, height: width < 520 ? 300 : 350 })
    })
    resizeObserver.observe(container)

    return () => {
      resizeObserver.disconnect()
      paletteObserver.disconnect()
      chart.unsubscribeCrosshairMove(crosshairHandler)
      chart.remove()
      chartRef.current = null
      candleSeriesRef.current = null
      volumeSeriesRef.current = null
      sma20SeriesRef.current = null
      sma50SeriesRef.current = null
    }
  }, [])

  useEffect(() => {
    const candleSeries = candleSeriesRef.current
    const volumeSeries = volumeSeriesRef.current
    const sma20Series = sma20SeriesRef.current
    const sma50Series = sma50SeriesRef.current
    if (!candleSeries || !volumeSeries || !sma20Series || !sma50Series) return
    candleSeries.setData(mapCandles(candles))
    candleSeries.setMarkers(buildMarkers(signals))
    volumeSeries.setData(mapVolume(candles))
    sma20Series.setData(mapSMA(candles, "sma20"))
    sma50Series.setData(mapSMA(candles, "sma50"))
  }, [candles, signals])

  function changeRange(nextRange: Range) {
    if (nextRange !== range) onRangeChange?.(nextRange)
  }

  return (
    <div className="price-chart">
      <div className="price-chart-header">
        <div><strong>{symbol}</strong><span>Delayed daily data</span></div>
        <div className="range-selector chart-range-selector" aria-label="Price history range">
          {(["1M", "3M", "6M", "1Y"] as const).map((item) => (
            <button
              type="button"
              key={item}
              onClick={() => changeRange(item)}
              className={range === item ? "range-button active" : "range-button"}
              aria-pressed={range === item}
            >{item}</button>
          ))}
        </div>
      </div>
      <div className="price-chart-area">
        <div ref={containerRef} className="price-chart-canvas" />
        {hoveredCandle && (
          <div className="price-hover-tooltip" role="status">
            <strong>{hoveredCandle.date} · PKR {hoveredCandle.close.toFixed(2)}</strong>
            <span>Predicted up: {hoveredSignal ? `${Math.round(hoveredSignal.probability_up * 100)}%` : "No signal recorded"}</span>
            <span>
              {hoveredSignal
                ? hoveredSignal.direction !== "UP" && hoveredSignal.direction !== "DOWN"
                  ? "Filtered · no clear direction"
                  : hoveredSignal.outcome === "correct"
                    ? "Hit · direction matched"
                    : hoveredSignal.outcome === "incorrect"
                      ? "Miss · direction differed"
                      : "Pending · outcome not yet available"
                : "No historical signal for this date"}
            </span>
          </div>
        )}
      </div>
      <p className="chart-caption">Hover a candle to see the close, model probability, signal status, and measured outcome where available.</p>
    </div>
  )
}
