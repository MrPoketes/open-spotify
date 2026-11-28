import { screen, waitFor, within } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { Effect, type Layer } from "effect"
import { beforeEach, describe, expect, it } from "vitest"
import { installFakeIntersectionObserver } from "../../lib/fake-intersection-observer"
import { fakeMainProcess } from "../../lib/fake-main-process"
import { renderScreen } from "../../lib/render-screen"
import { failingFirstTime } from "../spotify/failing-first-time"
import type { SpotifyApi } from "../spotify/spotify-api"
import { spotifyApiFakeWith } from "../spotify/spotify-api-fake"
import type { SimplifiedArtist } from "../spotify/spotify-artist"
import type { PlaybackStart } from "../spotify/spotify-player-requests"
import { searchPageSize, type SearchResults } from "../spotify/spotify-search"
import type { Track } from "../spotify/spotify-track"
import { FakeMainView } from "../track-list/fake-main-view"
import { trackRows } from "../track-list/track-rows"
import { ArtistPage } from "./artist-page"

beforeEach(() => {
  installFakeIntersectionObserver()
})

const renderArtistPage = (artistId: string, spotifyApi?: Layer.Layer<SpotifyApi>) =>
  renderScreen(
    <FakeMainView>
      <ArtistPage artistId={artistId} />
    </FakeMainView>,
    fakeMainProcess(),
    spotifyApi,
  )

const popularTrackNames = () => trackRows("Popular").map((row) => row.getAttribute("aria-label"))

const glassHarbourTrackNames = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    index === 2
      ? "Glass Harbour, part 1.3 by Northbound Static, Lena Varga"
      : `Glass Harbour, part 1.${index + 1} by Northbound Static`,
  )

const northboundStatic = { id: "fake-artist-0", name: "Northbound Static" }
// Spotify's artist filter matches names loosely, so it finds other artists too.
const tributeBand = { id: "fake-artist-tribute", name: "Northbound Static Tribute" }

const searchedTrack = (
  id: string,
  name: string,
  artists: ReadonlyArray<SimplifiedArtist>,
): Track => ({
  type: "track",
  id,
  name,
  uri: `spotify:track:${id}`,
  durationMs: 200_000,
  explicit: false,
  album: { id: `${id}-release`, name: `${name} (release)`, images: [] },
  artists,
})

const emptyPage = { items: [], next: null, total: 0 }

const spotifySearchingTracks = (tracksByOffset: ReadonlyArray<ReadonlyArray<Track | null>>) =>
  spotifyApiFakeWith(() => ({
    search: (_query, _types, offset): Effect.Effect<SearchResults> => {
      const tracks = tracksByOffset[offset / searchPageSize] ?? []
      return Effect.succeed({
        tracks: { items: tracks, next: null, total: tracks.length },
        artists: emptyPage,
        albums: emptyPage,
        playlists: emptyPage,
      })
    },
  }))

describe("PopularTracksSection", () => {
  it("lists the artist's tracks from a search, leaving out other artists and repeated songs", async () => {
    await renderArtistPage(
      "fake-artist-0",
      spotifySearchingTracks([
        [
          searchedTrack("low-tide", "Low Tide", [northboundStatic]),
          searchedTrack("tribute", "Glass Harbour", [tributeBand]),
          null,
          searchedTrack("low-tide-single", "Low tide", [northboundStatic]),
          searchedTrack("duet", "Two Rooms", [tributeBand, northboundStatic]),
        ],
        [searchedTrack("signals", "Signals", [northboundStatic])],
      ]),
    )

    expect(await screen.findByRole("table", { name: "Popular" })).toBeInTheDocument()
    expect(popularTrackNames()).toEqual([
      "Low Tide by Northbound Static",
      "Two Rooms by Northbound Static Tribute, Northbound Static",
      "Signals by Northbound Static",
    ])
    expect(screen.queryByRole("button", { name: "See more" })).toBeNull()
  })

  it("shows five tracks until See more shows ten, and Show less five again", async () => {
    await renderArtistPage("fake-artist-0")
    const popular = await screen.findByRole("region", { name: "Popular" })
    const seeMore = await within(popular).findByRole("button", { name: "See more" })
    expect(popularTrackNames()).toEqual(glassHarbourTrackNames(5))

    await userEvent.click(seeMore)
    expect(popularTrackNames()).toEqual(glassHarbourTrackNames(10))
    const showLess = within(popular).getByRole("button", { name: "Show less" })
    expect(showLess).toHaveAttribute("aria-expanded", "true")

    await userEvent.click(showLess)
    expect(popularTrackNames()).toEqual(glassHarbourTrackNames(5))
  })

  it("plays the popular tracks from the one double-clicked", async () => {
    const playbackStarts: Array<PlaybackStart> = []
    await renderArtistPage(
      "fake-artist-0",
      spotifyApiFakeWith((spotify) => ({
        startPlayback: (start) =>
          Effect.sync(() => playbackStarts.push(start)).pipe(
            Effect.andThen(spotify.startPlayback(start)),
          ),
      })),
    )
    await screen.findByRole("button", { name: "See more" })

    await userEvent.dblClick(screen.getByRole("row", { name: /^Glass Harbour, part 1.2 by/ }))

    await waitFor(() =>
      expect(playbackStarts).toEqual([
        {
          uris: [1, 2, 3, 4, 5].map((number) => `spotify:track:fake-album-0-1-${number}`),
          offset: { position: 1 },
        },
      ]),
    )
  })

  // An empty heading would promise tracks the page cannot show.
  it("leaves the section out when the search finds none of the artist's tracks", async () => {
    await renderArtistPage(
      "fake-artist-0",
      spotifySearchingTracks([[searchedTrack("tribute", "Glass Harbour", [tributeBand])]]),
    )

    expect(await screen.findByRole("heading", { name: "Albums" })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText("Loading popular tracks…")).toBeNull())
    expect(screen.queryByRole("heading", { name: "Popular" })).toBeNull()
  })

  it("shows the popular tracks after Retry when the search failed", async () => {
    await renderArtistPage(
      "fake-artist-0",
      spotifyApiFakeWith((spotify) => {
        const failFirst = failingFirstTime()
        return {
          search: (query, types, offset) => failFirst(spotify.search(query, types, offset)),
        }
      }),
    )
    const popular = await screen.findByRole("region", { name: "Popular" })

    const alert = await within(popular).findByRole("alert")
    expect(alert).toHaveTextContent("Popular tracks didn't load.")
    await userEvent.click(within(alert).getByRole("button", { name: "Retry" }))

    expect(await within(popular).findByRole("button", { name: "See more" })).toBeInTheDocument()
    expect(popularTrackNames()).toEqual(glassHarbourTrackNames(5))
  })
})
