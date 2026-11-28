import { screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { finishQueueSlide, openQueue, queuePane, renderAppShell } from "../shell/render-app-shell"

const closeQueue = () => userEvent.click(screen.getByRole("button", { name: "Close queue" }))

describe("the queue pane's slide", () => {
  // Removing the pane at once would cut the slide out short, and leaving it
  // reachable would let Tab move focus into a pane that is going away.
  it("keeps the closing pane on screen, unreachable, until it has slid out", async () => {
    await renderAppShell()
    await openQueue()
    finishQueueSlide()

    await closeQueue()
    expect(queuePane()).toHaveAttribute("inert")
    expect(screen.getByRole("separator", { name: "Resize queue" })).toHaveAttribute("inert")

    finishQueueSlide()
    expect(screen.queryByRole("complementary", { name: "Queue" })).not.toBeInTheDocument()
  })

  it("slides back in and takes focus when opened again while sliding out", async () => {
    await renderAppShell()
    await openQueue()
    finishQueueSlide()
    await closeQueue()

    await openQueue()
    finishQueueSlide()

    expect(queuePane()).not.toHaveAttribute("inert")
    expect(queuePane()).toHaveFocus()
  })

  it("slides back out when closed again while sliding in", async () => {
    await renderAppShell()
    await openQueue()

    await closeQueue()
    finishQueueSlide()

    expect(screen.queryByRole("complementary", { name: "Queue" })).not.toBeInTheDocument()
  })
})
