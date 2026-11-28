import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import InfoTip from "./InfoTip"

describe("InfoTip", () => {
  it("reveals the metric meaning and how to interpret it", () => {
    render(<InfoTip term="ECE" />)

    fireEvent.click(screen.getByLabelText("Explain ECE"))

    expect(screen.getByText(/Expected Calibration Error measures/)).toBeInTheDocument()
    expect(screen.getByText(/Lower is better/)).toBeInTheDocument()
  })
})
