import { Cache, Duration, Effect, Exit, Semaphore } from "effect"
import { createContext, use } from "react"
import { genreQuery } from "../search/search-query"
import { SpotifyApi, type SpotifyApiError } from "../spotify/spotify-api"
import type { Image } from "../spotify/spotify-image"
import type { BrowseTile } from "./browse-tiles"

export const noTileArtwork: ReadonlyArray<Image> = []

// Spotify sends results without artwork, and null for a playlist it no longer
// serves, so the first result with artwork stands for the search.
const firstArtwork = (
  results: ReadonlyArray<{ readonly images: ReadonlyArray<Image> | null } | null>,
) =>
  results
    .map((searchResult) => searchResult?.images ?? noTileArtwork)
    .find((images) => images.length > 0) ?? noTileArtwork

// Spotify removed the browse categories and their icons for development-mode
// apps in February 2026, so a tile shows the artwork of the search it opens:
// the genre's first artist, or else the first playlist named after the tile,
// as for every mood.
const searchTileArtwork = Effect.fn("searchTileArtwork")(function* (tile: BrowseTile) {
  const spotify = yield* SpotifyApi
  if (tile.search.genre !== undefined) {
    const { artists } = yield* spotify.search(genreQuery(tile.search.genre), ["artist"], 0)
    const artistPicture = firstArtwork(artists.items)
    if (artistPicture.length > 0) {
      return artistPicture
    }
  }
  const { playlists } = yield* spotify.search(tile.name, ["playlist"], 0)
  return firstArtwork(playlists.items)
})

type TileArtworkSearch = (
  tile: BrowseTile,
) => Effect.Effect<ReadonlyArray<Image>, SpotifyApiError, SpotifyApi>

// Every user of a development-mode Client ID shares one rate limit, and a
// wide window shows two dozen tiles at once.
const concurrentSearchLimit = 4

// Makes a search that every tile shares, so Browse searches once per session.
// A failed search is not kept, so the next visit tries again.
export const makeSharedTileArtworkSearch = Effect.gen(function* () {
  const searchPermits = yield* Semaphore.make(concurrentSearchLimit)
  const cache = yield* Cache.makeWith(
    (tile: BrowseTile) => searchPermits.withPermit(searchTileArtwork(tile)),
    {
      capacity: Number.POSITIVE_INFINITY,
      timeToLive: (exit) => (Exit.isSuccess(exit) ? Duration.infinity : Duration.zero),
      requireServicesAt: "lookup",
    },
  )
  const sharedSearch: TileArtworkSearch = (tile) => Cache.get(cache, tile)
  return sharedSearch
})

// The app shell provides the shared search. Outside it, each tile searches on
// its own.
export const TileArtworkSearchContext = createContext<TileArtworkSearch>(searchTileArtwork)

export const useTileArtworkSearch = () => use(TileArtworkSearchContext)
