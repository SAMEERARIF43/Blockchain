/* StockPicker — list of the 15 available PSX stocks with search/filter and
   checkboxes. Users can add/remove stocks from their watchlist.
   Dev B owns this.
*/

"use client"

import { useState } from "react"
import { Stock } from "@/types/api"
import { useWatchlist } from "@/hooks/useWatchlist"

interface StockPickerProps {
  stocks: Stock[]
}

export default function StockPicker({ stocks }: StockPickerProps) {
  const [search, setSearch] = useState("")
  const { symbols, add, remove, canAdd, error } = useWatchlist()

  const filtered = stocks.filter(
    (s) =>
      s.symbol.toLowerCase().includes(search.toLowerCase()) ||
      s.name.toLowerCase().includes(search.toLowerCase())
  )

  const isSelected = (symbol: string) => symbols.includes(symbol)

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-gray-900 mb-4">Select stocks</h2>

      {/* Search box */}
      <div className="mb-4">
        <label htmlFor="stock-search" className="block text-sm font-medium text-gray-700 mb-1">
          Search stocks
        </label>
        <input
          id="stock-search"
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by symbol or name..."
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-gray-500 italic">No stocks match your search.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {filtered.map((stock) => {
            const selected = isSelected(stock.symbol)
            return (
              <li key={stock.symbol} className="flex items-center justify-between p-2">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id={`stock-${stock.symbol}`}
                    checked={selected}
                    onChange={() => {
                      if (selected) {
                        remove(stock.symbol)
                      } else {
                        add(stock.symbol)
                      }
                    }}
                    className="rounded text-blue-600 focus:ring-blue-500"
                  />
                  <label
                    htmlFor={`stock-${stock.symbol}`}
                    className="text-sm font-medium text-gray-900 cursor-pointer select-none"
                  >
                    {stock.symbol}
                  </label>
                  <span className="text-xs text-gray-500">{stock.name}</span>
                </div>
                <span className={selected ? "text-green-600 font-semibold" : "text-gray-400"}>
                  {selected ? "Added" : "Add"}
                </span>
              </li>
            )
          })}
        </ul>
      )}

      {/* Error/message area */}
      {error && (
        <div className="mt-3 p-3 rounded bg-amber-50 border border-amber-200">
          <p className="text-sm text-amber-800">{error}</p>
        </div>
      )}

      <div className="mt-4 text-sm text-gray-600">
        {symbols.length} / {canAdd ? "20" : "20"} stocks selected
        {!canAdd && " — maximum reached."}
      </div>
    </section>
  )
}
