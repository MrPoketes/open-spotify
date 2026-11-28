import { screen, waitFor, within } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { Effect, Schema, type Layer } from "effect"
import { useState } from "react"
import { describe, expect, it } from "vitest"
import { SessionExpired } from "../../../shared/spotify-auth-replies"
import { fakeMainProcess } from "../../lib/fake-main-process"
import { renderScreen } from "../../lib/render-screen"
import { failingFirstTime } from "../spotify/failing-first-time"
import { SpotifyResponseError, type SpotifyApi } from "../spotify/spotify-api"
import { spotifyApiFakeWith, spotifyApiFakeWithPlayback } from "../spotify/spotify-api-fake"
import { fakeEpisode, fakeLocalTrack, fakePlayingTrack } from "../spotify/spotify-fixtures"
import { PlayableItem } from "../spotify/spotify-playable-item"
import { deviceButton, openPicker, pickerButton } from "./device-picker-queries"
import { NowPlayingBar } from "./now-playing-bar"
import { seekBar } from "./seek-bar-queries"

const noActiveDevice = { getPlaybackState: Effect.succeedNone }

// The app shell holds whether the device picker is open.
function NowPlayingBarWithPicker() {
  const [isDevicePickerOpen, setDevicePickerOpen] = useState(false)
  return (
    <NowPlayingBar
      isQueueOpen={false}
      onQueueToggle={() => undefined}
      queueButtonRef={{ current: null }}
      isDevicePickerOpen={isDevicePickerOpen}
      onDevicePickerOpenChange={setDevicePickerOpen}
      onFullScreen={() => undefined}
      fullScreenButtonRef={{ current: null }}
    />
  )
}

const renderNowPlayingBar = (spotifyApi?: Layer.Layer<SpotifyApi>) =>
  renderScreen(<NowPlayingBarWithPicker />, fakeMainProcess(), spotifyApi)

const playing = (fixture: unknown) =>
  spotifyApiFakeWithPlayback((playback) => ({
    ...playback,
    item: Schema.decodeUnknownSync(PlayableItem)(fixture),
  }))

const nowPlaying = () => screen.findByRole("region", { name: "Now playing" })

describe("NowPlayingBar", () => {
  it("shows what is playing and on which device", async () => {
    await renderNowPlayingBar()

    expect(await screen.findByText(fakePlayingTrack.name)).toBeInTheDocument()
    expect(screen.getByText("Northbound Static")).toBeInTheDocument()
    expect(await pickerButton("Playing on Mira's Laptop")).toBeInTheDocument()
  })

  // The button is only an icon, so its color is what shows at a glance that
  // sound comes from somewhere other than this computer.
  it("shows the device picker as an accent icon alone while another device plays", async () => {
    await renderNowPlayingBar()

    const button = await pickerButton("Playing on Mira's Laptop")

    expect(button).toHaveClass("text-accent")
    expect(button).not.toHaveTextContent("Playing on")
  })

  // The device picker is an icon alone, so the tooltip is where a pointer
  // user reads which device plays.
  it("names the playing device in the picker button's tooltip", async () => {
    await renderNowPlayingBar()

    await userEvent.hover(await pickerButton("Playing on Mira's Laptop"))

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Playing on Mira's Laptop")
  })

  // The bar rearranges itself as the window narrows; the keyboard order must
  // stay the same at every width.
  it("reaches the seek bar, queue, device picker, mute, and volume with Tab in that order", async () => {
    await renderNowPlayingBar()
    const repeat = await screen.findByRole("button", { name: "Repeat" })
    const controlsAfterRepeat = [
      await seekBar(),
      screen.getByRole("button", { name: "Queue" }),
      await pickerButton("Playing on Mira's Laptop"),
      screen.getByRole("button", { name: "Mute" }),
      screen.getByRole("slider", { name: "Volume" }),
    ]

    repeat.focus()
    for (const control of controlsAfterRepeat) {
      await userEvent.tab()
      expect(control).toHaveFocus()
    }
  })

  it("links the track title to its album and each artist to their page", async () => {
    await renderNowPlayingBar(
      playing({
        ...fakePlayingTrack,
        artists: [...fakePlayingTrack.artists, { id: "fake-artist-1", name: "Lena Varga" }],
      }),
    )
    const bar = await nowPlaying()

    const title = await within(bar).findByRole("link", { name: fakePlayingTrack.name })
    expect(title).toHaveAttribute("href", "/album/fake-album-0")
    expect(within(bar).getByRole("link", { name: "Northbound Static" })).toHaveAttribute(
      "href",
      "/artist/fake-artist-0",
    )
    expect(within(bar).getByRole("link", { name: "Lena Varga" })).toHaveAttribute(
      "href",
      "/artist/fake-artist-1",
    )
  })

  it("links a playing episode's title to its show", async () => {
    await renderNowPlayingBar(playing(fakeEpisode))
    const bar = await nowPlaying()

    expect(await within(bar).findByRole("link", { name: fakeEpisode.name })).toHaveAttribute(
      "href",
      "/show/fake-show-slow-science",
    )
  })

  // A local file has no Spotify id, so there is no album or artist page to
  // open.
  it("shows a local file's title and artists as plain text", async () => {
    await renderNowPlayingBar(playing(fakeLocalTrack))
    const bar = await nowPlaying()

    expect(await within(bar).findByText(fakeLocalTrack.name)).toBeInTheDocument()
    expect(within(bar).getByText("Mira Kaelin")).toBeInTheDocument()
    expect(within(bar).queryByRole("link")).not.toBeInTheDocument()
  })

  // Playback is remote control, so without an active device pressing play
  // would do nothing. The bar has to say why and offer the fix.
  it("explains where audio plays when no device is active and opens the picker", async () => {
    await renderNowPlayingBar(spotifyApiFakeWith(() => noActiveDevice))

    expect(
      await screen.findByText("Audio plays in the Spotify app or on another device."),
    ).toBeInTheDocument()
    expect(await pickerButton("No active device")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Choose a device" }))

    const picker = screen.getByRole("dialog", { name: "Connect to a device" })
    expect(await deviceButton(picker, /Kitchen Speaker/)).toBeInTheDocument()
  })

  it("says Spotify cannot be reached when the playback state fails to load", async () => {
    await renderNowPlayingBar(
      spotifyApiFakeWith(() => ({
        getPlaybackState: Effect.fail(
          new SpotifyResponseError({ status: 503, message: "Service unavailable" }),
        ),
      })),
    )

    expect(await screen.findByText("Can't reach Spotify right now.")).toBeInTheDocument()
    expect(await pickerButton("Devices")).toBeInTheDocument()
  })

  it("lists the available devices with their type and marks the active one", async () => {
    await renderNowPlayingBar()

    const picker = await openPicker()

    const laptop = await deviceButton(picker, /Mira's Laptop/)
    expect(laptop).toHaveAttribute("aria-current", "true")
    expect(laptop).toHaveTextContent("Computer · Playing here")
    const phone = await deviceButton(picker, /Mira's Phone/)
    expect(phone).toHaveAttribute("aria-current", "false")
    expect(phone).toHaveTextContent("Phone")
    expect(await deviceButton(picker, /Kitchen Speaker/)).toHaveTextContent("Speaker")
  })

  it("transfers playback to the chosen device", async () => {
    await renderNowPlayingBar()
    const picker = await openPicker()

    await userEvent.click(await deviceButton(picker, /Kitchen Speaker/))

    expect(await pickerButton("Playing on Kitchen Speaker")).toBeInTheDocument()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("says so and stays open when playback could not be transferred", async () => {
    await renderNowPlayingBar(
      spotifyApiFakeWith(() => ({
        transferPlayback: () =>
          Effect.fail(new SpotifyResponseError({ status: 404, message: "Device not found" })),
      })),
    )
    const picker = await openPicker()

    await userEvent.click(await deviceButton(picker, /Kitchen Speaker/))

    expect(await within(picker).findByRole("alert")).toHaveTextContent(
      "Couldn't switch to Kitchen Speaker.",
    )
    expect(screen.getByRole("dialog")).toBeInTheDocument()
  })

  it("lists the devices again when Retry is pressed after they failed to load", async () => {
    await renderNowPlayingBar(
      spotifyApiFakeWith(() => ({ getAvailableDevices: failingFirstTime()(Effect.succeed([])) })),
    )
    const picker = await openPicker()

    const failure = await within(picker).findByRole("alert")
    expect(failure).toHaveTextContent("Your devices didn't load.")
    await userEvent.click(within(failure).getByRole("button", { name: "Retry" }))

    expect(await within(picker).findByText("No devices found.")).toBeInTheDocument()
  })

  it("goes to the login screen when loading devices finds the session has expired", async () => {
    const router = await renderNowPlayingBar(
      spotifyApiFakeWith(() => ({
        getAvailableDevices: Effect.fail(new SessionExpired()),
      })),
    )

    await userEvent.click(await pickerButton("Playing on Mira's Laptop"))

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"))
    expect(router.state.location.search).toEqual({ sessionExpired: true })
  })

  it("explains how to start the Spotify app when there are no devices", async () => {
    await renderNowPlayingBar(
      spotifyApiFakeWith(() => ({
        ...noActiveDevice,
        getAvailableDevices: Effect.succeed([]),
      })),
    )

    const picker = await openPicker("No active device")

    expect(await within(picker).findByText("No devices found.")).toBeInTheDocument()
    expect(
      within(picker).getByText(
        "Open the Spotify app on this computer, your phone, or a speaker, then look again.",
      ),
    ).toBeInTheDocument()
  })

  it("chooses a device with the keyboard and returns focus to the picker button", async () => {
    await renderNowPlayingBar()
    const button = await pickerButton("Playing on Mira's Laptop")
    button.focus()

    await userEvent.keyboard("{Enter}")
    const picker = screen.getByRole("dialog", { name: "Connect to a device" })
    await deviceButton(picker, /Mira's Laptop/)
    await userEvent.tab()
    expect(await deviceButton(picker, /Mira's Laptop/)).toHaveFocus()
    await userEvent.keyboard("{ArrowDown}{ArrowDown}")
    expect(await deviceButton(picker, /Kitchen Speaker/)).toHaveFocus()
    await userEvent.keyboard("{Enter}")

    expect(await pickerButton("Playing on Kitchen Speaker")).toHaveFocus()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  // Spotify does not guarantee a device id, and playback cannot be moved to a
  // device without one. It must not take the keyboard's way through the list.
  it("lists a device without an id as unavailable and moves past it with the keyboard", async () => {
    const noIdDevice = {
      id: null,
      name: "Old Receiver",
      type: "AVR",
      isActive: false,
      isRestricted: false,
      volumePercent: null,
      supportsVolume: false,
    }
    await renderNowPlayingBar(
      spotifyApiFakeWith((spotify) => ({
        getPlaybackState: Effect.succeedNone,
        getAvailableDevices: spotify.getAvailableDevices.pipe(
          Effect.map((devices) => [
            noIdDevice,
            ...devices.map((device) => ({ ...device, isActive: false })),
          ]),
        ),
      })),
    )
    const picker = await openPicker("No active device")

    const receiver = await deviceButton(picker, /Old Receiver/)
    expect(receiver).toHaveAttribute("aria-disabled", "true")
    await userEvent.tab()
    expect(receiver).toHaveFocus()
    await userEvent.keyboard("{Enter}")
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    await userEvent.keyboard("{ArrowDown}")

    expect(await deviceButton(picker, /Mira's Laptop/)).toHaveFocus()
  })

  it("closes on Escape and returns focus to the picker button", async () => {
    await renderNowPlayingBar()
    await openPicker()

    await userEvent.keyboard("{Escape}")

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(await pickerButton("Playing on Mira's Laptop")).toHaveFocus()
  })
})
