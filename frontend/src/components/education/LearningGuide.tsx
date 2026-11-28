"use client"

import InfoTip from "@/components/ui/InfoTip"

const stages = [
  {
    number: "01",
    title: "Build a 35-feature view",
    body: "Price, momentum, volatility, volume and market-context inputs summarize what was observable at each forecast date.",
  },
  {
    number: "02",
    title: "Test models forward in time",
    body: "For each symbol, walk-forward validation compares HistGradientBoosting, Random Forest and L2 Logistic Regression using only past data.",
  },
  {
    number: "03",
    title: "Calibrate, then filter",
    body: "Platt calibration turns model scores into probabilities. A confidence rule leaves near-coin-flip days neutral instead of forcing a direction.",
  },
]

export default function LearningGuide() {
  return (
    <details className="guide-card" open>
      <summary className="guide-summary">
        <span>
          <span className="eyebrow">A transparent research pipeline</span>
          <span className="guide-title">How PSX Signal Lab works</span>
        </span>
        <span className="guide-action">Show / hide guide</span>
      </summary>
      <div className="guide-content">
        <div className="pipeline">
          {stages.map((stage, index) => (
            <div className="pipeline-stage" key={stage.number}>
              <span className="pipeline-number">{stage.number}</span>
              <h3>{stage.title}</h3>
              <p>{stage.body}</p>
              {index < stages.length - 1 && <span className="pipeline-arrow" aria-hidden="true">→</span>}
            </div>
          ))}
        </div>
        <div className="method-notes">
          <span><InfoTip term="Walk-Forward OOS" /> Test on later dates the model did not train on.</span>
          <span><InfoTip term="Platt Calibration" /> Check whether the probabilities mean what they say.</span>
          <span><InfoTip term="ROC-AUC" /> Compare how well the models rank up and down outcomes.</span>
        </div>
      </div>
    </details>
  )
}
