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

const PROBABILITY_COLOR = "#2563eb"
const DIAGONAL_COLOR = "#94a3b8"
const CALIBRATION_DOT_COLOR = "#15803d"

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
    // observed up: price went up iff (direction UP && correct) or (direction DOWN && incorrect)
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
      if (b.predicted.length === 0) return null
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

const ReliabilityCard = memo(function ReliabilityCard({
  reliability,
}: {
  reliability: ReliabilityResponse | null
}) {
  if (!reliability) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-gray-900 mb-2">Reliability</h3>
        <p className="text-sm text-gray-500">No reliability data available.</p>
      </div>
    )
  }
  const insufficient = reliability.sample_size < 30
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-gray-900 mb-3">Reliability</h3>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <div className="text-xs text-gray-500 uppercase tracking-wider">Hit rate</div>
          <div className="font-semibold text-gray-900">
            {insufficient
              ? `not enough history (${reliability.sample_size})`
              : `${(reliability.hit_rate ?? 0) * 100}%`}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-500 uppercase tracking-wider">Sample size</div>
          <div className="font-semibold text-gray-900">
            {reliability.sample_size}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-500 uppercase tracking-wider">Brier score</div>
          <div className="font-semibold text-gray-900">
            {reliability.brier_score == null ? "—" : reliability.brier_score.toFixed(3)}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-500 uppercase tracking-wider">ECE</div>
          <div className="font-semibold text-gray-900">
            {reliability.ece == null ? "—" : reliability.ece.toFixed(3)}
          </div>
        </div>
        <div className="col-span-2">
          <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">
            Baseline accuracy
          </div>
          <div className="text-xs text-gray-500">
            {reliability.baseline_accuracy == null
              ? "—"
              : `${(reliability.baseline_accuracy * 100).toFixed(0)}%`}
          </div>
        </div>
      </div>
      {insufficient && (
        <p className="mt-3 text-xs text-amber-800">
          Not enough resolved signals to show a hit-rate percentage.
        </p>
      )}
    </div>
  )
})

const ProbabilityChart = memo(function ProbabilityChart({
  history,
}: {
  history: HistoricalSignal[]
}) {
  const data = history
    .filter((s) => s.outcome !== "pending")
    .map((s) => ({
      date: s.signal_date,
      probability: s.probability_up * 100,
    }))
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-gray-900 mb-3">Probability history</h3>
      <div className="h-64 w-full">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 20, right: 20, bottom: 40, left: 40 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="date" tick={{ fontSize: 10 }} />
            <YAxis
              label={{ value: "Probability of UP (%)", angle: -90, position: "insideLeft" }}
              domain={[0, 100]}
              tick={{ fontSize: 10 }}
            />
            <Tooltip
              content={({ active, payload }: any) => {
                if (active && payload && payload.length) {
                  const { date, probability } = payload[0].payload
                  return (
                    <div className="bg-white border border-gray-200 p-2 rounded text-sm">
                      <div>{date}</div>
                      <div className="font-semibold">{probability.toFixed(0)}% UP</div>
                    </div>
                  )
                }
                return null
              }}
            />
            <ReferenceLine
              y={50}
              stroke="#ef4444"
              strokeDasharray="4 4"
              label={{ value: "50%", position: "inside", fill: "#ef4444" }}
            />
            <Line
              type="monotone"
              dataKey="probability"
              stroke={PROBABILITY_COLOR}
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-xs text-gray-500">
        Red line = neutral 50%. Each point is a resolved signal's predicted probability.
      </p>
    </div>
  )
})

const CalibrationChart = memo(function CalibrationChart({
  history,
}: {
  history: HistoricalSignal[]
}) {
  const points = binCalibration(history)
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-gray-900 mb-3">Calibration</h3>
      <div className="h-64 w-full">
        <ResponsiveContainer>
          <ScatterChart
            margin={{ top: 20, right: 20, bottom: 50, left: 50 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis
              type="number"
              name="Mean predicted probability (%)"
              domain={[0, 100]}
              tick={{ fontSize: 10 }}
            />
            <YAxis
              type="number"
              name="Observed up-rate (%)"
              domain={[0, 100]}
              tick={{ fontSize: 10 }}
            />
            <Tooltip
              content={({ active, payload }: any) => {
                if (active && payload && payload.length) {
                  const { x, y, count } = payload[0].payload
                  return (
                    <div className="bg-white border border-gray-200 p-2 rounded text-sm">
                      <div>Predicted: {x.toFixed(0)}%</div>
                      <div>Observed: {y.toFixed(0)}%</div>
                      <div>Signals: {count}</div>
                    </div>
                  )
                }
                return null
              }}
            />
            <Scatter
              name="Calibration bins"
              data={points}
              fill={CALIBRATION_DOT_COLOR}
            >
              {points.map((entry) => (
                <Cell key={`${entry.x}-${entry.y}`} fill={CALIBRATION_DOT_COLOR} />
              ))}
            </Scatter>
            {/* Ideal diagonal y = x */}
            <Scatter name="Ideal" data={[{ x: 0, y: 0 }, { x: 100, y: 100 }]} fill="transparent">
              {[{ x: 0, y: 0 }, { x: 100, y: 100 }].map((_, i) => (
                <Cell key={`diag-${i}`} fill="transparent" />
              ))}
            </Scatter>
            <Line
              type="linear"
              data={[{ x: 0, y: 0 }, { x: 100, y: 100 }]}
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
      <p className="mt-2 text-xs text-gray-500">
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-4">
        <ReliabilityCard reliability={reliability} />
      </div>
      <div className="lg:col-span-4">
        <ProbabilityChart history={history} />
      </div>
      <div className="lg:col-span-4">
        <CalibrationChart history={history} />
      </div>
    </div>
  )
}
