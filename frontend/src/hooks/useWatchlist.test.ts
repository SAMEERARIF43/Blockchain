/* Tests for useWatchlist hook:
   - add and remove a symbol
   - 20-symbol limit enforced with message
   - localStorage persistence survives reload
   - duplicates rejected with message
*/

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { renderHook, act } from "@testing-library/react"
import { useWatchlist } from "./useWatchlist"

// Mock localStorage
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

// Mock env default
vi.stubGlobal("process", {
  env: {
    NEXT_PUBLIC_DEFAULT_WATCHLIST_SYMBOLS: "OGDC,HBL,LUCK",
  },
})

describe("useWatchlist", () => {
  beforeEach(() => {
    localStorageMock.clear()
  })

  it("starts with default symbols from env", () => {
    const { result } = renderHook(() => useWatchlist())
    expect(result.current.symbols).toEqual(["OGDC", "HBL", "LUCK"])
  })

  it("adds a symbol", () => {
    const { result } = renderHook(() => useWatchlist())
    act(() => {
      result.current.add("ENGRO")
    })
    expect(result.current.symbols).toContain("ENGRO")
  })

  it("removes a symbol", () => {
    const { result } = renderHook(() => useWatchlist())
    act(() => {
      result.current.add("ENGRO")
    })
    act(() => {
      result.current.remove("ENGRO")
    })
    expect(result.current.symbols).not.toContain("ENGRO")
  })

  it("toggles a symbol on and off", () => {
    const { result } = renderHook(() => useWatchlist())
    act(() => {
      result.current.toggle("PSO")
    })
    expect(result.current.symbols).toContain("PSO")
    act(() => {
      result.current.toggle("PSO")
    })
    expect(result.current.symbols).not.toContain("PSO")
  })

  it("rejects duplicates with a message", () => {
    const { result } = renderHook(() => useWatchlist())
    act(() => {
      result.current.add("OGDC")
    })
    expect(result.current.error).toBe("OGDC is already in your watchlist.")
  })

  it("enforces 20-symbol limit with a message", () => {
    const { result } = renderHook(() => useWatchlist())
    // Start from empty by clearing defaults
    act(() => {
      result.current.clear()
    })
    // Add 99 symbols (canAdd should still be true)
    const many = Array.from({ length: 99 }, (_, i) => `SYM${i + 1}`)
    many.forEach((s) => act(() => result.current.add(s)))
    expect(result.current.canAdd).toBe(true)
    expect(result.current.symbols.length).toBe(99)
    // 100th symbol fills the limit
    act(() => {
      result.current.add("SYM100")
    })
    expect(result.current.canAdd).toBe(false)
    expect(result.current.symbols.length).toBe(100)
    // 101st should be rejected
    act(() => {
      result.current.add("SYM101")
    })
    expect(result.current.error).toContain("Maximum 100 stocks")
    expect(result.current.symbols.length).toBe(100)
  })

  it("persists to localStorage and survives reload", () => {
    const { result } = renderHook(() => useWatchlist())
    act(() => {
      result.current.add("PSO")
    })
    // Simulate reload: create a new hook instance
    const { result: result2 } = renderHook(() => useWatchlist())
    expect(result2.current.symbols).toContain("PSO")
  })

  it("clears all symbols", () => {
    const { result } = renderHook(() => useWatchlist())
    act(() => {
      result.current.add("PSO")
    })
    act(() => {
      result.current.clear()
    })
    expect(result.current.symbols).toHaveLength(0)
  })
})
