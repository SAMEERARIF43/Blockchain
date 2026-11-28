/* Watchlist state hook.
   - Max 20 symbols (enforced with friendly message)
   - Persists to localStorage (SSR-safe, try/catch)
   - Defaults from env when storage is empty
   - Functions: add, remove, toggle, clear
*/

import { useState, useCallback, useEffect } from "react"
import { loadWatchlist, saveWatchlist } from "@/lib/watchlist"

const MAX_SYMBOLS = 100
const DEFAULT_SYMBOLS =
  typeof process !== "undefined" && process.env.NEXT_PUBLIC_DEFAULT_WATCHLIST_SYMBOLS
    ? process.env.NEXT_PUBLIC_DEFAULT_WATCHLIST_SYMBOLS
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : ["OGDC", "HBL", "LUCK"]

export function useWatchlist() {
  const [symbols, setSymbols] = useState<string[]>(DEFAULT_SYMBOLS)
  const [error, setError] = useState<string | null>(null)

  // Load from localStorage on mount (after SSR)
  useEffect(() => {
    // Apply saved browser data after hydration to keep the server markup stable.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSymbols(loadWatchlist(DEFAULT_SYMBOLS))
    setError(null)
  }, [])

  const add = useCallback(
    (symbol: string) => {
      setError(null)
      const upper = symbol.toUpperCase()
      if (symbols.includes(upper)) {
        setError(`${upper} is already in your watchlist.`)
        return
      }
      if (symbols.length >= MAX_SYMBOLS) {
        setError(`Maximum ${MAX_SYMBOLS} stocks in watchlist. Remove one first.`)
        return
      }
      const next = [...symbols, upper]
      setSymbols(next)
      saveWatchlist(next)
    },
    [symbols]
  )

  const remove = useCallback(
    (symbol: string) => {
      setError(null)
      const upper = symbol.toUpperCase()
      const next = symbols.filter((s) => s !== upper)
      setSymbols(next)
      saveWatchlist(next)
    },
    [symbols]
  )

  const toggle = useCallback(
    (symbol: string) => {
      if (symbols.includes(symbol)) {
        remove(symbol)
      } else {
        add(symbol)
      }
    },
    [symbols, add, remove]
  )

  const clear = useCallback(() => {
    setError(null)
    setSymbols([])
    saveWatchlist([])
  }, [])

  return {
    symbols,
    error,
    add,
    remove,
    toggle,
    clear,
    canAdd: symbols.length < MAX_SYMBOLS,
    count: symbols.length,
  }
}
