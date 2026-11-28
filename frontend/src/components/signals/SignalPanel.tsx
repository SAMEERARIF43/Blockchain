"use client"

import { useCallback, useEffect } from "react"

import type { ReliabilityResponse } from "@/types/api"
import type { SignalItem } from "@/types/api"

const DISCLAIMER = "AI estimate for education, not financial advice."

interface SignalPanelProps {
  signal: SignalItem
  reliability: ReliabilityResponse | null
  onClose: () => void
}

function hitRateText(rel: ReliabilityResponse | null): string {
  if (!rel) return "No reliability data yet."
  if (rel.sample_size == null || rel.sample_size < 30) {
    return `Not enough resolved signals yet (${rel.sample_size}).`
  }
  const pct = Math.round((rel.hit_rate ?? 0) * 100)
  return `Past accuracy of similar signals: ${pct}% from ${rel.sample_size} resolved out-of-sample signals.`
}

export default function SignalPanel({
  signal,
  reliability,
  onClose,
}: SignalPanelProps) {
  const isUp = signal.direction === "UP"

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    },
    [onClose],
  )

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-end p-4 pointer-events-none"
      role="dialog"
      aria-modal="true"
      aria-label="Signal status"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-auto"
        onClick={onClose}
      />
      <div
        className="pointer-events-auto w-full max-w-md bg-slate-900 rounded-xl border border-slate-700 shadow-2xl p-4 m-2 mb-6 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between">
          <button
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Close signal panel"
          >
            <span className="block w-4 h-4" dangerouslySetInnerHTML={{ __html: "&times;" }} />
          </button>
        </div>

        <div className="flex items-center gap-2 mb-1">
          <span className="text-[10px] font-bold text-green-400 uppercase tracking-wider">
            Signal Active
          </span>
          <span className="text-[10px] font-mono text-slate-400">{signal.signal_date}</span>
          <span
            className={`text-[10px] font-bold rounded px-1.5 py-0.5 border ${
              signal.status === "new"
                ? "bg-blue-900/20 border-blue-500/30 text-blue-400"
                : "bg-amber-900/20 border-amber-500/30 text-amber-400"
            }`}
          >
            {signal.status === "new" ? "PENDING" : "RESOLVED"} ({signal.model_version.replace("psx-", "").slice(0, 4)})
          </span>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Direction</span>
            <span
              className={`font-bold text-slate-100 ${isUp ? "text-green-400" : "text-red-400"}`}
            >
              Likely {isUp ? "UP" : "DOWN"}
            </span>
            <span className="text-slate-500 font-mono">
              ({Math.round(signal.probability_up * 100)}%)
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Evaluation Horizon</span>
            <span className="text-slate-300 font-mono">
              5 trading days past-signal
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Data as of</span>
            <span className="text-slate-300 font-mono">{signal.data_as_of}</span>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-700">
          <p className="text-[10px] text-amber-400 italic mb-2">{hitRateText(reliability)}</p>
          <p className="text-[10px] text-amber-400 italic">{DISCLAIMER}</p>
        </div>

        <div className="mt-2 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-blue-600 text-white text-[10px] rounded hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  )
}
