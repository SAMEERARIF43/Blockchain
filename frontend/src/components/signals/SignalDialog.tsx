"use client"

import { useCallback, useState, useEffect } from "react"

import type { SignalItem } from "@/types/api"
import type { ReliabilityResponse } from "@/types/api"

const DISCLAIMER = "AI estimate for education, not financial advice."

interface SignalDialogProps {
  open: boolean
  signals: SignalItem[]
  reliabilityBySymbol: Record<string, ReliabilityResponse | null>
  activeSymbol: string | null
  onClose: () => void
}

/** Strength = distance from a neutral 0.50 probability. Strongest first. */
function rankSignals(signals: SignalItem[]): SignalItem[] {
  return [...signals].sort(
    (a, b) =>
      Math.abs(b.probability_up - 0.5) - Math.abs(a.probability_up - 0.5),
  )
}

function hitRateText(rel: ReliabilityResponse | null): string {
  if (!rel) return "No reliability data yet."
  if (rel.sample_size == null || rel.sample_size < 30) {
    return `Not enough resolved signals yet (${rel.sample_size}).`
  }
  const pct = Math.round((rel.hit_rate ?? 0) * 100)
  return `Past accuracy of similar signals: ${pct}% from ${rel.sample_size} resolved out-of-sample signals.`
}

export default function SignalDialog({
  open,
  signals,
  reliabilityBySymbol,
  activeSymbol,
  onClose,
}: SignalDialogProps) {
  const ranked = rankSignals(signals)
  const activeSignal = activeSymbol
    ? signals.find((s) => s.symbol === activeSymbol)
    : null
  const activeReliability = activeSymbol
    ? reliabilityBySymbol[activeSymbol] ?? null
    : null
  const [viewAll, setViewAll] = useState(false)

  // Show the top signals by default; "View all" expands to the full list.
  const displaySignals = viewAll ? ranked : ranked.slice(0, 3)

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    },
    [onClose],
  )

  useEffect(() => {
    if (open) {
      document.addEventListener("keydown", handleKeyDown)
      document.body.style.overflow = "hidden"
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown)
      document.body.style.overflow = ""
    }
  }, [open, handleKeyDown])

  if (!open) return null

  const activeDetail = activeSignal ? (
    <section className="rounded-xl border border-blue-500/20 bg-blue-900/10 p-6 mb-6">
      <div className="flex items-center gap-2 mb-2">
        <span className="font-mono font-bold text-blue-400">{activeSignal.symbol}</span>
        <span className="text-xs font-medium text-blue-400 uppercase tracking-wider">
          signal date {activeSignal.signal_date}
        </span>
      </div>
      <p className="text-xl font-bold text-slate-100 mb-1">
        {activeSignal.display_direction}
      </p>
      <p className="text-sm text-slate-400 mb-4">
        Probability of UP{" "}
        <span className="font-mono font-semibold text-blue-400">
          {(activeSignal.probability_up * 100).toFixed(0)}%
        </span>{" "}
        (model {activeSignal.model_version}, data as of{" "}
        <span className="font-mono text-xs text-slate-300">{activeSignal.data_as_of}</span>)
      </p>
      <p className="text-sm text-amber-400 mb-2">
        {hitRateText(activeReliability)}
      </p>
      <p className="text-xs text-amber-400 italic">
        {DISCLAIMER}
      </p>
    </section>
  ) : null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Signal summary"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-2xl bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl p-6 m-4 flex flex-col">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-slate-100">Signal summary</h2>
          <button
            onClick={onClose}
            className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Dismiss signal modal"
          >
            <span className="block w-5 h-5" dangerouslySetInnerHTML={{ __html: "&times;" }} />
          </button>
        </div>

        {activeDetail}

        <section className="flex-1 overflow-y-auto">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-300">
              Ranked signals (strongest first)
            </h3>
            {ranked.length > 3 && (
              <button
                onClick={() => setViewAll(!viewAll)}
                className="text-xs text-blue-400 hover:text-blue-300 underline hover:no-underline font-medium"
                aria-expanded={viewAll}
              >
                {viewAll ? "Show fewer" : `View all ${ranked.length} signals`}
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Ranking orders signals by distance from a neutral 50% probability.{" "}
            <span className="font-medium text-amber-400">
              It is not investment advice.
            </span>
          </p>
          <ul className="divide-y divide-slate-700">
            {displaySignals.length === 0 ? (
              <li className="p-3 text-sm text-slate-400">
                No signals available for the selected stocks.
              </li>
            ) : (
              displaySignals.map((s) => {
                const rel = reliabilityBySymbol[s.symbol] ?? null
                const isActive = s.symbol === activeSymbol
                return (
                  <li key={s.symbol} className="p-3 rounded-lg bg-slate-800/50">
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`font-mono font-semibold text-sm ${isActive ? "text-blue-300" : "text-slate-200"}`}
                      >
                        {s.symbol}
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          s.display_direction === "likely UP"
                            ? "text-green-400"
                            : s.display_direction === "likely DOWN"
                            ? "text-red-400"
                            : "text-slate-500"
                        }`}
                      >
                        {s.display_direction}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <span>{(s.probability_up * 100).toFixed(0)}% UP</span>
                      <span className="text-slate-600">•</span>
                      <span>data as of {s.data_as_of}</span>
                      <span className="text-slate-600">•</span>
                      <span>{hitRateText(rel)}</span>
                    </div>
                  </li>
                )
              })
            )}
          </ul>
        </section>

        <div className="mt-6 border-t border-slate-700 pt-4">
          <p className="text-xs text-amber-400 italic">
            {DISCLAIMER}
          </p>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-blue-600 text-white rounded-md text-sm hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  )
}
