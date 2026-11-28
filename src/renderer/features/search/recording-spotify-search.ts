import { Effect, Latch } from "effect"
import { failingFirstTime } from "../spotify/failing-first-time"
import { spotifyApiFakeWith } from "../spotify/spotify-api-fake"
import type { SearchResults, SearchType } from "../spotify/spotify-search"

interface SearchRequest {
  readonly query: string
  readonly types: ReadonlyArray<SearchType>
  readonly offset: number
}

const endTracks = (results: SearchResults): SearchResults => ({
  ...results,
  tracks: { ...results.tracks, next: null },
})

// The fake matches names, so it answers a genre search as if every artist and
// track were in the genre.
const nameQueryFor = (query: string) => (query.startsWith("genre:") ? "" : query)

// The fake Spotify API, recording every search it runs. Searches for
// slowQuery wait until the test releases them, the first search at
// failFirstAtOffset fails, and the page of tracks at lastTracksPageAt is the
// last one.
export const recordingSpotify = ({
  slowQuery = "",
  failFirstAtOffset = -1,
  lastTracksPageAt = -1,
} = {}) => {
  const searches: Array<SearchRequest> = []
  const slowSearchLatch = Latch.makeUnsafe(false)
  const failFirst = failingFirstTime()
  const layer = spotifyApiFakeWith((spotify) => ({
    search: (query, types, offset) => {
      const search = Effect.suspend(() => {
        searches.push({ query, types, offset })
        return spotify.search(nameQueryFor(query), types, offset)
      })
      const delayed = query === slowQuery ? slowSearchLatch.whenOpen(search) : search
      const answer = offset === lastTracksPageAt ? delayed.pipe(Effect.map(endTracks)) : delayed
      return offset === failFirstAtOffset ? failFirst(answer) : answer
    },
  }))
  return { searches, releaseSlowSearch: () => Latch.openUnsafe(slowSearchLatch), layer }
}
