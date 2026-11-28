/* Page tests:
   - stocks load after initial skeleton
   - stocks error shows retry button
   - signal unavailable message when signals fail but prices work
   - signal details open with disclaimer after stock selection
   - signal panel dismisses on Escape
*/

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import HomePage from "./page"

const mockStocks = [
  { symbol: "OGDC", name: "Oil and Gas Development Corporation", sector: "Oil & Gas", data_as_of: "2026-01-28" },
  { symbol: "HBL", name: "Habib Bank Limited", sector: "Banking", data_as_of: "2026-01-28" },
]

const baseSignalItem = (overrides: Record<string, unknown> = {}) => ({
  symbol: "OGDC",
  signal_date: "2026-01-28",
  direction: "UP",
  display_direction: "likely UP",
  probability_up: 0.63,
  probability_down: 0.37,
  status: "new",
  model_version: "psx-logreg-1d-20260128",
  data_as_of: "2026-01-28",
  ...overrides,
})

const baseHistorySignal = (overrides: Record<string, unknown> = {}) => ({
  signal_date: "2026-01-20",
  direction: "UP",
  probability_up: 0.63,
  outcome: "correct",
  fold_id: "fold_1",
  train_cutoff: "2026-01-20",
  ...overrides,
})

vi.mock("@/lib/api", () => ({
  fetchStocks: vi.fn(),
  fetchPrices: vi.fn(),
  fetchSignals: vi.fn(),
  fetchSignalHistory: vi.fn(),
  fetchReliability: vi.fn(),
}))

vi.mock("@/hooks/useWatchlist", () => ({
  useWatchlist: vi.fn(),
}))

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

import {
  fetchStocks,
  fetchPrices,
  fetchSignals,
  fetchSignalHistory,
  fetchReliability,
} from "@/lib/api"
import { useWatchlist } from "@/hooks/useWatchlist"

const baseWatchlist = {
  symbols: [] as string[],
  error: null,
  add: vi.fn(),
  remove: vi.fn(),
  toggle: vi.fn(),
  clear: vi.fn(),
  canAdd: true,
  count: 0,
} satisfies ReturnType<typeof useWatchlist>

describe("HomePage", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useWatchlist).mockReturnValue(baseWatchlist)
    vi.mocked(fetchStocks).mockResolvedValue({
      stocks: mockStocks,
      data_as_of: "2026-01-28",
    })
    vi.mocked(fetchPrices).mockResolvedValue({
      symbol: "OGDC",
      name: "OGDC",
      range: "3M",
      data_as_of: "2026-01-28",
      candles: [
        { date: "2026-01-20", open: 100, high: 105, low: 99, close: 102, volume: 1000, sma20: 101, sma50: null },
      ],
      indicators: null,
    })
    vi.mocked(fetchSignalHistory).mockResolvedValue({
      symbol: "OGDC",
      horizon: "1d",
      signals: [baseHistorySignal()],
    })
    vi.mocked(fetchReliability).mockResolvedValue({
      symbol: "OGDC",
      horizon: "1d",
      sample_size: 42,
      hit_rate: 0.58,
      brier_score: 0.214,
      ece: 0.086,
      baseline_accuracy: 0.51,
    })
    vi.mocked(fetchSignals).mockResolvedValue({
      as_of: "2026-01-28",
      model_version: "psx-logreg-1d-20260128",
      horizon: "1d",
      signals: [baseSignalItem()],
      disclaimer: "AI estimate for education, not financial advice.",
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const selectOgdcStock = async () => {
    await waitFor(() => {
      expect(within(screen.getByRole("list")).getByText("Oil and Gas Development Corporation")).toBeInTheDocument()
    })
    // Click the stock row's main button which triggers onSelectSymbol
    fireEvent.click(within(screen.getByRole("list")).getByRole("button", { name: /Oil and Gas Development/ }))
  }

  it("renders stocks after load", async () => {
    render(<HomePage />)
    await waitFor(() => {
      const symbolList = within(screen.getByRole("list"))
      expect(symbolList.getByText("Oil and Gas Development Corporation")).toBeInTheDocument()
      expect(symbolList.getByText("Habib Bank Limited")).toBeInTheDocument()
    })
  })

  it("places the pipeline guide after the dashboard analysis", async () => {
    render(<HomePage />)
    const featureHeading = await screen.findByRole("heading", { name: "Feature breakdown" })
    const guide = screen.getByText("How PSX Signal Lab works").closest("details")
    const featureSection = featureHeading.closest("section")
    expect(guide).not.toBeNull()
    expect(featureSection && guide && (featureSection.compareDocumentPosition(guide) & Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy()
  })

  it("shows retry button when stocks fail to load", async () => {
    vi.mocked(fetchStocks).mockRejectedValue(new Error("backend down"))
    render(<HomePage />)
    await waitFor(() => {
      expect(screen.getByText(/Unable to load listed symbols/)).toBeInTheDocument()
    })
    expect(screen.getByRole("button", { name: /Retry/ })).toBeInTheDocument()
  })

  it("shows signal unavailable message when signals fail but prices work", async () => {
    vi.mocked(useWatchlist).mockReturnValue({
      ...baseWatchlist,
      symbols: ["OGDC"],
    })
    vi.mocked(fetchSignalHistory).mockRejectedValue(new Error("signal service down"))
    render(<HomePage />)
    await selectOgdcStock()
    await waitFor(() => {
      expect(screen.getByText(/Signal data unavailable for OGDC/)).toBeInTheDocument()
    })
    // Chart still renders (range buttons present)
    expect(screen.getAllByText("3M").length).toBeGreaterThan(0)
  })

  it("opens signal details with disclaimer from the explicit action", async () => {
    vi.mocked(useWatchlist).mockReturnValue({
      ...baseWatchlist,
      symbols: ["OGDC"],
    })
    render(<HomePage />)
    await selectOgdcStock()
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /View signal details/ })).toBeInTheDocument()
    })
    // Selecting a symbol no longer opens the dialog automatically
    expect(screen.queryByText("Signal details")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: /View signal details/ }))
    await waitFor(() => {
      expect(screen.getByText(/AI estimate for education, not financial advice/)).toBeInTheDocument()
    })
    expect(screen.getByText("Signal details")).toBeInTheDocument()
    expect(screen.getByText("Dismiss")).toBeInTheDocument()
  })

  it("dismisses signal panel on Escape", async () => {
    vi.mocked(useWatchlist).mockReturnValue({
      ...baseWatchlist,
      symbols: ["OGDC"],
    })
    render(<HomePage />)
    await selectOgdcStock()
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /View signal details/ })).toBeInTheDocument()
    })
    fireEvent.click(screen.getByRole("button", { name: /View signal details/ }))
    await waitFor(() => {
      expect(screen.getByText("Signal details")).toBeInTheDocument()
    })
    fireEvent.keyDown(document, { key: "Escape" })
    await waitFor(() => {
      expect(screen.queryByText("Signal details")).toBeNull()
    })
  })
})
