"use client"

import { memo } from "react"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ScatterChart,
  Scatter,
  Cell,
} from "recharts"
import type { HistoricalSignal, ReliabilityResponse } from "@/types/api"
import InfoTip from "@/components/ui/InfoTip"

interface ReliabilityPanelsProps {
  symbol: string
  reliability: ReliabilityResponse | null
  history: HistoricalSignal[]
}

function binCalibration(signals: HistoricalSignal[]) {
  const bins = Array.from({ length: 10 }, () => ({
    predicted: [] as number[],
    observed: [] as number[],
  }))
  signals.forEach((signal) => {
    if (signal.outcome === "pending") return
    const index = Math.min(Math.floor(signal.probability_up * 10), 9)
    const observedUp =
      (signal.direction === "UP" && signal.outcome === "correct") ||
      (signal.direction === "DOWN" && signal.outcome === "incorrect")
        ? 1
        : 0
    bins[index].predicted.push(signal.probability_up)
    bins[index].observed.push(observedUp)
  })
  return bins.flatMap((bin) => {
    if (!bin.predicted.length) return []
    return [{
      x: bin.predicted.reduce((sum, value) => sum + value, 0) / bin.predicted.length * 100,
      y: bin.observed.reduce((sum, value) => sum + value, 0) / bin.observed.length * 100,
      count: bin.predicted.length,
    }]
  })
}

function MetricCard({
  title,
  value,
  detail,
  info,
}: {
  title: string
  value: string | number
  detail: string
  info: "Hit Rate" | "Brier Score" | "ECE"
}) {
  return (
    <div className="metric-card">
      <div className="metric-title">{title}<InfoTip term={info} /></div>
      <strong>{value}</strong>
      <span>{detail}</span>
    </div>
  )
}

const ValidationMetrics = memo(function ValidationMetrics({
  reliability,
}: {
  reliability: ReliabilityResponse | null
}) {
  const hitRate = reliability?.hit_rate
  const hitRateValue = hitRate == null ? "—" : `${(hitRate * 100).toFixed(1)}%`
  return (
    <section className="card analytics-card">
      <div className="section-heading">
        <div><span className="eyebrow">Historical evaluation</span><h2>Validation metrics</h2></div>
        <span className="data-chip">{reliability?.horizon ?? "1d"}</span>
      </div>
      <div className="metric-grid">
        <MetricCard title="Hit rate" value={hitRateValue} detail="Resolved signal direction" info="Hit Rate" />
        <div className="metric-card">
          <div className="metric-title">Resolved sample</div>
          <strong>{reliability?.sample_size ?? "—"}</strong>
          <span>Signals with measured outcomes</span>
        </div>
        <MetricCard
          title="Brier score"
          value={reliability?.brier_score == null ? "—" : reliability.brier_score.toFixed(3)}
          detail="Lower is better"
          info="Brier Score"
        />
        <MetricCard
          title="Expected calibration error"
          value={reliability?.ece == null ? "—" : reliability.ece.toFixed(3)}
          detail="Lower means closer calibration"
          info="ECE"
        />
      </div>
      {reliability && reliability.sample_size < 30 && (
        <p className="sample-caveat">Small historical sample: read these figures cautiously.</p>
      )}
      <div className="baseline-row">
        <span>API-reported baseline accuracy</span>
        <strong>{reliability?.baseline_accuracy == null ? "—" : `${(reliability.baseline_accuracy * 100).toFixed(1)}%`}</strong>
      </div>
      {!reliability && <p className="empty-note">Validation data has not been returned for this symbol.</p>}
    </section>
  )
})

const ProbabilityTrajectory = memo(function ProbabilityTrajectory({
  history,
}: {
  history: HistoricalSignal[]
}) {
  const data = history.map((signal) => ({
    date: signal.signal_date,
    probability: signal.probability_up * 100,
    direction: signal.direction,
    outcome: signal.outcome,
  }))
  return (
    <section className="card analytics-card">
      <div className="section-heading">
        <div><span className="eyebrow">Signal history</span><h2>Predicted probability</h2></div>
        <span className="data-chip">Up probability</span>
      </div>
      {data.length === 0 ? <p className="empty-note">No historical probability points are available.</p> : (
        <>
          <div className="analytics-chart">
            <ResponsiveContainer>
              <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" tick={{ fontSize: 9, fill: "var(--text-muted)" }} tickFormatter={(value) => String(value).slice(5)} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: "var(--text-muted)" }} />
                <Tooltip content={({ active, payload }) => {
                  const point = payload?.[0]?.payload
                  if (!active || !point) return null
                  return (
                    <div className="chart-tooltip">
                      <strong>{point.date}</strong>
                      <span>{Number(point.probability).toFixed(1)}% probability up</span>
                      <span>{point.direction} · {point.outcome}</span>
                    </div>
                  )
                }} />
                <ReferenceLine y={45} stroke="var(--warning)" strokeDasharray="4 4" />
                <ReferenceLine y={55} stroke="var(--warning)" strokeDasharray="4 4" />
                <Line type="monotone" dataKey="probability" stroke="var(--blue)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="chart-caption">Dashed lines mark the 45%–55% neutral zone. Historical points are not a future forecast.</p>
        </>
      )}
    </section>
  )
})

const ReliabilityDiagram = memo(function ReliabilityDiagram({
  history,
}: {
  history: HistoricalSignal[]
}) {
  const points = binCalibration(history)
  return (
    <section className="card analytics-card">
      <div className="section-heading">
        <div><span className="eyebrow">Probability quality</span><h2>Calibration chart</h2></div>
        <span className="data-chip">Predicted vs. observed</span>
      </div>
      {points.length === 0 ? <p className="empty-note">Resolved signals are needed to draw calibration bins.</p> : (
        <>
          <div className="analytics-chart">
            <ResponsiveContainer>
              <ScatterChart margin={{ top: 8, right: 14, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis type="number" dataKey="x" name="Predicted" domain={[0, 100]} tick={{ fontSize: 9, fill: "var(--text-muted)" }} />
                <YAxis type="number" dataKey="y" name="Observed" domain={[0, 100]} tick={{ fontSize: 9, fill: "var(--text-muted)" }} />
                <Tooltip content={({ active, payload }) => {
                  const point = payload?.[0]?.payload
                  if (!active || !point) return null
                  return (
                    <div className="chart-tooltip">
                      <strong>Probability bin</strong>
                      <span>Predicted: {Number(point.x).toFixed(0)}%</span>
                      <span>Observed up rate: {Number(point.y).toFixed(0)}%</span>
                      <span>Resolved signals: {point.count}</span>
                    </div>
                  )
                }} />
                <ReferenceLine
                  segment={[{ x: 0, y: 0 }, { x: 100, y: 100 }]}
                  stroke="var(--text-muted)"
                  strokeDasharray="5 4"
                  ifOverflow="extendDomain"
                />
                <Scatter name="Observed bins" data={points} fill="var(--accent)">
                  {points.map((point) => <Cell key={`${point.x}-${point.y}`} fill="var(--accent)" />)}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <p className="chart-caption">Dots near the diagonal indicate that predicted probabilities align with observed up rates. Hover a dot for its sample size.</p>
        </>
      )}
    </section>
  )
})

export default function ReliabilityPanels({ symbol, reliability, history }: ReliabilityPanelsProps) {
  return (
    <div className="analytics-section">
      <div className="analytics-title">
        <span className="eyebrow">Evidence, not promises</span>
        <h2>{symbol ? `${symbol} model evaluation` : "Model evaluation"}</h2>
      </div>
      <div className="analytics-grid">
        <ValidationMetrics reliability={reliability} />
        <ProbabilityTrajectory history={history} />
        <ReliabilityDiagram history={history} />
      </div>
    </div>
  )
}
