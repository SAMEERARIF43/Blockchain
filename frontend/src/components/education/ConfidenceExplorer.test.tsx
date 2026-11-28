import { describe, expect, it } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import ConfidenceExplorer from "./ConfidenceExplorer"
import type { HistoricalSignal } from "@/types/api"

const history: HistoricalSignal[] = [
  { signal_date: "2026-01-01", direction: "UP", probability_up: 0.8, outcome: "correct", fold_id: "a", train_cutoff: "2025-12-01" },
  { signal_date: "2026-01-02", direction: "UP", probability_up: 0.6, outcome: "incorrect", fold_id: "b", train_cutoff: "2025-12-02" },
  { signal_date: "2026-01-03", direction: "DOWN", probability_up: 0.2, outcome: "correct", fold_id: "c", train_cutoff: "2025-12-03" },
  { signal_date: "2026-01-04", direction: "UP", probability_up: 0.52, outcome: "correct", fold_id: "d", train_cutoff: "2025-12-04" },
]

describe("ConfidenceExplorer", () => {
  it("updates historical signal count and resolved hit rate as the threshold changes", () => {
    render(<ConfidenceExplorer signal={null} history={history} />)

    const help = screen.getByText(/At this cutoff/).parentElement
    expect(help).toHaveTextContent("3 historical signals remain")
    expect(help).toHaveTextContent("Resolved hit rate: 67%")

    fireEvent.change(screen.getByLabelText("Explore signal filtering"), { target: { value: "70" } })

    expect(help).toHaveTextContent("2 historical signals remain")
    expect(help).toHaveTextContent("Resolved hit rate: 100%")
  })
})
