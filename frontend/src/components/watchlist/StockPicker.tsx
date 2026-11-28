/* StockPicker — left sidebar watchlist with search, fast selector, and
   checkboxes. Matches the reference design exactly.
*/

"use client"

import { useState } from "react"
import { Stock } from "@/types/api"
import { useWatchlist } from "@/hooks/useWatchlist"

interface StockPickerProps {
  stocks: Stock[]
  onSelectSymbol: (symbol: string, stock: Stock) => void
}

const FAST_SELECTOR = [
  "OGDC", "ENGRO", "LUCK", "HUBC", "PSO", "DGKC", "SNBP", "MCB", "BAFF", "PPL",
]

export default function StockPicker({
  stocks,
  onSelectSymbol,
}: StockPickerProps) {
  const [search, setSearch] = useState("")
  const { symbols, add, remove, canAdd, error } = useWatchlist()
  const stockBySymbol = new Map(stocks.map((s) => [s.symbol, s]))

  const filtered = stocks.filter(
    (s) =>
      s.symbol.toLowerCase().includes(search.toLowerCase()) ||
      s.name.toLowerCase().includes(search.toLowerCase())
  )

  const isSelected = (symbol: string) => symbols.includes(symbol)

  return (
    <section className="rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-sm flex flex-col h-full">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold text-slate-100 tracking-wider uppercase">
          Watchlist
        </h2>
        <button
          onClick={() => {}}
          className="text-xs text-slate-400 hover:text-white underline"
        >
          Signal Saves
        </button>
      </div>

      <p className="text-xs text-slate-500 mb-3">Watchlist Saved locally</p>

      {/* Search box */}
      <div className="mb-4">
        <div className="relative">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search 150+ PSX equities..."
            className="w-full px-3 py-2 text-xs border border-slate-600 rounded bg-slate-800 text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <button
          onClick={() => setSearch("")}
          className="mt-1 text-xs text-slate-500 hover:text-white underline"
        >
          Clear
        </button>
      </div>

      {/* Fast Selector */}
      <div className="mb-3">
        <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">
          Fast Selector {symbols.length}/100 Liquidity
        </p>
        <div className="flex flex-wrap gap-1">
          {FAST_SELECTOR.map((sym) => {
            const selected = isSelected(sym)
            const stock = stockBySymbol.get(sym)
            return (
              <button
                key={sym}
                onClick={() => {
                  if (selected) {
                    remove(sym)
                  } else {
                    add(sym)
                    if (stock) onSelectSymbol(sym, stock)
                  }
                }}
                className={`px-2 py-1 text-[10px] rounded border transition-colors ${
                  selected
                    ? "bg-blue-600 border-blue-600 text-white"
                    : "bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {sym}
              </button>
            )
          })}
          <button
            onClick={() => {}}
            className="px-2 py-1 text-[10px] rounded border bg-slate-800 border-slate-600 text-slate-400 hover:text-white"
          >
            +
          </button>
        </div>
      </div>

      {/* Symbol/Quote + Signal Query toggles */}
      <div className="flex items-center justify-between mb-3 text-xs">
        <div className="flex items-center gap-1">
          <input
            type="checkbox"
            defaultChecked
            className="rounded text-blue-600 bg-slate-800 border-slate-600"
          />
          <label className="text-slate-300 cursor-pointer">Symbol / Quote</label>
        </div>
        <div className="flex items-center gap-1">
          <input
            type="checkbox"
            defaultChecked
            className="rounded text-blue-600 bg-slate-800 border-slate-600"
          />
          <label className="text-slate-300 cursor-pointer">Signal Query</label>
        </div>
        <button
          onClick={() => {
            if (symbols.length > 0) {
              const first = symbols[0]
              const stock = stockBySymbol.get(first)
              if (stock) onSelectSymbol(first, stock)
            }
          }}
          className="px-2 py-1 bg-blue-600 text-white text-[10px] rounded hover:bg-blue-500 border border-blue-500"
        >
          Run Signal Query (5 Symbols)
        </button>
      </div>

      {/* Stock list */}
      <div className="overflow-y-auto max-h-[400px]">
        {filtered.length === 0 ? (
          <p className="text-xs text-slate-500 italic text-center py-4">
            No stocks match your search.
          </p>
        ) : (
          <ul className="divide-y divide-slate-700">
            {filtered.map((stock) => {
              const selected = isSelected(stock.symbol)
              return (
                <li
                  key={stock.symbol}
                  className="flex items-center justify-between p-1.5 cursor-pointer hover:bg-slate-800/50 rounded-lg transition-colors"
                  onClick={() => onSelectSymbol(stock.symbol, stock)}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`stock-${stock.symbol}`}
                      checked={selected}
                      onChange={() => {
                        if (selected) {
                          remove(stock.symbol)
                        } else {
                          add(stock.symbol)
                          onSelectSymbol(stock.symbol, stock)
                        }
                      }}
                      className="rounded text-blue-600 focus:ring-blue-500 bg-slate-800 border-slate-600"
                    />
                    <div>
                      <div className="text-xs font-medium text-slate-100">
                        {stock.symbol}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate max-w-[120px]">
                        {stock.name}
                      </div>
                    </div>
                  </div>
                  <span className={selected ? "text-green-400 text-xs font-semibold" : "text-slate-500 text-xs"}>
                    {selected ? "Added" : "Add"}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="mt-3 p-3 rounded bg-amber-900/10 border border-amber-500/20">
          <p className="text-xs text-amber-400">{error}</p>
        </div>
      )}

      <div className="mt-auto mt-3 text-xs text-slate-500">
        {symbols.length} / {canAdd ? "100" : "100"} selected
        {!canAdd && " — maximum reached."}
      </div>
    </section>
  )
}
