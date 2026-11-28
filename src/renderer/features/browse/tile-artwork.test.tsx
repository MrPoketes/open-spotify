import { act, screen, waitFor, within } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { beforeEach, describe, expect, it } from "vitest"
import { SessionExpired } from "../../../shared/spotify-auth-replies"
import {
  installFakeIntersectionObserver,
  scrollObservedElementsIntoView,
} from "../../lib/fake-intersection-observer"
import { recordingSpotify } from "../search/recording-spotify-search"
import { SpotifyRequestError } from "../spotify/spotify-api"
import { fakeFollowedArtists, fakePlaylists } from "../spotify/spotify-fixtures"
import { genreTiles, moodTiles } from "./browse-tiles"
import { renderBrowse } from "./render-browse"

beforeEach(installFakeIntersectionObserver)

const offline = new SpotifyRequestError({ cause: "offline" })

// The search results page searches several kinds at once; a tile's artwork
// search asks for one.
const artworkSearches = (spotify: ReturnType<typeof recordingSpotify>) =>
  spotify.searches.filter(({ types }) => types.length === 1)

const tileCount = genreTiles.length + moodTiles.length

// The artwork is hidden until it loads, so the queries include hidden
// elements and the tests check visibility themselves.
const tileImage = (tileName: string) =>
  within(screen.getByRole("link", { name: tileName })).getByRole("presentation", { hidden: true })

const tileImages = () => screen.queryAllByRole("presentation", { hidden: true })

// jsdom loads no images, so the test reports how loading an image ended.
const finishLoading = (image: HTMLElement, outcome: "load" | "error") => {
  act(() => {
    image.dispatchEvent(new Event(outcome))
  })
}

// Leaves through a tile's search and comes back, scrolling the tiles into view.
const visitBrowseAgain = async (router: Awaited<ReturnType<typeof renderBrowse>>) => {
  await userEvent.click(screen.getByRole("link", { name: "Pop" }))
  await screen.findByRole("heading", { name: "Results for “Pop”" })
  router.history.back()
  await screen.findByRole("heading", { name: "Browse all" })
  scrollObservedElementsIntoView()
}

describe("Browse tile artwork", () => {
  it("shows a genre's first artist and the first playlist named after a mood once the tiles are on screen", async () => {
    const spotify = recordingSpotify({ matchEveryQuery: true })
    await renderBrowse(spotify.layer)
    expect(spotify.searches).toEqual([])

    scrollObservedElementsIntoView()

    await waitFor(() =>
      expect(tileImage("Pop")).toHaveAttribute("src", fakeFollowedArtists[0]?.images[0]?.url),
    )
    expect(tileImage("Chill")).toHaveAttribute("src", fakePlaylists[0]?.images?.[0]?.url)
    expect(artworkSearches(spotify)).toContainEqual({
      query: 'genre:"pop"',
      types: ["artist"],
      offset: 0,
    })
    expect(artworkSearches(spotify)).toContainEqual({
      query: "Chill",
      types: ["playlist"],
      offset: 0,
    })
  })

  it("shows a tile's artwork once it loads, and never if it fails to load", async () => {
    await renderBrowse(recordingSpotify({ matchEveryQuery: true }).layer)
    scrollObservedElementsIntoView()
    const popImage = await waitFor(() => tileImage("Pop"))
    const chillImage = await waitFor(() => tileImage("Chill"))
    expect(popImage).not.toBeVisible()

    finishLoading(popImage, "load")
    finishLoading(chillImage, "error")

    expect(popImage).toBeVisible()
    expect(chillImage).not.toBeVisible()
  })

  it("leaves a tile as it was when its artwork search fails", async () => {
    const spotify = recordingSpotify({ failingWith: offline })
    await renderBrowse(spotify.layer)

    scrollObservedElementsIntoView()

    await waitFor(() => {
      expect(artworkSearches(spotify)).toHaveLength(tileCount)
      expect(spotify.running.now).toBe(0)
    })
    expect(tileImages()).toEqual([])
    expect(screen.getByRole("link", { name: "Pop" })).toBeVisible()
  })

  it("goes to the login screen, saying why, when an artwork search finds the session has expired", async () => {
    const spotify = recordingSpotify({ failingWith: new SessionExpired() })
    const router = await renderBrowse(spotify.layer)

    scrollObservedElementsIntoView()

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"))
    expect(router.state.location.search).toEqual({ sessionExpired: true })
  })

  it("does not search for artwork again when Browse is visited again", async () => {
    const spotify = recordingSpotify({ matchEveryQuery: true })
    const router = await renderBrowse(spotify.layer)
    scrollObservedElementsIntoView()
    await waitFor(() => expect(tileImages()).toHaveLength(tileCount))

    await visitBrowseAgain(router)

    await waitFor(() => expect(tileImages()).toHaveLength(tileCount))
    expect(artworkSearches(spotify)).toHaveLength(tileCount)
  })

  // A search that failed once, such as while offline, must not keep the
  // record on its tile for the rest of the session.
  it("searches again for the artwork of tiles whose search failed when Browse is visited again", async () => {
    const spotify = recordingSpotify({ matchEveryQuery: true, failingWith: offline })
    const router = await renderBrowse(spotify.layer)
    scrollObservedElementsIntoView()
    await waitFor(() => expect(artworkSearches(spotify)).toHaveLength(tileCount))
    spotify.stopFailing()

    await visitBrowseAgain(router)

    await waitFor(() => expect(tileImages()).toHaveLength(tileCount))
  })

  // Every user of a development-mode Client ID shares one rate limit, and a
  // wide window shows two dozen tiles at once.
  it("runs at most four artwork searches at once", async () => {
    const spotify = recordingSpotify({ matchEveryQuery: true, holdEverySearch: true })
    await renderBrowse(spotify.layer)

    scrollObservedElementsIntoView()
    await waitFor(() => expect(spotify.running.now).toBe(4))
    spotify.releaseHeldSearches()

    await waitFor(() => expect(tileImages()).toHaveLength(tileCount))
    expect(spotify.running.most).toBe(4)
  })
})
