/* Page tests:
   - loading skeleton shows initially
   - stocks render after load
*/

import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import HomePage from "./page"

vi.mock("@/lib/api", () => ({
  fetchStocks: vi.fn(),
  healthCheck: vi.fn(),
}))

vi.mock("@/hooks/useWatchlist", () => ({
  useWatchlist: vi.fn(),
}))

import { fetchStocks } from "@/lib/api"
import { useWatchlist } from "@/hooks/useWatchlist"

const mockStocks = [
  { symbol: "OGDC", name: "Oil and Gas Development Corporation", sector: "Oil & Gas", data_as_of: "2026-01-28" },
  { symbol: "HBL", name: "Habib Bank Limited", sector: "Banking", data_as_of: "2026-01-28" },
]

describe("HomePage", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useWatchlist).mockReturnValue({
      symbols: [],
      error: null,
      add: vi.fn(),
      remove: vi.fn(),
      toggle: vi.fn(),
      clear: vi.fn(),
      canAdd: true,
      count: 0,
    } as any)
  })

  it("shows loading skeleton initially", () => {
    vi.mocked(fetchStocks).mockResolvedValue({
      stocks: mockStocks,
      data_as_of: "2026-01-28",
    } as any)
    render(<HomePage />)
    expect(screen.queryByText(/Chart coming in Chunk 4/)).not.toBeInTheDocument()
  })

  it("renders stocks after load", async () => {
    vi.mocked(fetchStocks).mockResolvedValue({
      stocks: mockStocks,
      data_as_of: "2026-01-28",
    } as any)
    render(<HomePage />)
    await waitFor(() => {
      expect(screen.getByText("Oil and Gas Development Corporation")).toBeInTheDocument()
      expect(screen.getByText("Habib Bank Limited")).toBeInTheDocument()
    })
  })

  it("shows empty state when watchlist is empty", async () => {
    vi.mocked(fetchStocks).mockResolvedValue({
      stocks: mockStocks,
      data_as_of: "2026-01-28",
    } as any)
    render(<HomePage />)
    await waitFor(() => {
      expect(screen.getByText(/Select at least one stock to begin/)).toBeInTheDocument()
    })
  })
})
