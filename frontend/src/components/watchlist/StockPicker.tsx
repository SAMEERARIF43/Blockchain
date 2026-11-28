"use client"

import { useMemo, useState } from "react"
import type { Stock } from "@/types/api"

interface StockPickerProps {
  stocks: Stock[]
  activeSymbol: string | null
  selectedSymbols: string[]
  canAdd: boolean
  watchlistError: string | null
  onSelectSymbol: (symbol: string) => void
  onToggleWatchlist: (symbol: string, selected: boolean) => void
}

export default function StockPicker({
  stocks,
  activeSymbol,
  selectedSymbols,
  canAdd,
  watchlistError,
  onSelectSymbol,
  onToggleWatchlist,
}: StockPickerProps) {
  const [search, setSearch] = useState("")
  const filtered = useMemo(() => {
    const normalized = search.trim().toLowerCase()
    if (!normalized) return stocks
    return stocks.filter((stock) =>
      stock.symbol.toLowerCase().includes(normalized) ||
      stock.name.toLowerCase().includes(normalized) ||
      stock.sector.toLowerCase().includes(normalized),
    )
  }, [search, stocks])

  return (
    <section className="card symbol-explorer" aria-labelledby="symbol-explorer-heading">
      <div className="section-heading compact-heading">
        <div>
          <h2 id="symbol-explorer-heading">PSX symbols</h2>
        </div>
        <span className="count-badge">{stocks.length}</span>
      </div>
      <label className="search-label" htmlFor="symbol-search">Search by ticker, company, or sector</label>
      <input
        id="symbol-search"
        className="symbol-search"
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="e.g. OGDC or banking"
      />
      <p className="list-hint">Choose a symbol to view its price, forecast, and validation.</p>
      <ul className="symbol-list">
        {filtered.map((stock) => {
          const selected = selectedSymbols.includes(stock.symbol)
          const active = activeSymbol === stock.symbol
          return (
            <li
              key={stock.symbol}
              className={active ? "symbol-row active" : "symbol-row"}
            >
              <button
                className="symbol-main"
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => onSelectSymbol(stock.symbol)}
              >
                <strong>{stock.symbol}</strong>
                <span>{stock.name}</span>
                <small>{stock.sector}</small>
              </button>
              <button
                type="button"
                className={selected ? "watchlist-toggle selected" : "watchlist-toggle"}
                aria-label={`${selected ? "Remove" : "Add"} ${stock.symbol} ${selected ? "from" : "to"} watchlist`}
                title={selected ? "Remove from your local watchlist" : "Add to your local watchlist"}
                disabled={!selected && !canAdd}
                onClick={(event) => {
                  event.stopPropagation()
                  onToggleWatchlist(stock.symbol, selected)
                }}
              >
                {selected ? "Saved" : "＋"}
              </button>
            </li>
          )
        })}
        {filtered.length === 0 && <li className="empty-note">No listed symbol matches that search.</li>}
      </ul>
      <p className="watchlist-count">{selectedSymbols.length} saved to this browser’s watchlist</p>
      {watchlistError && <p className="inline-error-text" role="status">{watchlistError}</p>}
    </section>
  )
}
