/* SignalDialog tests:
   - exact disclaimer inside the modal
   - ranked summary strongest first
   - "not investment advice" line
   - "View all" toggle
   - as_of date on every signal row
   - low-history case
   - keyboard dismissal (Escape)
*/

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import SignalDialog from "./SignalDialog"

const baseSignal = (overrides: Partial<{
  symbol: string
  signal_date: string
  direction: string
  display_direction: string
  probability_up: number
  probability_down: number
  status: string
  model_version: string
  data_as_of: string
}> = {}) => ({
  symbol: "OGDC",
  signal_date: "2026-01-28",
  direction: "UP",
  display_direction: "likely UP",
  probability_up: 0.63,
  probability_down: 0.37,
  status: "new",
  model_version: "psx-logreg-1d-20260128",
  data_as_of: "2026-01-28",
  ...overrides,
})

const baseReliability = (overrides: Partial<{
  symbol: string
  horizon: string
  sample_size: number
  hit_rate: number | null
  brier_score: number | null
  ece: number | null
  baseline_accuracy: number
}> = {}) => ({
  symbol: "OGDC",
  horizon: "1d",
  sample_size: 42,
  hit_rate: 0.58,
  brier_score: 0.214,
  ece: 0.086,
  baseline_accuracy: 0.51,
  ...overrides,
})

const DISCLAIMER = "AI estimate for education, not financial advice."

describe("SignalDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("renders the exact disclaimer inside the modal", () => {
    render(
      <SignalDialog
        open={true}
        signals={[baseSignal()]}
        reliabilityBySymbol={{ OGDC: baseReliability() }}
        activeSymbol="OGDC"
        onClose={vi.fn()}
      />,
    )
    expect(screen.getAllByText(DISCLAIMER).length).toBeGreaterThanOrEqual(1)
  })

  it("shows single-stock signal with as_of date", () => {
    render(
      <SignalDialog
        open={true}
        signals={[baseSignal({ symbol: "OGDC" })]}
        reliabilityBySymbol={{ OGDC: baseReliability() }}
        activeSymbol="OGDC"
        onClose={vi.fn()}
      />,
    )
    expect(screen.getAllByText("OGDC").length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText("likely UP").length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText(/63%/).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText("2026-01-28").length).toBeGreaterThanOrEqual(1)
  })

  it("ranks signals strongest first", () => {
    render(
      <SignalDialog
        open={true}
        signals={[
          baseSignal({ symbol: "AAA", probability_up: 0.51 }), // weak
          baseSignal({ symbol: "BBB", probability_up: 0.9 }), // strong
          baseSignal({ symbol: "CCC", probability_up: 0.1 }), // strong (down)
        ]}
        reliabilityBySymbol={{}}
        activeSymbol={null}
        onClose={vi.fn()}
      />,
    )
    const headings = screen.getAllByText(/^(AAA|BBB|CCC)$/)
    expect(headings[0]).toHaveTextContent("BBB") // strongest first (|0.9-0.5|=0.4)
    expect(headings[2]).toHaveTextContent("AAA") // weakest last
  })

  it("shows 'not investment advice' line in ranked summary", () => {
    render(
      <SignalDialog
        open={true}
        signals={[baseSignal(), baseSignal({ symbol: "HBL" })]}
        reliabilityBySymbol={{}}
        activeSymbol={null}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText(/it is not investment advice/i)).toBeInTheDocument()
  })

  it("shows as_of date on every signal row", () => {
    render(
      <SignalDialog
        open={true}
        signals={[
          baseSignal({ symbol: "OGDC", data_as_of: "2026-01-28" }),
          baseSignal({ symbol: "HBL", data_as_of: "2026-01-28" }),
        ]}
        reliabilityBySymbol={{}}
        activeSymbol={null}
        onClose={vi.fn()}
      />,
    )
    const asOfDates = screen.getAllByText(/data as of 2026-01-28/)
    expect(asOfDates.length).toBeGreaterThanOrEqual(2)
  })

  it("shows low-history 'not enough history' case", () => {
    render(
      <SignalDialog
        open={true}
        signals={[baseSignal({ symbol: "BOP" })]}
        reliabilityBySymbol={{
          BOP: baseReliability({ symbol: "BOP", sample_size: 8, hit_rate: null }),
        }}
        activeSymbol="BOP"
        onClose={vi.fn()}
      />,
    )
    expect(
      screen.getAllByText(/not enough resolved signals yet \(8\)/i).length,
    ).toBeGreaterThanOrEqual(1)
  })

  it("shows 'View all' toggle when more than 3 signals", () => {
    render(
      <SignalDialog
        open={true}
        signals={[
          baseSignal({ symbol: "S1" }),
          baseSignal({ symbol: "S2" }),
          baseSignal({ symbol: "S3" }),
          baseSignal({ symbol: "S4" }),
        ]}
        reliabilityBySymbol={{}}
        activeSymbol={null}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText("View all 4 signals")).toBeInTheDocument()
    // Only top 3 shown by default
    expect(screen.queryByText(/^S4$/)).not.toBeInTheDocument()
  })

  it("expands to show all signals when 'View all' clicked", () => {
    render(
      <SignalDialog
        open={true}
        signals={[
          baseSignal({ symbol: "S1" }),
          baseSignal({ symbol: "S2" }),
          baseSignal({ symbol: "S3" }),
          baseSignal({ symbol: "S4" }),
        ]}
        reliabilityBySymbol={{}}
        activeSymbol={null}
        onClose={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByText("View all 4 signals"))
    expect(screen.getByText(/^S4$/)).toBeInTheDocument()
    expect(screen.queryByText("View all 4 signals")).toBeNull()
    expect(screen.getByText("Show fewer")).toBeInTheDocument()
  })

  it("dismisses on Escape key", () => {
    const onClose = vi.fn()
    render(
      <SignalDialog
        open={true}
        signals={[baseSignal()]}
        reliabilityBySymbol={{}}
        activeSymbol={null}
        onClose={onClose}
      />,
    )
    fireEvent.keyDown(document, { key: "Escape" })
    expect(onClose).toHaveBeenCalled()
  })

  it("shows dismiss button", () => {
    const onClose = vi.fn()
    render(
      <SignalDialog
        open={true}
        signals={[baseSignal()]}
        reliabilityBySymbol={{}}
        activeSymbol={null}
        onClose={onClose}
      />,
    )
    expect(screen.getByRole("button", { name: /^Dismiss$/ })).toBeInTheDocument()
  })

  it("renders nothing when closed", () => {
    const { container } = render(
      <SignalDialog
        open={false}
        signals={[baseSignal()]}
        reliabilityBySymbol={{}}
        activeSymbol={null}
        onClose={vi.fn()}
      />,
    )
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })
})
