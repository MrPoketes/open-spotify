import { screen, waitFor, within } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { Effect, Stream } from "effect"
import { beforeEach, describe, expect, it } from "vitest"
import { SessionExpired } from "../../../shared/spotify-auth-replies"
import { fakeElementWidth } from "../../lib/fake-element-width"
import { installFakeIntersectionObserver } from "../../lib/fake-intersection-observer"
import { fakeMainProcess } from "../../lib/fake-main-process"
import { renderScreen } from "../../lib/render-screen"
import { StatusMessageProvider } from "../../ui/status-message-provider"
import { FoldersProvider } from "../folders/folders-provider"
import { FollowedArtistChangesProvider } from "../library/followed-artist-changes-provider"
import { Library } from "../library/library"
import { SpotifyResponseError, type SpotifyApi } from "../spotify/spotify-api"
import { spotifyApiFakeWithEmptyLibrary } from "../spotify/spotify-api-fake"
import { fakeFollowedArtists } from "../spotify/spotify-fixtures"
import { FakeMainView } from "../track-list/fake-main-view"
import { ArtistPage } from "./artist-page"

beforeEach(() => {
  installFakeIntersectionObserver()
  fakeElementWidth(800)
})

type SpotifyOverrides = (spotify: SpotifyApi["Service"]) => Partial<SpotifyApi["Service"]>

// The library holds only Northbound Static when the user follows them, as the
// fake does at first, so the test can see the Artists section change.
const followingNorthboundStatic: SpotifyOverrides = () => ({
  followedArtists: Stream.fromIterable(fakeFollowedArtists.slice(0, 1)),
})

const notFollowingNorthboundStatic: SpotifyOverrides = () => ({
  isFollowingArtist: () => Effect.succeed(false),
})

const rejectingFollows: SpotifyOverrides = (spotify) => ({
  ...notFollowingNorthboundStatic(spotify),
  followArtist: () =>
    Effect.fail(new SpotifyResponseError({ status: 500, message: "Server error" })),
})

const renderArtistPageWithLibrary = async (overrides: SpotifyOverrides) => {
  const router = await renderScreen(
    <StatusMessageProvider>
      <FollowedArtistChangesProvider>
        <FoldersProvider>
          <Library />
          <FakeMainView>
            <ArtistPage artistId="fake-artist-0" />
          </FakeMainView>
        </FoldersProvider>
      </FollowedArtistChangesProvider>
    </StatusMessageProvider>,
    fakeMainProcess(),
    spotifyApiFakeWithEmptyLibrary(overrides),
  )
  return { user: userEvent.setup(), router }
}

const libraryArtistsSection = () => screen.queryByRole("region", { name: "Artists" })

describe("Following an artist", () => {
  it("follows the artist from Follow, and adds them to the library's Artists section", async () => {
    const { user } = await renderArtistPageWithLibrary(notFollowingNorthboundStatic)

    await user.click(await screen.findByRole("button", { name: "Follow" }))

    expect(screen.getByRole("button", { name: "Following" })).toBeInTheDocument()
    const artists = await screen.findByRole("region", { name: "Artists" })
    expect(within(artists).getByRole("link", { name: /^Northbound Static/ })).toBeInTheDocument()
  })

  it("unfollows the artist from Following, and takes them out of the library", async () => {
    const { user } = await renderArtistPageWithLibrary(followingNorthboundStatic)
    expect(await screen.findByRole("region", { name: "Artists" })).toBeInTheDocument()

    await user.click(await screen.findByRole("button", { name: "Following" }))

    expect(screen.getByRole("button", { name: "Follow" })).toBeInTheDocument()
    expect(libraryArtistsSection()).toBeNull()
  })

  it("unfollows the artist from the More options menu", async () => {
    const { user } = await renderArtistPageWithLibrary(followingNorthboundStatic)
    await screen.findByRole("button", { name: "Following" })

    await user.click(screen.getByRole("button", { name: "More options" }))
    await user.click(await screen.findByRole("menuitem", { name: "Unfollow" }))

    expect(await screen.findByRole("button", { name: "Follow" })).toBeInTheDocument()
  })

  it("goes back to Follow and says so when Spotify rejects the follow", async () => {
    const { user } = await renderArtistPageWithLibrary(rejectingFollows)

    await user.click(await screen.findByRole("button", { name: "Follow" }))

    expect(await screen.findByText("Couldn't follow Northbound Static.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Follow" })).toBeInTheDocument()
    expect(libraryArtistsSection()).toBeNull()
  })

  it("copies the link to the artist from the More options menu", async () => {
    const { user } = await renderArtistPageWithLibrary(followingNorthboundStatic)
    await screen.findByRole("button", { name: "Following" })

    await user.click(screen.getByRole("button", { name: "More options" }))
    await user.click(await screen.findByRole("menuitem", { name: "Copy link to artist" }))

    expect(await screen.findByText("Link copied")).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe(
      "https://open.spotify.com/artist/fake-artist-0",
    )
  })

  // The library endpoints' reference pages leave artists out, so Spotify may
  // refuse to answer; the rest of the page must still work.
  it("offers neither Follow nor Unfollow, and still shows the artist, when Spotify cannot say which applies", async () => {
    const { user } = await renderArtistPageWithLibrary(() => ({
      isFollowingArtist: () =>
        Effect.fail(new SpotifyResponseError({ status: 500, message: "Server error" })),
    }))

    expect(await screen.findByRole("heading", { name: "Albums" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "More options" }))
    const menu = await screen.findByRole("menu")

    expect(within(menu).queryByRole("menuitem", { name: /follow/i })).toBeNull()
    expect(screen.queryByRole("button", { name: /^Follow/ })).toBeNull()
  })

  it("goes to the login screen when the session expired before Spotify said whether the user follows the artist", async () => {
    const { router } = await renderArtistPageWithLibrary(() => ({
      isFollowingArtist: () => Effect.fail(new SessionExpired()),
    }))

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"))
  })

  it("goes to the login screen when following failed because the session expired", async () => {
    const { user, router } = await renderArtistPageWithLibrary((spotify) => ({
      ...notFollowingNorthboundStatic(spotify),
      followArtist: () => Effect.fail(new SessionExpired()),
    }))

    await user.click(await screen.findByRole("button", { name: "Follow" }))

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"))
    expect(screen.queryByText("Couldn't follow Northbound Static.")).toBeNull()
  })
})
