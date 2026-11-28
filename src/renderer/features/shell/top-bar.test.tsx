import { screen, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { renderAppShell } from "./render-app-shell"

describe("TopBar", () => {
  it("opens Browse from the button beside the search field", async () => {
    const { router } = await renderAppShell()

    await userEvent.click(screen.getByRole("link", { name: "Browse" }))

    await waitFor(() => expect(router.state.location.pathname).toBe("/browse"))
  })
})
