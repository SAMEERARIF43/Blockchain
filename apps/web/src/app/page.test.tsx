/* Page tests:
   - stocks load after initial skeleton
   - stocks error shows retry button
   - signal unavailable message when signals fail but prices work
   - signal modal opens with disclaimer and as_of date after watchlist query
   - modal dismisses on Escape
*/

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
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
  healthCheck: vi.fn(),
  fetchPrices: vi.fn(),
  fetchSignals: vi.fn(),
  fetchSignalHistory: vi.fn(),
  fetchReliability: vi.fn(),
}))

vi.mock("@/hooks/useWatchlist", () => ({
  useWatchlist: vi.fn(),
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
} as any

describe("HomePage", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useWatchlist).mockReturnValue(baseWatchlist)
    vi.mocked(fetchStocks).mockResolvedValue({
      stocks: mockStocks,
      data_as_of: "2026-01-28",
    } as any)
    vi.mocked(fetchPrices).mockResolvedValue({
      symbol: "OGDC",
      name: "OGDC",
      range: "3M",
      data_as_of: "2026-01-28",
      candles: [
        { date: "2026-01-20", open: 100, high: 105, low: 99, close: 102, volume: 1000, sma20: 101 },
      ],
      indicators: null,
    } as any)
    vi.mocked(fetchSignalHistory).mockResolvedValue({
      symbol: "OGDC",
      horizon: "1d",
      signals: [baseHistorySignal()],
    } as any)
    vi.mocked(fetchReliability).mockResolvedValue({
      symbol: "OGDC",
      horizon: "1d",
      sample_size: 42,
      hit_rate: 0.58,
      brier_score: 0.214,
      ece: 0.086,
      baseline_accuracy: 0.51,
    } as any)
    vi.mocked(fetchSignals).mockResolvedValue({
      as_of: "2026-01-28",
      model_version: "psx-logreg-1d-20260128",
      horizon: "1d",
      signals: [baseSignalItem()],
      disclaimer: "AI estimate for education, not financial advice.",
    } as any)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const selectOgdcTab = async () => {
    // WatchlistTabs renders each selected symbol as a tab button whose
    // accessible name is "OGDC Oil and Gas Development Corporation".
    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: "OGDC Oil and Gas Development Corporation",
        }),
      ).toBeInTheDocument()
    })
    fireEvent.click(
      screen.getByRole("button", {
        name: "OGDC Oil and Gas Development Corporation",
      }),
    )
  }

  it("renders stocks after load", async () => {
    render(<HomePage />)
    await waitFor(() => {
      expect(screen.getByText("Oil and Gas Development Corporation")).toBeInTheDocument()
      expect(screen.getByText("Habib Bank Limited")).toBeInTheDocument()
    })
  })

  it("shows retry button when stocks fail to load", async () => {
    vi.mocked(fetchStocks).mockRejectedValue(new Error("backend down"))
    render(<HomePage />)
    await waitFor(() => {
      expect(screen.getByText(/Unable to load stocks/)).toBeInTheDocument()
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
    await selectOgdcTab()
    await waitFor(() => {
      expect(screen.getByText(/Signal data unavailable for OGDC/)).toBeInTheDocument()
    })
    // Chart still renders (range buttons present)
    expect(screen.getByText("3M")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Retry signal data/ })).toBeInTheDocument()
  })

  it("opens signal modal with disclaimer and as_of date after watchlist query", async () => {
    vi.mocked(useWatchlist).mockReturnValue({
      ...baseWatchlist,
      symbols: ["OGDC"],
    })
    render(<HomePage />)
    // The dialog opens automatically once the watchlist signal query succeeds.
    await waitFor(() => {
      expect(screen.getByText(/AI estimate for education, not financial advice/)).toBeInTheDocument()
    })
    expect(screen.getAllByText(/2026-01-28/).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByRole("button", { name: /^Dismiss$/ })).toBeInTheDocument()
  })

  it("dismisses signal modal on Escape", async () => {
    vi.mocked(useWatchlist).mockReturnValue({
      ...baseWatchlist,
      symbols: ["OGDC"],
    })
    render(<HomePage />)
    await waitFor(() => {
      expect(screen.getByText(/AI estimate for education, not financial advice/)).toBeInTheDocument()
    })
    fireEvent.keyDown(document, { key: "Escape" })
    await waitFor(() => {
      expect(document.querySelector('[role="dialog"]')).toBeNull()
    })
  })
})
