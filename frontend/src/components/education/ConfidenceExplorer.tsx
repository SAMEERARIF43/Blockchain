"use client"

import { useMemo, useState } from "react"
import type { HistoricalSignal, SignalItem } from "@/types/api"
import InfoTip from "@/components/ui/InfoTip"

interface ConfidenceExplorerProps {
  signal: SignalItem | null
  history: HistoricalSignal[]
}

function percentage(value: number): string {
  return `${Math.round(value * 100)}%`
}

export default function ConfidenceExplorer({ signal, history }: ConfidenceExplorerProps) {
  const [threshold, setThreshold] = useState(55)
  const probability = signal?.probability_up ?? null
  const direction = probability === null
    ? "No current signal"
    : probability > 0.55
      ? "Likely up"
      : probability < 0.45
        ? "Likely down"
        : "No clear direction"

  const historical = useMemo(() => {
    const selected = history.filter((item) => {
      if (item.direction === "UP") return item.probability_up >= threshold / 100
      if (item.direction === "DOWN") return item.probability_up <= (100 - threshold) / 100
      return false
    })
    const resolved = selected.filter((item) => item.outcome === "correct" || item.outcome === "incorrect")
    const hits = resolved.filter((item) => item.outcome === "correct").length
    return {
      selected: selected.length,
      resolved: resolved.length,
      hitRate: resolved.length ? hits / resolved.length : null,
    }
  }, [history, threshold])

  return (
    <section className="card confidence-card" aria-labelledby="confidence-heading">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Probability, not certainty</span>
          <h2 id="confidence-heading">Signal confidence</h2>
        </div>
        {signal && <span className="data-chip">{signal.symbol} · {signal.signal_date}</span>}
      </div>

      <div className="gauge-wrap">
        <div className="probability-value">
          <strong>{probability === null ? "—" : percentage(probability)}</strong>
          <span>{direction}</span>
        </div>
        <div
          className="probability-gauge"
          role="img"
          aria-label={probability === null
            ? "No current probability available"
            : `${percentage(probability)} probability of an up day; ${direction}`}
        >
          <span className="gauge-zone gauge-down" />
          <span className="gauge-zone gauge-neutral" />
          <span className="gauge-zone gauge-up" />
          {probability !== null && <span className="gauge-marker" style={{ left: `${probability * 100}%` }} />}
          <span className="gauge-label gauge-label-down">Likely down<br />&lt;45%</span>
          <span className="gauge-label gauge-label-neutral">No clear direction<br />45–55%</span>
          <span className="gauge-label gauge-label-up">Likely up<br />&gt;55%</span>
        </div>
      </div>

      <p className="explain-copy">
        Predictions between 45% and 55% are a dead zone: the evidence is too close to a coin flip.
        Filtering these days avoids presenting weak probabilities as confident calls.
      </p>

      <div className="threshold-panel">
        <div className="threshold-heading">
          <label htmlFor="confidence-threshold">Explore signal filtering</label>
          <output htmlFor="confidence-threshold">{threshold}% confidence</output>
        </div>
        <input
          id="confidence-threshold"
          type="range"
          min="55"
          max="85"
          step="1"
          value={threshold}
          onChange={(event) => setThreshold(Number(event.target.value))}
          aria-describedby="threshold-help"
        />
        <div className="range-labels"><span>More signals</span><span>Higher confidence</span></div>
        <div id="threshold-help" className="threshold-help">
          At this cutoff, <strong>{historical.selected}</strong> historical signals remain
          ({historical.resolved} resolved). Resolved hit rate:{" "}
          <strong>{historical.hitRate === null ? "Not enough resolved signals" : percentage(historical.hitRate)}</strong>.
          <InfoTip term="Hit Rate" />
        </div>
        <p className="fine-print">
          Raising the cutoff usually reduces signal count. This view recalculates from the selected symbol’s
          historical out-of-sample signals; it does not change the model or create new forecasts.
        </p>
      </div>
    </section>
  )
}
