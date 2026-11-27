"use client"

import { useState, useEffect, useCallback } from "react"
import { fetchStocks, healthCheck } from "@/lib/api"
import { Stock } from "@/types/api"
import StockPicker from "@/components/watchlist/StockPicker"
import WatchlistTabs from "@/components/watchlist/WatchlistTabs"
import LoadingSkeleton from "@/components/ui/LoadingSkeleton"
import ApiError from "@/components/ui/ApiError"

export default function HomePage() {
  const [stocks, setStocks] = useState<Stock[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeSymbol, setActiveSymbol] = useState<string | null>(null)

  const loadStocks = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchStocks()
      setStocks(data.stocks)
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message)
      } else {
        setError("Unknown error loading stocks")
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadStocks()
  }, [loadStocks])

  const handleRetry = () => {
    loadStocks()
  }

  const handleSelectSymbol = (symbol: string) => {
    setActiveSymbol(symbol)
  }

  const activeStock = stocks.find((s) => s.symbol === activeSymbol)

  if (loading) {
    return (
      <main className="max-w-2xl mx-auto p-6">
        <LoadingSkeleton />
      </main>
    )
  }

  if (error) {
    return (
      <main className="max-w-2xl mx-auto p-6">
        <ApiError message={error} onRetry={handleRetry} />
      </main>
    )
  }

  return (
    <main className="max-w-2xl mx-auto p-6 space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4">
          <StockPicker stocks={stocks} />
        </div>
        <div className="lg:col-span-8">
          <WatchlistTabs
            stocks={stocks}
            onSelectSymbol={handleSelectSymbol}
            activeSymbol={activeSymbol}
          />
        </div>
      </section>

      {/* Active stock placeholder — chart comes in Chunk 4 */}
      {activeSymbol && activeStock && (
        <section className="rounded-xl border border-blue-200 bg-blue-50 p-6 shadow-sm">
          <h2 className="text-lg font-bold text-blue-900 mb-2">
            {activeStock.symbol} — {activeStock.name}
          </h2>
          <p className="text-sm text-blue-700">Chart coming in Chunk 4</p>
        </section>
      )}
    </main>
  )
}
