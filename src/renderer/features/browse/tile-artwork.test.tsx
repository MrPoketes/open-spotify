import { act, screen, waitFor, within } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { Effect, Latch } from "effect"
import { beforeEach, describe, expect, it } from "vitest"
import {
  installFakeIntersectionObserver,
  scrollObservedElementsIntoView,
} from "../../lib/fake-intersection-observer"
import { SpotifyRequestError } from "../spotify/spotify-api"
import { spotifyApiFakeWith } from "../spotify/spotify-api-fake"
import { fakeFollowedArtists, fakePlaylists } from "../spotify/spotify-fixtures"
import type { SearchType } from "../spotify/spotify-search"
import { genreTiles, moodTiles } from "./browse-tiles"
import { renderBrowse } from "./render-browse"

beforeEach(installFakeIntersectionObserver)

interface ArtworkSpotifyOptions {
  // Searches wait until the test releases them.
  readonly held?: boolean
  readonly failing?: boolean
}

// The fake Spotify API answering every search as if every fixture matched it,
// so every tile finds artwork. It records each search and the most that ran
// at once.
const artworkSpotify = ({ held = false, failing = false }: ArtworkSpotifyOptions = {}) => {
  const searches: Array<{ readonly query: string; readonly types: ReadonlyArray<SearchType> }> = []
  const running = { now: 0, most: 0 }
  const answers = { failing }
  const searchLatch = Latch.makeUnsafe(!held)
  const layer = spotifyApiFakeWith((spotify) => ({
    search: (query, types, offset) =>
      Effect.suspend(() => {
        searches.push({ query, types })
        running.now += 1
        running.most = Math.max(running.most, running.now)
        const answer = answers.failing
          ? Effect.fail(new SpotifyRequestError({ cause: "offline" }))
          : spotify.search("", types, offset)
        return searchLatch.whenOpen(answer)
      }).pipe(Effect.ensuring(Effect.sync(() => (running.now -= 1)))),
  }))
  return {
    searches,
    running,
    release: () => Latch.openUnsafe(searchLatch),
    stopFailing: () => (answers.failing = false),
    layer,
  }
}

// The search results page searches several kinds at once; a tile's artwork
// search asks for one.
const artworkSearches = (spotify: ReturnType<typeof artworkSpotify>) =>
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
    const spotify = artworkSpotify()
    await renderBrowse(spotify.layer)
    expect(spotify.searches).toEqual([])

    scrollObservedElementsIntoView()

    await waitFor(() =>
      expect(tileImage("Pop")).toHaveAttribute("src", fakeFollowedArtists[0]?.images[0]?.url),
    )
    expect(tileImage("Chill")).toHaveAttribute("src", fakePlaylists[0]?.images?.[0]?.url)
    expect(artworkSearches(spotify)).toContainEqual({ query: 'genre:"pop"', types: ["artist"] })
    expect(artworkSearches(spotify)).toContainEqual({ query: "Chill", types: ["playlist"] })
  })

  it("shows a tile's artwork once it loads, and never if it fails to load", async () => {
    await renderBrowse(artworkSpotify().layer)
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
    const spotify = artworkSpotify({ failing: true })
    await renderBrowse(spotify.layer)

    scrollObservedElementsIntoView()

    await waitFor(() => expect(artworkSearches(spotify)).toHaveLength(tileCount))
    expect(tileImages()).toEqual([])
    expect(screen.getByRole("link", { name: "Pop" })).toBeVisible()
  })

  it("does not search for artwork again when Browse is visited again", async () => {
    const spotify = artworkSpotify()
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
    const spotify = artworkSpotify({ failing: true })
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
    const spotify = artworkSpotify({ held: true })
    await renderBrowse(spotify.layer)

    scrollObservedElementsIntoView()
    await waitFor(() => expect(spotify.running.now).toBe(4))
    spotify.release()

    await waitFor(() => expect(tileImages()).toHaveLength(tileCount))
    expect(spotify.running.most).toBe(4)
  })
})
