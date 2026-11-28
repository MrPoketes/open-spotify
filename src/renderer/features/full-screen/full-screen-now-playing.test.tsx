import { act, screen, waitFor, within } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { Schema } from "effect"
import { describe, expect, it, onTestFinished } from "vitest"
import { builtInThemes } from "../../../shared/built-in-themes"
import { hexColorOf } from "../../../shared/hex-color-channels"
import { holdViewTransitions } from "../../lib/fake-view-transitions"
import { appShellRuntimeWith, renderAppShell } from "../shell/render-app-shell"
import { playbackStateChangedBy } from "../spotify/spotify-api-fake"
import { coverUrl, fakeEpisode, fakePlayingTrack, fakeTrack } from "../spotify/spotify-fixtures"
import { PlayableItem } from "../spotify/spotify-playable-item"
import { applyTheme } from "../themes/apply-theme"
import { artworkColorsFrom } from "./artwork-color-fake"

const fullScreenView = () => screen.queryByRole("region", { name: "Now playing, full screen" })

const enterFullScreen = async () => {
  // The bar renders while playback loads too, so wait for what plays.
  await screen.findByText(fakePlayingTrack.name)
  await userEvent.click(screen.getByRole("button", { name: "Full screen" }))
  return screen.findByRole("region", { name: "Now playing, full screen" })
}

// The theme decides how far the artwork's color darkens, so these tests
// apply one, and take it off again for the next test.
const applyDarkTheme = () => {
  applyTheme(builtInThemes.dark)
  onTestFinished(() => document.documentElement.removeAttribute("style"))
}

// A cover's color, which no theme controls. The dark theme's text reads on it
// as it is.
const navy = hexColorOf([31, 58, 95])

describe("FullScreenNowPlaying", () => {
  it("fills the screen with what plays from the now-playing bar's Full screen button", async () => {
    await renderAppShell()

    const view = await enterFullScreen()

    expect(document.fullscreenElement).toBe(document.documentElement)
    expect(within(view).getByRole("heading", { name: fakePlayingTrack.name })).toBeInTheDocument()
    expect(within(view).getByText("Northbound Static")).toBeInTheDocument()
  })

  it("returns to the page it covered from the exit button, with focus on Full screen", async () => {
    await renderAppShell()
    const view = await enterFullScreen()

    await userEvent.click(within(view).getByRole("button", { name: "Exit full screen" }))

    expect(fullScreenView()).not.toBeInTheDocument()
    expect(document.fullscreenElement).toBeNull()
    expect(screen.getByRole("heading", { name: "Album" })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole("button", { name: "Full screen" })).toHaveFocus())
  })

  // Chromium skips a view transition when the window changes size during it,
  // so a window that left full screen at once would cut the view's shrink
  // back into the bar.
  it("keeps the window full screen until the view has finished leaving", async () => {
    await renderAppShell()
    const view = await enterFullScreen()
    const endTransitions = holdViewTransitions()

    await userEvent.click(within(view).getByRole("button", { name: "Exit full screen" }))
    await waitFor(() => expect(fullScreenView()).not.toBeInTheDocument())
    expect(document.fullscreenElement).toBe(document.documentElement)

    endTransitions()
    await waitFor(() => expect(document.fullscreenElement).toBeNull())
  })

  // Reopening skips the leaving animation, and the full screen it was about
  // to leave now belongs to the reopened view.
  it("stays in full screen when the view is reopened while it is leaving", async () => {
    await renderAppShell()
    const view = await enterFullScreen()
    const endTransitions = holdViewTransitions()
    await userEvent.click(within(view).getByRole("button", { name: "Exit full screen" }))
    await waitFor(() => expect(fullScreenView()).not.toBeInTheDocument())

    await userEvent.keyboard("f")
    await screen.findByRole("region", { name: "Now playing, full screen" })
    endTransitions()
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))

    expect(document.fullscreenElement).toBe(document.documentElement)
    expect(fullScreenView()).toBeInTheDocument()
  })

  it("leaves full screen on Escape", async () => {
    await renderAppShell()
    await enterFullScreen()

    await userEvent.keyboard("{Escape}")

    expect(fullScreenView()).not.toBeInTheDocument()
    expect(document.fullscreenElement).toBeNull()
  })

  // A focused control shows its tooltip, and Escape closes the tooltip and
  // the view around it with one press.
  it("leaves full screen on Escape from a control showing its tooltip", async () => {
    await renderAppShell()
    await enterFullScreen()
    await userEvent.tab()
    await screen.findByRole("tooltip")

    await userEvent.keyboard("{Escape}")

    expect(fullScreenView()).not.toBeInTheDocument()
  })

  // Escape closes the innermost thing first, as it does everywhere else.
  it("closes the open device picker on Escape and stays in full screen", async () => {
    await renderAppShell()
    const view = await enterFullScreen()
    await userEvent.click(within(view).getByRole("button", { name: /^Choose a device/ }))
    await screen.findByRole("dialog", { name: "Connect to a device" })

    await userEvent.keyboard("{Escape}")

    expect(screen.queryByRole("dialog", { name: "Connect to a device" })).not.toBeInTheDocument()
    expect(fullScreenView()).toBeInTheDocument()
  })

  // The window can leave full screen without the page, such as from the
  // operating system's own controls.
  it("leaves the view when the window leaves full screen", async () => {
    await renderAppShell()
    await enterFullScreen()

    await act(() => document.exitFullscreen())

    expect(fullScreenView()).not.toBeInTheDocument()
  })

  it("enters and leaves full screen with the F key", async () => {
    await renderAppShell()
    await screen.findByText(fakePlayingTrack.name)

    await userEvent.keyboard("f")
    expect(await screen.findByRole("region", { name: "Now playing, full screen" })).toBeVisible()
    await userEvent.keyboard("f")

    expect(fullScreenView()).not.toBeInTheDocument()
  })

  it("pauses and resumes playback from the full-screen controls", async () => {
    await renderAppShell()
    const view = await enterFullScreen()

    await userEvent.click(within(view).getByRole("button", { name: "Pause" }))
    await userEvent.click(await within(view).findByRole("button", { name: "Play" }))

    expect(await within(view).findByRole("button", { name: "Pause" })).toBeInTheDocument()
  })

  it("colors the background from the artwork", async () => {
    applyDarkTheme()
    await renderAppShell({
      runtime: appShellRuntimeWith({
        artworkColors: artworkColorsFrom({ [coverUrl("album-0")]: navy }),
      }),
    })

    const view = await enterFullScreen()

    await waitFor(() => expect(view).toHaveStyle({ backgroundColor: navy }))
  })

  // The previous track's color must not stay behind a cover it never came
  // from.
  it("turns to the theme's surface color when the next artwork's color can't be read", async () => {
    applyDarkTheme()
    await renderAppShell({
      runtime: appShellRuntimeWith({
        artworkColors: artworkColorsFrom({ [coverUrl("album-0")]: navy }),
      }),
    })
    const view = await enterFullScreen()
    await waitFor(() => expect(view).toHaveStyle({ backgroundColor: navy }))

    await userEvent.click(within(view).getByRole("button", { name: "Next" }))
    await within(view).findByRole("heading", { name: fakeTrack(1).name })

    await waitFor(() => expect(view.style.backgroundColor).toBe(""))
  })

  it("colors the background from an episode's artwork", async () => {
    applyDarkTheme()
    await renderAppShell({
      runtime: appShellRuntimeWith({
        spotify: playbackStateChangedBy((playback) => ({
          ...playback,
          item: Schema.decodeUnknownSync(PlayableItem)(fakeEpisode),
        })),
        artworkColors: artworkColorsFrom({ [coverUrl("episode-0")]: navy }),
      }),
    })
    await screen.findByText(fakeEpisode.name)

    await userEvent.click(screen.getByRole("button", { name: "Full screen" }))
    const view = await screen.findByRole("region", { name: "Now playing, full screen" })

    expect(within(view).getByRole("heading", { name: fakeEpisode.name })).toBeInTheDocument()
    await waitFor(() => expect(view).toHaveStyle({ backgroundColor: navy }))
  })
})
