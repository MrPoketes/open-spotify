import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { useState } from "react"
import { describe, expect, it } from "vitest"
import { SegmentedControl } from "./segmented-control"

const timeRanges = [
  { value: "short", label: "Last 4 weeks" },
  { value: "medium", label: "Last 6 months" },
  { value: "long", label: "Last year" },
] as const

function TimeRangeControl() {
  const [timeRange, setTimeRange] = useState<(typeof timeRanges)[number]["value"]>("short")
  return (
    <SegmentedControl
      label="Time range"
      options={timeRanges}
      value={timeRange}
      onChange={setTimeRange}
    />
  )
}

const pressedOptions = () =>
  screen
    .getAllByRole("button")
    .filter((option) => option.getAttribute("aria-pressed") === "true")
    .map((option) => option.textContent)

describe("SegmentedControl", () => {
  // The sliding pill only draws the choice; screen readers still learn it from
  // aria-pressed, and the pill must not become a stop for the arrow keys.
  it("marks only the chosen option pressed as the choice moves by pointer and keyboard", async () => {
    render(<TimeRangeControl />)
    const user = userEvent.setup()

    await user.click(screen.getByRole("button", { name: "Last year" }))
    expect(pressedOptions()).toEqual(["Last year"])

    await user.keyboard("{ArrowLeft}{ArrowLeft}")
    expect(screen.getByRole("button", { name: "Last 4 weeks" })).toHaveFocus()
    await user.keyboard("{Enter}")
    expect(pressedOptions()).toEqual(["Last 4 weeks"])
  })
})
