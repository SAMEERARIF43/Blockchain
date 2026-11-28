"use client"

interface MetricExplanation {
  meaning: string
  interpretation: string
}

const EXPLANATIONS: Record<string, MetricExplanation> = {
  "ECE": {
    meaning: "Expected Calibration Error measures the gap between predicted confidence and the outcomes observed for predictions at similar confidence levels.",
    interpretation: "Lower is better; 0 means the confidence levels matched observed frequencies in the evaluated sample.",
  },
  "Brier Score": {
    meaning: "The Brier Score is the mean squared error between predicted probabilities and binary outcomes.",
    interpretation: "Lower is better; 0 is perfect. Compare it with a baseline on the same sample rather than in isolation.",
  },
  "ROC-AUC": {
    meaning: "ROC-AUC measures how often the model ranks an actual up day above an actual down day across possible cutoffs.",
    interpretation: "1.0 is perfect ranking, 0.5 is no better than random ranking, and below 0.5 is worse than random.",
  },
  "Walk-Forward OOS": {
    meaning: "Walk-forward out-of-sample testing trains only on earlier dates and evaluates on later dates, repeating as time advances.",
    interpretation: "A useful result stays reasonably consistent across later test windows; a strong training score alone is not evidence of this.",
  },
  "Platt Calibration": {
    meaning: "Platt calibration maps raw model scores to probabilities using a separate logistic fit on validation predictions.",
    interpretation: "Good calibration means predictions near 70% occur about 70% of the time over a sufficiently large, comparable sample.",
  },
  "RSI-14": {
    meaning: "The 14-period Relative Strength Index compares recent average gains with recent average losses.",
    interpretation: "Above 70 is often called overbought and below 30 oversold; neither level guarantees a reversal. Near 50 is broadly neutral.",
  },
  "MACD": {
    meaning: "Moving Average Convergence Divergence compares a 12-period and 26-period exponential moving average.",
    interpretation: "A positive MACD suggests shorter-term momentum is above longer-term momentum; a negative value suggests the reverse. It can lag.",
  },
  "Bollinger Position": {
    meaning: "This shows where the latest close sits between the 20-period mean plus or minus two standard deviations.",
    interpretation: "Around 50 is near the middle band; near or outside 0/100 is near or beyond an outer band, not a standalone trade signal.",
  },
  "ATR %": {
    meaning: "Average True Range percentage scales recent true-range volatility by the share price.",
    interpretation: "Higher values mean larger recent price swings. Lower is less volatile, not necessarily better-performing.",
  },
  "Market Breadth": {
    meaning: "Market breadth measures how many tracked shares are rising versus falling over a period.",
    interpretation: "Positive breadth means more shares participate in gains; weak or negative breadth means gains are narrower. Not supplied by this API.",
  },
  "Beta 20d": {
    meaning: "20-day beta estimates how closely a share's daily returns moved with the broader market.",
    interpretation: "Near 1 moved similarly to the market; above 1 moved more, and below 1 moved less in the sample. Not supplied by this API.",
  },
  "SMA 20": {
    meaning: "The 20-day simple moving average is the arithmetic mean of the last 20 closing prices.",
    interpretation: "A close above it is described here as above the short-term average; it is a trend reference, not a prediction by itself.",
  },
  "SMA 50": {
    meaning: "The 50-day simple moving average is the arithmetic mean of the last 50 closing prices.",
    interpretation: "A close above it is described here as above the longer-term average; it can lag and does not guarantee continuation.",
  },
  "5-day price move": {
    meaning: "The percentage change from the close five trading sessions earlier to the latest close.",
    interpretation: "Positive means the share rose over that window and negative means it fell; short windows can be noisy.",
  },
  "Volume activity": {
    meaning: "Latest reported share volume divided by the average volume of the preceding 20 available sessions.",
    interpretation: "Above 1× is greater activity than that recent average; volume alone does not indicate whether a move will continue.",
  },
  "Hit Rate": {
    meaning: "Hit rate is the share of resolved historical signals whose predicted direction matched the measured outcome.",
    interpretation: "Higher can be useful, but always read it with the sample size, forecast coverage, and baseline. It is not a guarantee.",
  },
}

export default function InfoTip({ term }: { term: keyof typeof EXPLANATIONS }) {
  const explanation = EXPLANATIONS[term]

  return (
    <details className="info-tip">
      <summary aria-label={`Explain ${term}`} title={`Explain ${term}`}>?</summary>
      <div className="info-popover" role="note">
        <strong>{term}</strong>
        <p>{explanation.meaning}</p>
        <p><b>How to read it:</b> {explanation.interpretation}</p>
      </div>
    </details>
  )
}
