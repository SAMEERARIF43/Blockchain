/* WatchlistTabs — tabs/cards for selected stocks. Clicking one marks it as
   the active stock. Shows empty state when nothing is selected.
   Dev B owns this.
*/

"use client"

import { Stock } from "@/types/api"
import { useWatchlist } from "@/hooks/useWatchlist"

interface WatchlistTabsProps {
  stocks: Stock[]
  onSelectSymbol: (symbol: string) => void
  activeSymbol: string | null
}

export default function WatchlistTabs({
  stocks,
  onSelectSymbol,
  activeSymbol,
}: WatchlistTabsProps) {
  const { symbols, remove } = useWatchlist()
  const stockBySymbol = new Map(stocks.map((s) => [s.symbol, s]))

  if (symbols.length === 0) {
    return (
      <section className="rounded-xl border border-dashed border-slate-600 bg-slate-900 p-12 text-center">
        <p className="text-lg text-slate-400">Select at least one stock to begin.</p>
      </section>
    )
  }

  return (
    <section className="rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-sm">
      <h2 className="text-lg font-bold text-slate-100 mb-3">Your watchlist</h2>
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
        {symbols.map((symbol) => {
          const stock = stockBySymbol.get(symbol)
          const name = stock ? stock.name : symbol
          const isActive = activeSymbol === symbol
          return (
            <div key={symbol} className="flex items-center gap-1">
              <button
                onClick={() => onSelectSymbol(symbol)}
                className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                  isActive
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-600"
                }`}
              >
                {symbol}
                <span className="ml-2 text-xs opacity-70">{name}</span>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  remove(symbol)
                }}
                className="p-1 text-slate-500 hover:text-red-400"
                aria-label={`Remove ${symbol}`}
              >
                ×
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
