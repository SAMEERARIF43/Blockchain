import { describe, it, expect, beforeEach, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import StockPicker from "./StockPicker"
import type { Stock } from "@/types/api"

const stocks: Stock[] = [
  { symbol: "OGDC", name: "Oil and Gas Development Corporation", sector: "Oil & Gas", data_as_of: "2026-01-28" },
  { symbol: "ENGRO", name: "Engro Corporation", sector: "Fertilizer", data_as_of: "2026-01-28" },
]

const onSelectSymbol = vi.fn()
const onToggleWatchlist = vi.fn()

function renderPicker(selectedSymbols = ["OGDC"]) {
  return render(
    <StockPicker
      stocks={stocks}
      activeSymbol="OGDC"
      selectedSymbols={selectedSymbols}
      canAdd
      watchlistError={null}
      onSelectSymbol={onSelectSymbol}
      onToggleWatchlist={onToggleWatchlist}
    />,
  )
}

describe("StockPicker", () => {
  beforeEach(() => {
    onSelectSymbol.mockClear()
    onToggleWatchlist.mockClear()
  })

  it("renders all symbols and identifies the active one", () => {
    renderPicker()
    expect(screen.getByText("OGDC")).toBeInTheDocument()
    expect(screen.getByText("ENGRO")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Remove OGDC from watchlist" })).toBeInTheDocument()
  })

  it("requests adding and removing symbols from the watchlist", () => {
    renderPicker()
    fireEvent.click(screen.getByRole("button", { name: "Add ENGRO to watchlist" }))
    fireEvent.click(screen.getByRole("button", { name: "Remove OGDC from watchlist" }))
    expect(onToggleWatchlist).toHaveBeenNthCalledWith(1, "ENGRO", false)
    expect(onToggleWatchlist).toHaveBeenNthCalledWith(2, "OGDC", true)
  })

  it("filters by ticker, company name, or sector", () => {
    renderPicker()
    fireEvent.change(screen.getByLabelText("Search by ticker, company, or sector"), { target: { value: "Fertilizer" } })
    expect(screen.getByText("ENGRO")).toBeInTheDocument()
    expect(screen.queryByText("OGDC")).toBeNull()
  })
})
