/* StockPicker tests:
   - add and remove a symbol from the UI
   - search filter works
*/

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import StockPicker from "./StockPicker"
import { Stock } from "@/types/api"

const stocks: Stock[] = [
  { symbol: "OGDC", name: "Oil and Gas Development Corporation", sector: "Oil & Gas", data_as_of: "2026-01-28" },
  { symbol: "ENGRO", name: "Engro Corporation", sector: "Fertilizer", data_as_of: "2026-01-28" },
]

const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value
    },
    removeItem: (key: string) => {
      delete store[key]
    },
    clear: () => {
      store = {}
    },
  }
})()

Object.defineProperty(window, "localStorage", { value: localStorageMock })

vi.stubGlobal("process", {
  env: {
    NEXT_PUBLIC_DEFAULT_WATCHLIST_SYMBOLS: "OGDC,HBL,LUCK",
  },
})

describe("StockPicker", () => {
  beforeEach(() => {
    localStorageMock.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("renders the stock list with checkboxes", () => {
    render(<StockPicker stocks={stocks} />)
    expect(screen.getByText("OGDC")).toBeInTheDocument()
    expect(screen.getByText("ENGRO")).toBeInTheDocument()
  })

  it("adds a stock when checkbox is checked", () => {
    render(<StockPicker stocks={stocks} />)
    // ENGRO is not in defaults, so starts unchecked
    const checkbox = document.getElementById("stock-ENGRO") as HTMLInputElement
    expect(checkbox).not.toBeChecked()
    fireEvent.click(checkbox)
    expect(checkbox).toBeChecked()
  })

  it("removes a stock when checkbox is unchecked", () => {
    render(<StockPicker stocks={stocks} />)
    // OGDC starts checked (default)
    const checkbox = document.getElementById("stock-OGDC") as HTMLInputElement
    expect(checkbox).toBeChecked()
    fireEvent.click(checkbox)
    expect(checkbox).not.toBeChecked()
  })

  it("search filter works", () => {
    render(<StockPicker stocks={stocks} />)
    const input = screen.getByLabelText("Search stocks")
    fireEvent.change(input, { target: { value: "ENGRO" } })
    expect(screen.getByText("ENGRO")).toBeInTheDocument()
    expect(screen.queryByText("OGDC")).not.toBeInTheDocument()
  })
})
