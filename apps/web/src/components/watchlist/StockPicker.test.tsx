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

const onSelectSymbol = vi.fn()

describe("StockPicker", () => {
  beforeEach(() => {
    localStorageMock.clear()
    onSelectSymbol.mockClear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("renders the stock list with checkboxes", () => {
    render(<StockPicker stocks={stocks} onSelectSymbol={onSelectSymbol} />)
    // OGDC appears in both fast selector and stock list; check stock list checkbox
    const ogdcCheckbox = document.getElementById("stock-OGDC")
    const engroCheckbox = document.getElementById("stock-ENGRO")
    expect(ogdcCheckbox).not.toBeNull()
    expect(engroCheckbox).not.toBeNull()
  })

  it("adds a stock when checkbox is checked", () => {
    render(<StockPicker stocks={stocks} onSelectSymbol={onSelectSymbol} />)
    // ENGRO is not in defaults, so starts unchecked
    const checkbox = document.getElementById("stock-ENGRO") as HTMLInputElement
    expect(checkbox).not.toBeChecked()
    fireEvent.click(checkbox)
    expect(checkbox).toBeChecked()
  })

  it("removes a stock when checkbox is unchecked", () => {
    render(<StockPicker stocks={stocks} onSelectSymbol={onSelectSymbol} />)
    // OGDC starts checked (default)
    const checkbox = document.getElementById("stock-OGDC") as HTMLInputElement
    expect(checkbox).toBeChecked()
    fireEvent.click(checkbox)
    expect(checkbox).not.toBeChecked()
  })

  it("search filter works", () => {
    render(<StockPicker stocks={stocks} onSelectSymbol={onSelectSymbol} />)
    const input = screen.getByPlaceholderText("Search 150+ PSX equities...")
    fireEvent.change(input, { target: { value: "ENGRO" } })
    // After filtering, only ENGRO stock row should remain (OGDC row hidden)
    const engroRow = document.getElementById("stock-ENGRO")
    const ogdcRow = document.getElementById("stock-OGDC")
    expect(engroRow).not.toBeNull()
    expect(ogdcRow).toBeNull()
  })
})
