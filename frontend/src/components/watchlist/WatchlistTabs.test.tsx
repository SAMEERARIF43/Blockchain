/* WatchlistTabs tests:
   - empty state shows actionable message when nothing selected
   - tabs render for selected stocks
*/

import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import WatchlistTabs from "./WatchlistTabs"
import { Stock } from "@/types/api"

const stocks: Stock[] = [
  { symbol: "OGDC", name: "Oil and Gas Development Corporation", sector: "Oil & Gas", data_as_of: "2026-01-28" },
  { symbol: "HBL", name: "Habib Bank Limited", sector: "Banking", data_as_of: "2026-01-28" },
]

vi.mock("@/hooks/useWatchlist", () => ({
  useWatchlist: vi.fn(),
}))

import { useWatchlist } from "@/hooks/useWatchlist"

describe("WatchlistTabs", () => {
  it("shows empty state with actionable message", () => {
    vi.mocked(useWatchlist).mockReturnValue({
      symbols: [],
      error: null,
      add: vi.fn(),
      remove: vi.fn(),
      toggle: vi.fn(),
      clear: vi.fn(),
      canAdd: true,
      count: 0,
    } satisfies ReturnType<typeof useWatchlist>)

    render(
      <WatchlistTabs stocks={stocks} onSelectSymbol={vi.fn()} activeSymbol={null} />
    )
    expect(screen.getByText(/Select at least one stock to begin/)).toBeInTheDocument()
  })

  it("renders tabs for selected stocks", () => {
    vi.mocked(useWatchlist).mockReturnValue({
      symbols: ["OGDC"],
      error: null,
      add: vi.fn(),
      remove: vi.fn(),
      toggle: vi.fn(),
      clear: vi.fn(),
      canAdd: true,
      count: 1,
    } satisfies ReturnType<typeof useWatchlist>)

    const onSelect = vi.fn()
    render(
      <WatchlistTabs stocks={stocks} onSelectSymbol={onSelect} activeSymbol={null} />
    )
    expect(screen.getByText("OGDC")).toBeInTheDocument()
  })
})
