import { Effect, Latch } from "effect"
import { failingFirstTime } from "../spotify/failing-first-time"
import type { SpotifyApiError } from "../spotify/spotify-api"
import { spotifyApiFakeWith } from "../spotify/spotify-api-fake"
import type { SearchResults, SearchType } from "../spotify/spotify-search"

interface SearchRequest {
  readonly query: string
  readonly types: ReadonlyArray<SearchType>
  readonly offset: number
}

interface RecordingSpotifyOptions {
  // Searches for slowQuery wait until the test releases them.
  readonly slowQuery?: string
  // Every search waits until the test releases it.
  readonly holdEverySearch?: boolean
  // The first search at this offset fails.
  readonly failFirstAtOffset?: number
  // Every search fails with this error until the test stops it.
  readonly failingWith?: SpotifyApiError
  // The page of tracks at this offset is the last one.
  readonly lastTracksPageAt?: number
  // Every search is answered as if every artist, playlist, and track matched it.
  readonly matchEveryQuery?: boolean
}

const endTracks = (results: SearchResults): SearchResults => ({
  ...results,
  tracks: { ...results.tracks, next: null },
})

// The fake matches names, so it answers a genre search as if every artist and
// track were in the genre.
const nameQueryFor = (query: string, matchEveryQuery: boolean) =>
  matchEveryQuery || query.startsWith("genre:") ? "" : query

// Counts the searches running now and the most that ran at once.
const searchCounter = () => {
  const running = { now: 0, most: 0 }
  const counted = <A, E>(search: Effect.Effect<A, E>) =>
    Effect.suspend(() => {
      running.now += 1
      running.most = Math.max(running.most, running.now)
      return search
    }).pipe(Effect.ensuring(Effect.sync(() => (running.now -= 1))))
  return { running, counted }
}

// The fake Spotify API, recording every search it runs and how many run at
// once.
export const recordingSpotify = ({
  slowQuery = "",
  holdEverySearch = false,
  failFirstAtOffset = -1,
  failingWith,
  lastTracksPageAt = -1,
  matchEveryQuery = false,
}: RecordingSpotifyOptions = {}) => {
  const searches: Array<SearchRequest> = []
  const failure = { error: failingWith }
  const heldSearchLatch = Latch.makeUnsafe(false)
  const failFirst = failingFirstTime()
  const { running, counted } = searchCounter()
  const layer = spotifyApiFakeWith((spotify) => ({
    search: (query, types, offset) => {
      const search = Effect.suspend(() => {
        searches.push({ query, types, offset })
        if (failure.error !== undefined) {
          return Effect.fail(failure.error)
        }
        return spotify.search(nameQueryFor(query, matchEveryQuery), types, offset)
      })
      const isHeld = holdEverySearch || query === slowQuery
      const delayed = isHeld ? heldSearchLatch.whenOpen(search) : search
      const answer = offset === lastTracksPageAt ? delayed.pipe(Effect.map(endTracks)) : delayed
      return counted(offset === failFirstAtOffset ? failFirst(answer) : answer)
    },
  }))
  return {
    searches,
    running,
    releaseHeldSearches: () => Latch.openUnsafe(heldSearchLatch),
    stopFailing: () => (failure.error = undefined),
    layer,
  }
}
