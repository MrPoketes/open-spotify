import { act, screen, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { resizeObservedElements } from "../../lib/fake-resize-observer"
import { loadSavedSetting } from "../../lib/saved-setting"
import { appShellRuntimeWith, renderAppShell, sidebarDivider } from "./render-app-shell"

const sidebar = () => screen.getByRole("navigation", { name: "Library" })

const dragSidebarDivider = async (distance: number) => {
  await userEvent.pointer([
    { keys: "[MouseLeft>]", target: sidebarDivider(), coords: { clientX: 500 } },
    { coords: { clientX: 500 + distance } },
    { keys: "[/MouseLeft]" },
  ])
}

// jsdom runs no CSS animations, so the test ends the sidebar's fades itself.
const finishSidebarFade = (animationName: "sidebar-labels-fade-out" | "sidebar-labels-fade-in") => {
  act(() => {
    sidebar().dispatchEvent(new AnimationEvent("animationend", { animationName, bubbles: true }))
  })
}

// jsdom does no layout, so a test says how wide the rail measures: 72 px is
// its width at the default theme spacing. Every element measures the same,
// and the shell has nothing else that measures itself.
const measureRailAt = (railWidth: number) => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(railWidth)
}

describe("the sidebar's icon rail", () => {
  beforeEach(() => measureRailAt(72))

  it("collapses the sidebar to the rail and back with its button, which keeps focus", async () => {
    await renderAppShell({ savedSidebarWidth: 300 })

    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }))
    finishSidebarFade("sidebar-labels-fade-out")
    expect(sidebar()).toHaveStyle({ width: "72px" })
    const expandButton = screen.getByRole("button", { name: "Expand sidebar" })
    expect(expandButton).toHaveFocus()

    await userEvent.click(expandButton)
    expect(sidebar()).toHaveStyle({ width: "300px" })
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toHaveFocus()
  })

  // Narrowing at once would cut the labels off mid-word instead of fading
  // them out first.
  it("keeps its width and full contents until its labels have faded out, then narrows to the rail", async () => {
    await renderAppShell({ savedSidebarWidth: 300 })

    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }))
    expect(sidebar()).toHaveStyle({ width: "300px" })
    expect(screen.getByRole("button", { name: "Folder options" })).toBeInTheDocument()

    finishSidebarFade("sidebar-labels-fade-out")
    expect(sidebar()).toHaveStyle({ width: "72px" })
    expect(screen.queryByRole("button", { name: "Folder options" })).not.toBeInTheDocument()
  })

  it("stays expanded when expanded again before its labels have faded out", async () => {
    await renderAppShell({ savedSidebarWidth: 300 })

    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }))
    await userEvent.click(screen.getByRole("button", { name: "Expand sidebar" }))
    finishSidebarFade("sidebar-labels-fade-out")

    expect(sidebar()).toHaveStyle({ width: "300px" })
    expect(screen.getByRole("button", { name: "Folder options" })).toBeInTheDocument()
  })

  // The labels of an expand still widening have not faded in, so fading
  // them out first would flash them back on while the width changes.
  it("goes straight back to the rail when collapsed again while still widening", async () => {
    await renderAppShell({ savedSidebarWidth: 300, savedSidebarCollapsed: true })

    await userEvent.click(screen.getByRole("button", { name: "Expand sidebar" }))
    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }))

    expect(sidebar()).toHaveStyle({ width: "72px" })
    expect(screen.queryByRole("button", { name: "Folder options" })).not.toBeInTheDocument()
  })

  it("fades its labels out again before narrowing once an expand has finished", async () => {
    await renderAppShell({ savedSidebarWidth: 300, savedSidebarCollapsed: true })

    await userEvent.click(screen.getByRole("button", { name: "Expand sidebar" }))
    finishSidebarFade("sidebar-labels-fade-in")
    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }))

    expect(sidebar()).toHaveStyle({ width: "300px" })
    expect(screen.getByRole("button", { name: "Folder options" })).toBeInTheDocument()
  })

  it("collapses and expands the sidebar with Ctrl+B", async () => {
    await renderAppShell({ savedSidebarWidth: 300 })

    await userEvent.keyboard("{Control>}b{/Control}")
    finishSidebarFade("sidebar-labels-fade-out")
    expect(sidebar()).toHaveStyle({ width: "72px" })

    await userEvent.keyboard("{Control>}b{/Control}")
    expect(sidebar()).toHaveStyle({ width: "300px" })
  })

  // The rail does not show Folder options, so focus on it would drop to the page.
  it("moves focus to the toggle when Ctrl+B hides the focused control", async () => {
    await renderAppShell()

    screen.getByRole("button", { name: "Folder options" }).focus()
    await userEvent.keyboard("{Control>}b{/Control}")

    expect(screen.getByRole("button", { name: "Expand sidebar" })).toHaveFocus()
  })

  it("leaves focus outside the sidebar where it is when Ctrl+B collapses it", async () => {
    await renderAppShell()

    const queueButton = screen.getByRole("button", { name: "Queue" })
    queueButton.focus()
    await userEvent.keyboard("{Control>}b{/Control}")
    finishSidebarFade("sidebar-labels-fade-out")

    expect(sidebar()).toHaveStyle({ width: "72px" })
    expect(queueButton).toHaveFocus()
  })

  it("snaps to the rail when the divider is dragged well past the narrowest width, and opens when dragged back out", async () => {
    await renderAppShell({ savedSidebarWidth: 300 })

    await dragSidebarDivider(-250)
    expect(sidebar()).toHaveStyle({ width: "72px" })
    expect(sidebarDivider()).toHaveAttribute("aria-valuetext", "Collapsed")
    // The divider follows the pointer, so the rail shows without a fade.
    expect(screen.queryByRole("button", { name: "Folder options" })).not.toBeInTheDocument()

    await dragSidebarDivider(200)
    expect(sidebar()).toHaveStyle({ width: "272px" })
  })

  // On its way to the rail the drag passes the narrowest width, which must not
  // replace the width the user had.
  it("opens at the width it had after being dragged to the rail", async () => {
    await renderAppShell({ savedSidebarWidth: 300 })

    await dragSidebarDivider(-250)
    await userEvent.click(screen.getByRole("button", { name: "Expand sidebar" }))

    expect(sidebar()).toHaveStyle({ width: "300px" })
  })

  it("opens a collapsed sidebar only with the divider's widening keys", async () => {
    await renderAppShell({ savedSidebarWidth: 300, savedSidebarCollapsed: true })

    sidebarDivider().focus()
    await userEvent.keyboard("{ArrowLeft}{Home}")
    expect(sidebar()).toHaveStyle({ width: "72px" })

    await userEvent.keyboard("{ArrowRight}")
    expect(sidebar()).toHaveStyle({ width: "300px" })
  })

  it("keeps the sidebar collapsed after a restart", async () => {
    const runtime = appShellRuntimeWith({})
    const loadSavedCollapsed = loadSavedSetting("sidebarCollapsed", false)
    const firstLaunch = await renderAppShell({ runtime })
    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }))
    await waitFor(async () => {
      expect(await runtime.runPromise(loadSavedCollapsed)).toBe(true)
    })
    firstLaunch.unmount()

    await renderAppShell({
      runtime,
      savedSidebarCollapsed: await runtime.runPromise(loadSavedCollapsed),
    })

    expect(sidebar()).toHaveStyle({ width: "72px" })
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument()
  })

  // The rail's padding follows the theme's spacing step, so a roomier theme
  // needs a wider rail, or the artwork would overflow it.
  it("widens the rail to the width it measures at the theme's spacing", async () => {
    measureRailAt(104)
    await renderAppShell({ savedSidebarWidth: 300, savedSidebarCollapsed: true })

    expect(sidebar()).toHaveStyle({ width: "104px" })
    expect(sidebarDivider()).toHaveAttribute("aria-valuemin", "104")

    measureRailAt(120)
    resizeObservedElements()
    expect(sidebar()).toHaveStyle({ width: "120px" })
    expect(sidebarDivider()).toHaveAttribute("aria-valuemin", "120")
  })

  it("opens a wider rail at the width the divider is dragged to", async () => {
    measureRailAt(104)
    await renderAppShell({ savedSidebarWidth: 300, savedSidebarCollapsed: true })

    await dragSidebarDivider(200)

    expect(sidebar()).toHaveStyle({ width: "304px" })
  })
})
