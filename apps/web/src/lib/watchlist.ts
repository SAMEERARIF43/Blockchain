/* localStorage helpers for watchlist persistence.
   Wrapped in try/catch; SSR-safe (returns defaults outside browser).
*/

const STORAGE_KEY = "psx-watchlist"

export function loadWatchlist(defaultSymbols: string[]): string[] {
  if (typeof window === "undefined") return defaultSymbols
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultSymbols
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed) && parsed.every((s) => typeof s === "string")) {
      return parsed
    }
  } catch {
    // Ignore storage errors; fall back to defaults
  }
  return defaultSymbols
}

export function saveWatchlist(symbols: string[]): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(symbols))
  } catch {
    // Ignore storage errors
  }
}
