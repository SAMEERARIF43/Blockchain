"use client"

import { useMemo } from "react"
import type { Candle } from "@/types/api"
import InfoTip from "@/components/ui/InfoTip"

interface FeatureBreakdownProps {
  candles: Candle[]
}

type FeatureTerm = "RSI-14" | "MACD" | "Bollinger Position" | "ATR %" | "Market Breadth" | "Beta 20d" | "SMA 20" | "SMA 50" | "5-day price move" | "Volume activity"

interface Feature {
  label: string
  value: string
  status: string
  tone?: "positive" | "caution" | "neutral"
  term?: FeatureTerm
}

function ema(values: number[], period: number): number | null {
  if (values.length < period) return null
  const alpha = 2 / (period + 1)
  return values.slice(1).reduce((previous, value) => previous + alpha * (value - previous), values[0])
}

function buildFeatures(candles: Candle[]) {
  const last = candles[candles.length - 1]
  if (!last) return null
  const closes = candles.map((candle) => candle.close)
  const groups: { title: string; features: Feature[] }[] = []
  const recent = closes.slice(-15)
  let rsi: number | null = null
  if (recent.length >= 15) {
    const changes = recent.slice(1).map((value, index) => value - recent[index])
    const gains = changes.map((value) => Math.max(value, 0))
    const losses = changes.map((value) => Math.max(-value, 0))
    const averageGain = gains.reduce((sum, value) => sum + value, 0) / gains.length
    const averageLoss = losses.reduce((sum, value) => sum + value, 0) / losses.length
    rsi = averageLoss === 0 ? 100 : 100 - 100 / (1 + averageGain / averageLoss)
  }

  const momentum = closes.length > 5
    ? (last.close / closes[closes.length - 6] - 1) * 100
    : null
  const values = closes.slice(-20)
  const mean = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0
  const standardDeviation = values.length
    ? Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length)
    : 0
  const bollingerPosition = standardDeviation
    ? ((last.close - (mean - 2 * standardDeviation)) / (4 * standardDeviation)) * 100
    : null

  const trValues = candles.slice(-14).map((candle, index) => {
    const previousClose = candles[Math.max(0, candles.length - 14 + index - 1)]?.close ?? candle.close
    return Math.max(candle.high - candle.low, Math.abs(candle.high - previousClose), Math.abs(candle.low - previousClose))
  })
  const atrPercent = candles.length >= 14
    ? trValues.reduce((sum, value) => sum + value, 0) / trValues.length / last.close * 100
    : null

  const macd = closes.length >= 26
    ? (ema(closes, 12) ?? 0) - (ema(closes, 26) ?? 0)
    : null
  const previousVolumes = candles.slice(-21, -1).map((candle) => candle.volume)
  const averageVolume = previousVolumes.length
    ? previousVolumes.reduce((sum, volume) => sum + volume, 0) / previousVolumes.length
    : 0
  const volumeRatio = averageVolume ? last.volume / averageVolume : null

  groups.push({
    title: "Momentum",
    features: [
      {
        label: "5-day price move",
        value: momentum === null ? "Not enough history" : `${momentum > 0 ? "+" : ""}${momentum.toFixed(2)}%`,
        status: momentum === null ? "Awaiting history" : momentum > 0 ? "Positive momentum" : momentum < 0 ? "Negative momentum" : "Flat",
        tone: momentum === null ? "neutral" : momentum > 0 ? "positive" : "caution",
        term: "5-day price move",
      },
      {
        label: "RSI-14",
        value: rsi === null ? "Not enough history" : rsi.toFixed(1),
        status: rsi === null ? "Awaiting history" : rsi > 70 ? "High momentum" : rsi < 30 ? "Low momentum" : "Neutral RSI",
        tone: "neutral",
        term: "RSI-14",
      },
    ],
  })
  groups.push({
    title: "Trend / SMA",
    features: [
      {
        label: "20-day average",
        value: last.sma20 === null ? "Not available" : `PKR ${last.sma20.toFixed(2)}`,
        status: last.sma20 === null ? "Not supplied" : last.close >= last.sma20 ? "Above 20-day SMA" : "Below 20-day SMA",
        tone: last.sma20 === null ? "neutral" : last.close >= last.sma20 ? "positive" : "caution",
        term: "SMA 20",
      },
      {
        label: "50-day average",
        value: last.sma50 === null ? "Not available" : `PKR ${last.sma50.toFixed(2)}`,
        status: last.sma50 === null ? "Not supplied" : last.close >= last.sma50 ? "Above 50-day SMA" : "Below 50-day SMA",
        tone: last.sma50 === null ? "neutral" : last.close >= last.sma50 ? "positive" : "caution",
        term: "SMA 50",
      },
      {
        label: "MACD",
        value: macd === null ? "Not enough history" : `${macd >= 0 ? "+" : ""}${macd.toFixed(2)}`,
        status: macd === null ? "Awaiting history" : macd >= 0 ? "Short trend above long trend" : "Short trend below long trend",
        tone: macd === null ? "neutral" : macd >= 0 ? "positive" : "caution",
        term: "MACD",
      },
    ],
  })
  groups.push({
    title: "Volatility",
    features: [
      {
        label: "Bollinger Position",
        value: bollingerPosition === null ? "Not enough history" : `${bollingerPosition.toFixed(0)}%`,
        status: bollingerPosition === null ? "Awaiting history" : bollingerPosition > 100 ? "Above upper band" : bollingerPosition < 0 ? "Below lower band" : "Within bands",
        tone: "neutral",
        term: "Bollinger Position",
      },
      {
        label: "ATR %",
        value: atrPercent === null ? "Not enough history" : `${atrPercent.toFixed(2)}%`,
        status: atrPercent === null ? "Awaiting history" : "Recent daily range",
        tone: "neutral",
        term: "ATR %",
      },
    ],
  })
  groups.push({
    title: "Volume",
    features: [{
      label: "Latest vs. 20-day average",
      value: volumeRatio === null ? "Not enough history" : `${volumeRatio.toFixed(2)}×`,
      status: volumeRatio === null ? "Awaiting history" : volumeRatio > 1.2 ? "Above average activity" : volumeRatio < 0.8 ? "Below average activity" : "Near average activity",
      tone: volumeRatio === null ? "neutral" : volumeRatio > 1.2 ? "positive" : "neutral",
      term: "Volume activity",
    }],
  })
  groups.push({
    title: "Market Context",
    features: [
      { label: "Market Breadth", value: "Not provided by API", status: "Market-wide series unavailable", tone: "neutral", term: "Market Breadth" },
      { label: "Beta 20d", value: "Not provided by API", status: "Market-wide series unavailable", tone: "neutral", term: "Beta 20d" },
    ],
  })
  return groups
}

export default function FeatureBreakdown({ candles }: FeatureBreakdownProps) {
  const groups = useMemo(() => buildFeatures(candles), [candles])

  return (
    <section className="card" aria-labelledby="features-heading">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Indicators from available price history</span>
          <h2 id="features-heading">Feature breakdown</h2>
        </div>
        <span className="data-chip">Derived · not trade instructions</span>
      </div>
      {!groups ? (
        <p className="empty-note">Select a symbol with price history to inspect its indicators.</p>
      ) : (
        <div className="feature-groups">
          {groups.map((group) => (
            <div className="feature-group" key={group.title}>
              <h3>{group.title}</h3>
              <div className="feature-list">
                {group.features.map((feature) => (
                  <div className="feature-row" key={feature.label}>
                    <span className="feature-name">{feature.label}{feature.term && <InfoTip term={feature.term} />}</span>
                    <span className="feature-value">{feature.value}</span>
                    <span className={`status-tag ${feature.tone ?? "neutral"}`}>{feature.status}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
