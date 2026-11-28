/* Chart transformation tests using API fixtures.
   Tests the pure transformation functions (buildMarkers, mapCandles,
   mapVolume, mapSMA) and the range-button behavior of PriceChart.
   lightweight-charts is mocked so the component mounts in jsdom.
*/

import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import PriceChart from "./PriceChart"
import {
  buildMarkers,
  mapCandles,
  mapVolume,
  mapSMA,
} from "./PriceChart"

// Mock lightweight-charts so the chart canvas does not need a real browser.
vi.mock("lightweight-charts", () => ({
  createChart: vi.fn(() => ({
    addCandlestickSeries: vi.fn(() => ({ setData: vi.fn(), setMarkers: vi.fn() })),
    addHistogramSeries: vi.fn(() => ({ setData: vi.fn() })),
    addLineSeries: vi.fn(() => ({ setData: vi.fn() })),
    priceScale: vi.fn(() => ({ applyOptions: vi.fn() })),
    subscribeCrosshairMove: vi.fn(),
    unsubscribeCrosshairMove: vi.fn(),
    applyOptions: vi.fn(),
    remove: vi.fn(),
  })),
  ColorType: { Solid: "solid" },
}))

const baseCandle = (overrides: Partial<{
  date: string
  open: number
  high: number
  low: number
  close: number
  volume: number
  sma20: number | null
}> = {}) => ({
  date: "2026-01-28",
  open: 100,
  high: 105,
  low: 99,
  close: 102,
  volume: 1000,
  sma20: 101,
  sma50: null,
  ...overrides,
})

describe("buildMarkers (signal arrows)", () => {
  it("places the marker at the signal date t, not the outcome date", () => {
    const signals = [
      {
        signal_date: "2026-01-20",
        direction: "UP",
        probability_up: 0.63,
        outcome: "correct",
        fold_id: "fold_1",
        train_cutoff: "2026-01-20",
      },
    ]
    const markers = buildMarkers(signals)
    expect(markers[0].time).toBe("2026-01-20")
  })

  it("uses green for correct, red for incorrect, gray for pending", () => {
    const signals = [
      {
        signal_date: "2026-01-20",
        direction: "UP",
        probability_up: 0.63,
        outcome: "correct",
        fold_id: "fold_1",
        train_cutoff: "2026-01-20",
      },
      {
        signal_date: "2026-01-21",
        direction: "DOWN",
        probability_up: 0.4,
        outcome: "incorrect",
        fold_id: "fold_2",
        train_cutoff: "2026-01-21",
      },
      {
        signal_date: "2026-01-22",
        direction: "UP",
        probability_up: 0.55,
        outcome: "pending",
        fold_id: "fold_3",
        train_cutoff: "2026-01-22",
      },
    ]
    const markers = buildMarkers(signals)
    expect(markers[0].color).toBe("#15803d") // green — correct
    expect(markers[1].color).toBe("#b91c1c") // red — incorrect
    expect(markers[2].color).toBe("#94a3b8") // gray — pending
  })

  it("uses arrowUp for UP and arrowDown for DOWN", () => {
    const signals = [
      {
        signal_date: "2026-01-20",
        direction: "UP",
        probability_up: 0.63,
        outcome: "correct",
        fold_id: "fold_1",
        train_cutoff: "2026-01-20",
      },
      {
        signal_date: "2026-01-21",
        direction: "DOWN",
        probability_up: 0.4,
        outcome: "incorrect",
        fold_id: "fold_2",
        train_cutoff: "2026-01-21",
      },
    ]
    const markers = buildMarkers(signals)
    expect(markers[0].shape).toBe("arrowUp")
    expect(markers[0].position).toBe("belowBar")
    expect(markers[1].shape).toBe("arrowDown")
    expect(markers[1].position).toBe("aboveBar")
  })

  it("keeps labels out of the chart to avoid clutter; probabilities are shown on hover", () => {
    const signals = [
      {
        signal_date: "2026-01-20",
        direction: "UP",
        probability_up: 0.63,
        outcome: "correct",
        fold_id: "fold_1",
        train_cutoff: "2026-01-20",
      },
      {
        signal_date: "2026-01-21",
        direction: "UP",
        probability_up: 0.55,
        outcome: "pending",
        fold_id: "fold_2",
        train_cutoff: "2026-01-21",
      },
    ]
    const markers = buildMarkers(signals)
    expect(markers[0]).not.toHaveProperty("text")
    expect(markers[1]).not.toHaveProperty("text")
  })
})

describe("mapCandles / mapVolume / mapSMA", () => {
  const candles = [
    baseCandle({ date: "2026-01-20", close: 102, open: 100 }),
    baseCandle({ date: "2026-01-21", close: 98, open: 101 }), // down day
    baseCandle({ date: "2026-01-22", close: 105, open: 100, sma20: null }),
  ]

  it("maps candles ascending by date with OHLC", () => {
    const data = mapCandles(candles)
    expect(data).toHaveLength(3)
    expect(data[0].time).toBe("2026-01-20")
    expect(data[0]).toMatchObject({ open: 100, high: 105, low: 99, close: 102 })
    expect(data[2].time).toBe("2026-01-22")
  })

  it("maps volume with green on up days, red on down days", () => {
    const data = mapVolume(candles)
    expect(data[0].color).toBe("#15803d") // close 102 >= open 100
    expect(data[1].color).toBe("#b91c1c") // close 98 < open 101
    expect(data[0].value).toBe(1000)
  })

  it("maps SMA20 excluding null values", () => {
    const data = mapSMA(candles, "sma20")
    expect(data).toHaveLength(2) // third candle has sma20 null
    expect(data[0].time).toBe("2026-01-20")
    expect(data[0].value).toBe(101)
    expect(data[1].time).toBe("2026-01-21")
  })
})

describe("PriceChart range buttons", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("calls onRangeChange when a range button is clicked", () => {
    const onRangeChange = vi.fn()
    render(
      <PriceChart
        symbol="OGDC"
        candles={[baseCandle()]}
        signals={[]}
        range="3M"
        onRangeChange={onRangeChange}
      />,
    )
    fireEvent.click(screen.getByText("1M"))
    expect(onRangeChange).toHaveBeenCalledWith("1M")

    fireEvent.click(screen.getByText("1Y"))
    expect(onRangeChange).toHaveBeenCalledWith("1Y")
  })

  it("highlights the active range button", () => {
    render(
      <PriceChart
        symbol="OGDC"
        candles={[baseCandle()]}
        signals={[]}
        range="6M"
      />,
    )
    expect(screen.getByText("6M")).toHaveClass("active")
    expect(screen.getByText("3M")).not.toHaveClass("active")
  })

  it("renders empty candles without crashing", () => {
    render(
      <PriceChart
        symbol="OGDC"
        candles={[]}
        signals={[]}
        range="3M"
      />,
    )
    expect(screen.getByText("OGDC")).toBeInTheDocument()
  })
})
