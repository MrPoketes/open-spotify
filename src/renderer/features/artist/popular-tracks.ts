import { Effect } from "effect"
import { SpotifyApi } from "../spotify/spotify-api"
import type { Artist } from "../spotify/spotify-artist"
import { searchPageSize } from "../spotify/spotify-search"
import type { Track } from "../spotify/spotify-track"

const popularTrackLimit = 10

// A search for the artist also finds other artists with similar names and the
// same song on several releases, so two pages leave room to drop those.
const searchOffsets = [0, searchPageSize]

const isByArtist =
  (artistId: string) =>
  (track: Track | null): track is Track =>
    track !== null && track.artists.some((artist) => artist.id === artistId)

// The same song on an album and on a single are two tracks with one name.
const withoutRepeatedSongs = (tracks: ReadonlyArray<Track>) => {
  const seenNames = new Set<string>()
  return tracks.filter((track) => {
    const name = track.name.toLowerCase()
    if (seenNames.has(name)) {
      return false
    }
    seenNames.add(name)
    return true
  })
}

// Spotify removed artist top tracks and track popularity for development-mode
// apps in February 2026, so an artist's popular tracks are their first search
// results, which Spotify ranks by relevance and popularity.
export const loadPopularTracks = Effect.fn("loadPopularTracks")(function* (artist: Artist) {
  const spotify = yield* SpotifyApi
  // A quote in the name would end the field filter early.
  const query = `artist:"${artist.name.replaceAll('"', "")}"`
  const pages = yield* Effect.forEach(
    searchOffsets,
    (offset) => spotify.search(query, ["track"], offset),
    { concurrency: "unbounded" },
  )
  const tracks = pages.flatMap(({ tracks: { items } }) => items).filter(isByArtist(artist.id))
  return withoutRepeatedSongs(tracks).slice(0, popularTrackLimit)
})
