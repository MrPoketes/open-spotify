import type { RouterHistory } from "@tanstack/react-router"
import { screen, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { Effect } from "effect"
import { describe, expect, it, onTestFinished } from "vitest"
import { loadSavedSetting } from "../../lib/saved-setting"
import { ContextPlayButton } from "../playback/context-play-button"
import { NoActiveDevice } from "../spotify/spotify-api"
import { appShellRuntimeWith, openQueue, renderAppShell } from "./render-app-shell"

const sidebarDivider = () => screen.getByRole("separator", { name: "Resize sidebar" })
const queueDivider = () => screen.getByRole("separator", { name: "Resize queue" })

const visitThreePages = async () => {
  const view = await renderAppShell()
  await userEvent.click(screen.getByRole("link", { name: "Settings" }))
  await screen.findByRole("heading", { name: "Settings" })
  return view
}

// Stands in for Chromium, which goes back or forward by itself when a side
// button's mouseup is not cancelled, unlike jsdom.
const navigateOnSideButtonsLikeChromium = (history: RouterHistory) => {
  const followSideButton = (event: MouseEvent) => {
    if (event.defaultPrevented) {
      return
    }
    if (event.button === 3) {
      history.back()
    }
    if (event.button === 4) {
      history.forward()
    }
  }
  window.addEventListener("mouseup", followSideButton)
  onTestFinished(() => window.removeEventListener("mouseup", followSideButton))
}

// user-event's default pointer map has no side buttons.
const pressMouseSideButton = async (button: "back" | "forward") => {
  const user = userEvent.setup({
    pointerMap: [{ name: "MouseSide", pointerType: "mouse", button }],
  })
  await user.pointer({ keys: "[MouseSide]", target: document.body })
}

// The sidebar sits left of its divider and the queue pane right of its own,
// so `growDirection` is the way the pointer moves to widen the pane.
const resizablePanes = [
  {
    name: "sidebar",
    dividerLabel: "Resize sidebar",
    settingKey: "sidebarWidth",
    minimumWidth: 200,
    maximumWidth: 420,
    defaultWidth: 280,
    growDirection: 1,
    growKey: "{ArrowRight}",
    shrinkKey: "{ArrowLeft}",
    renderWithWidth: (width: number, runtime = appShellRuntimeWith({})) =>
      renderAppShell({ savedSidebarWidth: width, runtime }),
    pane: () => screen.getByRole("navigation", { name: "Library" }),
  },
  {
    name: "queue pane",
    dividerLabel: "Resize queue",
    settingKey: "rightPaneWidth",
    minimumWidth: 280,
    maximumWidth: 400,
    defaultWidth: 320,
    growDirection: -1,
    growKey: "{ArrowLeft}",
    shrinkKey: "{ArrowRight}",
    renderWithWidth: async (width: number, runtime = appShellRuntimeWith({})) => {
      const view = await renderAppShell({ savedRightPaneWidth: width, runtime })
      await openQueue()
      return view
    },
    pane: () => screen.getByRole("complementary", { name: "Queue" }),
  },
] as const

describe.each(resizablePanes)("the $name divider", (resizablePane) => {
  const divider = () => screen.getByRole("separator", { name: resizablePane.dividerLabel })
  const dragDivider = async (distance: number) => {
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: divider(), coords: { clientX: 500 } },
      { coords: { clientX: 500 + distance * resizablePane.growDirection } },
      { keys: "[/MouseLeft]" },
    ])
  }
  const loadSavedWidth = loadSavedSetting(resizablePane.settingKey, resizablePane.defaultWidth)

  it("resizes the pane to follow the dragged divider", async () => {
    await resizablePane.renderWithWidth(300)

    await dragDivider(50)

    expect(divider()).toHaveAttribute("aria-valuenow", "350")
    expect(resizablePane.pane()).toHaveStyle({ width: "350px" })
  })

  // Dragging the sidebar much further collapses it to its rail (tested below),
  // so the pointer goes only a little past the narrowest width.
  it("keeps the pane between its narrowest and widest width while dragging", async () => {
    await resizablePane.renderWithWidth(300)

    await dragDivider(2000)
    expect(divider()).toHaveAttribute("aria-valuenow", String(resizablePane.maximumWidth))

    await dragDivider(resizablePane.minimumWidth - resizablePane.maximumWidth - 30)
    expect(divider()).toHaveAttribute("aria-valuenow", String(resizablePane.minimumWidth))
  })

  it("resizes the pane with the arrow keys, Home, and End", async () => {
    await resizablePane.renderWithWidth(300)

    divider().focus()
    await userEvent.keyboard(resizablePane.growKey)
    expect(divider()).toHaveAttribute("aria-valuenow", "316")

    await userEvent.keyboard(resizablePane.shrinkKey)
    await userEvent.keyboard(resizablePane.shrinkKey)
    expect(divider()).toHaveAttribute("aria-valuenow", "284")

    await userEvent.keyboard("{End}")
    expect(divider()).toHaveAttribute("aria-valuenow", String(resizablePane.maximumWidth))

    await userEvent.keyboard("{Home}")
    expect(divider()).toHaveAttribute("aria-valuenow", String(resizablePane.minimumWidth))
  })

  it("restores the default width when the divider is double-clicked", async () => {
    await resizablePane.renderWithWidth(300)

    await userEvent.dblClick(divider())

    expect(divider()).toHaveAttribute("aria-valuenow", String(resizablePane.defaultWidth))
  })

  it("restores the width the user chose after a restart", async () => {
    const runtime = appShellRuntimeWith({})
    const firstLaunch = await resizablePane.renderWithWidth(300, runtime)
    await dragDivider(50)
    await waitFor(async () => {
      expect(await runtime.runPromise(loadSavedWidth)).toBe(350)
    })
    firstLaunch.unmount()

    await resizablePane.renderWithWidth(await runtime.runPromise(loadSavedWidth), runtime)

    expect(divider()).toHaveAttribute("aria-valuenow", "350")
  })
})

const sidebar = () => screen.getByRole("navigation", { name: "Library" })

const dragSidebarDivider = async (distance: number) => {
  await userEvent.pointer([
    { keys: "[MouseLeft>]", target: sidebarDivider(), coords: { clientX: 500 } },
    { coords: { clientX: 500 + distance } },
    { keys: "[/MouseLeft]" },
  ])
}

describe("the sidebar's icon rail", () => {
  it("collapses the sidebar to the rail and back with its button, which keeps focus", async () => {
    await renderAppShell({ savedSidebarWidth: 300 })

    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }))
    expect(sidebar()).toHaveStyle({ width: "72px" })
    const expandButton = screen.getByRole("button", { name: "Expand sidebar" })
    expect(expandButton).toHaveFocus()

    await userEvent.click(expandButton)
    expect(sidebar()).toHaveStyle({ width: "300px" })
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toHaveFocus()
  })

  it("collapses and expands the sidebar with Ctrl+B", async () => {
    await renderAppShell({ savedSidebarWidth: 300 })

    await userEvent.keyboard("{Control>}b{/Control}")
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

    expect(sidebar()).toHaveStyle({ width: "72px" })
    expect(queueButton).toHaveFocus()
  })

  it("snaps to the rail when the divider is dragged well past the narrowest width, and opens when dragged back out", async () => {
    await renderAppShell({ savedSidebarWidth: 300 })

    await dragSidebarDivider(-250)
    expect(sidebar()).toHaveStyle({ width: "72px" })
    expect(sidebarDivider()).toHaveAttribute("aria-valuetext", "Collapsed")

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
})

describe("AppShell", () => {
  // Alt+Left is the back shortcut on Windows and Linux, so with the divider
  // focused it must navigate without also shrinking the sidebar.
  it("leaves the sidebar width alone when a history shortcut is pressed on the divider", async () => {
    await renderAppShell({ savedSidebarWidth: 280 })

    sidebarDivider().focus()
    await userEvent.keyboard("{Alt>}{ArrowLeft}{/Alt}")

    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument()
    expect(sidebarDivider()).toHaveAttribute("aria-valuenow", "280")
  })

  it("opens settings from the top bar", async () => {
    await renderAppShell()

    await userEvent.click(screen.getByRole("link", { name: "Settings" }))

    expect(await screen.findByRole("heading", { name: "Settings" })).toBeInTheDocument()
  })

  // Home has no entry in the sidebar, so the top bar is the way back to it.
  it("opens Home from the top bar", async () => {
    await renderAppShell()

    await userEvent.click(screen.getByRole("link", { name: "Home" }))

    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument()
  })

  it("goes forward again after going back", async () => {
    await renderAppShell()

    await userEvent.click(screen.getByRole("button", { name: "Go back" }))
    await screen.findByRole("heading", { name: "Home" })
    await userEvent.click(screen.getByRole("button", { name: "Go forward" }))

    expect(await screen.findByRole("heading", { name: "Album" })).toBeInTheDocument()
  })

  it.each([
    { platform: "win32", shortcut: "{Alt>}{ArrowLeft}{/Alt}" },
    { platform: "darwin", shortcut: "{Meta>}[[{/Meta}" },
  ])("goes back with the $platform shortcut", async ({ platform, shortcut }) => {
    await renderAppShell({ platform })

    await userEvent.keyboard(shortcut)

    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument()
  })

  it("opens the queue from the now-playing bar and moves focus into it", async () => {
    await renderAppShell()

    await openQueue()

    const queuePane = screen.getByRole("complementary", { name: "Queue" })
    expect(queuePane).toHaveFocus()
    expect(screen.getByRole("button", { name: "Queue" })).toHaveAttribute("aria-pressed", "true")
  })

  it("keeps the queue's width when the queue is closed and opened again", async () => {
    await renderAppShell({ savedRightPaneWidth: 300 })
    await openQueue()

    queueDivider().focus()
    await userEvent.keyboard("{End}")
    await userEvent.click(screen.getByRole("button", { name: "Close queue" }))
    await openQueue()

    expect(queueDivider()).toHaveAttribute("aria-valuenow", "400")
  })

  // Closing the pane removes the element that had focus, which would drop
  // keyboard users back at the start of the page.
  it("toggles the queue with Alt+Shift+Q and returns focus to the queue button", async () => {
    await renderAppShell()

    await userEvent.keyboard("{Alt>}{Shift>}Q{/Shift}{/Alt}")
    const queuePane = screen.getByRole("complementary", { name: "Queue" })
    expect(queuePane).toHaveFocus()
    await userEvent.keyboard("{Alt>}{Shift>}Q{/Shift}{/Alt}")

    expect(screen.queryByRole("complementary", { name: "Queue" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Queue" })).toHaveFocus()
  })

  // Playback is remote control (decision 0002), so playing from a page with
  // no device to play on must lead to choosing one, not fail silently.
  it("opens the device picker and says why when playing from a page finds no device", async () => {
    await renderAppShell({
      runtime: appShellRuntimeWith({
        spotify: () => ({
          getPlaybackState: Effect.succeedNone,
          startPlayback: () => Effect.fail(new NoActiveDevice()),
        }),
      }),
      albumPageContent: (
        <ContextPlayButton contextUri="spotify:album:fake-album-0" contextName="Glass Harbour" />
      ),
    })

    await userEvent.click(screen.getByRole("button", { name: "Play Glass Harbour" }))

    expect(await screen.findByRole("dialog", { name: "Connect to a device" })).toBeInTheDocument()
    expect(
      screen.getByText("No device is playing. Choose a device, then try again."),
    ).toBeInTheDocument()
  })

  it("goes back exactly one page when the mouse's back button is released", async () => {
    const { router } = await visitThreePages()
    navigateOnSideButtonsLikeChromium(router.history)

    await pressMouseSideButton("back")

    expect(await screen.findByRole("heading", { name: "Album" })).toBeInTheDocument()
    expect(router.history.location.pathname).toBe("/album")
  })

  it("goes forward exactly one page when the mouse's forward button is released", async () => {
    const { router } = await visitThreePages()
    await userEvent.click(screen.getByRole("button", { name: "Go back" }))
    await screen.findByRole("heading", { name: "Album" })
    await userEvent.click(screen.getByRole("button", { name: "Go back" }))
    await screen.findByRole("heading", { name: "Home" })
    navigateOnSideButtonsLikeChromium(router.history)

    await pressMouseSideButton("forward")

    expect(await screen.findByRole("heading", { name: "Album" })).toBeInTheDocument()
    expect(router.history.location.pathname).toBe("/album")
  })
})
