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

import type { HistoricalSignal } from "@/types/api"
import type { ReliabilityResponse } from "@/types/api"

const PROBABILITY_COLOR = "#22d3ee"
const DIAGONAL_COLOR = "#94a3b8"
const CALIBRATION_DOT_COLOR = "#34d399"
const UP_BAND_COLOR = "#15803d"
const DOWN_BAND_COLOR = "#b91c1c"

interface ReliabilityPanelsProps {
  symbol: string
  reliability: ReliabilityResponse | null
  history: HistoricalSignal[]
}

/** Bin resolved signals by predicted probability and compute observed up-rate. */
function binCalibration(signals: HistoricalSignal[]) {
  const bins = Array.from({ length: 10 }, () => ({
    predicted: [] as number[],
    observed: [] as number[],
  }))
  signals.forEach((s) => {
    if (s.outcome === "pending") return
    const p = s.probability_up
    const binIndex = Math.min(Math.floor(p * 10), 9)
    const observedUp =
      (s.direction === "UP" && s.outcome === "correct") ||
      (s.direction === "DOWN" && s.outcome === "incorrect")
        ? 1
        : 0
    bins[binIndex].predicted.push(p)
    bins[binIndex].observed.push(observedUp)
  })
  return bins
    .map((b) => {
      // Need both predicted and observed data to compute calibration
      if (b.predicted.length === 0 || b.observed.length === 0) return null
      const meanPredicted =
        b.predicted.reduce((a, b) => a + b, 0) / b.predicted.length
      const observedUpRate =
        b.observed.reduce((a, b) => a + b, 0) / b.observed.length
      return {
        x: meanPredicted * 100,
        y: observedUpRate * 100,
        count: b.predicted.length,
      }
    })
    .filter(Boolean) as { x: number; y: number; count: number }[]
}

const MetricCard = memo(function MetricCard({
  title,
  value,
  sub,
}: {
  title: string
  value: string | number
  sub?: string
}) {
  return (
    <div className="bg-slate-800/50 rounded-lg border border-slate-700 p-3">
      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
        {title}
      </div>
      <div className="text-xs font-bold text-slate-100">{value}</div>
      {sub && <div className="text-[10px] text-slate-500 mt-0.5">{sub}</div>}
    </div>
  )
})

const ValidationMetrics = memo(function ValidationMetrics({
  reliability,
}: {
  reliability: ReliabilityResponse | null
}) {
  const insufficient = reliability?.sample_size == null || reliability.sample_size < 30
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
      <h3 className="text-xs font-bold text-slate-100 uppercase tracking-wider mb-3">
        Validation Metrics
      </h3>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <MetricCard title="Pass Rate" value={insufficient ? "—" : `${(reliability!.hit_rate! * 100).toFixed(1)}%`} sub="Out-of-sample" />
        <MetricCard title="Sample Size" value={reliability?.sample_size ?? "—"} sub="Resolved signals" />
        <MetricCard
          title="Brier Score"
          value={reliability?.brier_score == null ? "—" : reliability.brier_score.toFixed(3)}
          sub="Lower = better"
        />
        <MetricCard
          title="Expected Cal. Error"
          value={reliability?.ece == null ? "—" : reliability.ece.toFixed(3)}
          sub="ECE deviation"
        />
      </div>
      <div className="bg-slate-800/30 rounded border border-slate-700/50 p-2">
        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
          Unconditional PSX Baseline
        </div>
        <div className="text-xs font-bold text-slate-100">
          {reliability?.baseline_accuracy == null ? "—" : `${(reliability.baseline_accuracy * 100).toFixed(1)}%`}
        </div>
        <div className="text-[10px] text-slate-500 mt-0.5">
          58.1% drift vs. random walk
        </div>
      </div>
    </div>
  )
})

const ProbabilityTrajectory = memo(function ProbabilityTrajectory({
  history,
}: {
  history: HistoricalSignal[]
}) {
  const data = history
    .filter((s) => s.outcome !== "pending")
    .map((s, i) => ({
      x: i + 1,
      probability: s.probability_up * 100,
      direction: s.direction,
    }))

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
      <h3 className="text-xs font-bold text-slate-100 uppercase tracking-wider mb-3">
        Probability Trajectory
      </h3>
      {data.length === 0 ? (
        <div className="h-48 w-full flex items-center justify-center">
          <p className="text-xs text-slate-500">No resolved signals yet.</p>
        </div>
      ) : (
      <div className="h-48 w-full">
        <ResponsiveContainer>
          <LineChart
            data={data}
            margin={{ top: 10, right: 10, bottom: 20, left: 30 }}
          >
            <defs>
              <linearGradient id="probGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.6} />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="x" tick={{ fontSize: 9, fill: "#64748b" }} hide />
            <YAxis
              domain={[0, 100]}
              tick={{ fontSize: 9, fill: "#64748b" }}
              label={{ value: "Probability (%)", position: "insideLeft", fill: "#64748b" }}
            />
            <Tooltip
              content={({ active, payload }: any) => {
                if (active && payload && payload.length) {
                  const { probability, direction } = payload[0].payload
                  return (
                    <div className="bg-slate-800 border border-slate-600 p-2 rounded text-xs">
                      <div className="text-slate-100">{direction}</div>
                      <div className="font-semibold text-blue-300">{probability.toFixed(0)}% UP</div>
                    </div>
                  )
                }
                return null
              }}
            />
            <ReferenceLine y={50} stroke="#ef4444" strokeDasharray="4 4" />
            <Line
              type="monotone"
              dataKey="probability"
              stroke={PROBABILITY_COLOR}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3, fill: PROBABILITY_COLOR }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      )}
      <div className="flex gap-4 text-[10px] mt-2">
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-green-500" />
          <span className="text-slate-300">Likely UP</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-red-500" />
          <span className="text-slate-300">Likely DOWN</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-slate-600" />
          <span className="text-slate-400">Neutral 50%</span>
        </div>
      </div>
    </div>
  )
})

const ReliabilityDiagram = memo(function ReliabilityDiagram({
  history,
}: {
  history: HistoricalSignal[]
}) {
  const points = binCalibration(history)
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
      <h3 className="text-xs font-bold text-slate-100 uppercase tracking-wider mb-3">
        Reliability Diagram
      </h3>
      {points.length === 0 ? (
        <div className="h-48 w-full flex items-center justify-center">
          <p className="text-xs text-slate-500">No resolved signals to calibrate yet.</p>
        </div>
      ) : (
      <div className="h-48 w-full">
        <ResponsiveContainer>
          <ScatterChart
            margin={{ top: 10, right: 10, bottom: 40, left: 50 }}
          >
            <defs>
              <linearGradient id="diagGradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#94a3b8" stopOpacity={0.6} />
                <stop offset="100%" stopColor="#94a3b8" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis
              type="number"
              name="Mean Predicted Probability (%)"
              domain={[0, 100]}
              tick={{ fontSize: 9, fill: "#64748b" }}
              axisLine={{ stroke: "#1e293b" }}
              tickLine={{ stroke: "#1e293b" }}
            />
            <YAxis
              type="number"
              name="Observed Up-Rate (%)"
              domain={[0, 100]}
              tick={{ fontSize: 9, fill: "#64748b" }}
              axisLine={{ stroke: "#1e293b" }}
              tickLine={{ stroke: "#1e293b" }}
            />
            <Tooltip
              content={({ active, payload }: any) => {
                if (active && payload && payload.length) {
                  const { x, y, count } = payload[0].payload
                  return (
                    <div className="bg-slate-800 border border-slate-600 p-2 rounded text-xs">
                      <div className="text-slate-100">Predicted: {x.toFixed(0)}%</div>
                      <div className="text-slate-100">Observed: {y.toFixed(0)}%</div>
                      <div className="text-slate-100">Signals: {count}</div>
                    </div>
                  )
                }
                return null
              }}
            />
            <Scatter
              name="Calibration Bins"
              data={points}
              fill={CALIBRATION_DOT_COLOR}
            >
              {points.map((entry) => (
                <Cell key={`${entry.x}-${entry.y}`} fill={CALIBRATION_DOT_COLOR} />
              ))}
            </Scatter>
            <Line
              type="linear"
              data={[
                { x: 0, y: 0 },
                { x: 100, y: 100 },
              ]}
              x="x"
              y="y"
              stroke={DIAGONAL_COLOR}
              strokeDasharray="4 4"
              strokeWidth={1.5}
              dot={false}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      )}
      <p className="text-[10px] text-slate-500 mt-2">
        Dots near the diagonal mean predicted probability matches observed up-rate.
      </p>
    </div>
  )
})

export default function ReliabilityPanels({
  symbol,
  reliability,
  history,
}: ReliabilityPanelsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-1">
        <ValidationMetrics reliability={reliability} />
      </div>
      <div className="lg:col-span-1">
        <ProbabilityTrajectory history={history} />
      </div>
      <div className="lg:col-span-1">
        <ReliabilityDiagram history={history} />
      </div>
    </div>
  )
}
