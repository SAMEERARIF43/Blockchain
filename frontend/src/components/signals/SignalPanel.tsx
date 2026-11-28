"use client"

import { useCallback, useEffect } from "react"
import type { ReliabilityResponse, SignalItem } from "@/types/api"
import InfoTip from "@/components/ui/InfoTip"

interface SignalPanelProps {
  signal: SignalItem
  reliability: ReliabilityResponse | null
  onClose: () => void
}

function hitRateText(reliability: ReliabilityResponse | null): string {
  if (!reliability || reliability.hit_rate === null) return "No resolved-signal hit rate is available yet."
  if (reliability.sample_size < 30) {
    return `Early estimate: ${Math.round(reliability.hit_rate * 100)}% across ${reliability.sample_size} resolved signals. Small samples are especially uncertain.`
  }
  return `Historical hit rate: ${Math.round(reliability.hit_rate * 100)}% across ${reliability.sample_size} resolved out-of-sample signals.`
}

export default function SignalPanel({ signal, reliability, onClose }: SignalPanelProps) {
  const isNeutral = signal.direction !== "UP" && signal.direction !== "DOWN"
  const direction = signal.direction === "UP" ? "Likely up" : signal.direction === "DOWN" ? "Likely down" : "No clear direction"

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if (event.key === "Escape") onClose()
  }, [onClose])

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])

  return (
    <div className="signal-dialog-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="signal-dialog" role="dialog" aria-modal="true" aria-labelledby="signal-dialog-title">
        <div className="signal-dialog-heading">
          <div>
            <span className="eyebrow">Model output · {signal.symbol}</span>
            <h2 id="signal-dialog-title">Signal details</h2>
          </div>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="Close signal details">×</button>
        </div>
        <div className="signal-dialog-status">
          <span className={`signal-pill ${signal.direction === "UP" ? "up" : signal.direction === "DOWN" ? "down" : "neutral"}`}>
            {isNeutral ? "Filtered · no clear direction" : direction}
          </span>
          <span className="data-chip">{signal.status === "new" ? "Outcome pending" : "Resolved"}</span>
        </div>
        <div className="dialog-metrics">
          <div><span>Probability up</span><strong>{(signal.probability_up * 100).toFixed(1)}%</strong></div>
          <div><span>Probability down</span><strong>{(signal.probability_down * 100).toFixed(1)}%</strong></div>
          <div><span>Forecast horizon</span><strong>1 trading day</strong></div>
          <div><span>Signal date</span><strong>{signal.signal_date}</strong></div>
        </div>
        <div className="dialog-explanation">
          <p>These are model probabilities for the next trading day, not certainty. Predictions near 50% are marked neutral because the model has little directional separation.</p>
          <div className="dialog-hit-rate">{hitRateText(reliability)} <InfoTip term="Hit Rate" /></div>
          <p>Model: <strong>{signal.model_version}</strong> · Data as of: <strong>{signal.data_as_of}</strong></p>
        </div>
        <p className="dialog-disclaimer">AI estimate for education, not financial advice. Research use only.</p>
        <button type="button" className="dialog-dismiss" onClick={onClose}>Dismiss</button>
      </section>
    </div>
  )
}
