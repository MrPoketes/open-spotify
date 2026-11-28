import { Effect, Schema } from "effect"
import { HttpClientRequest } from "effect/http"
import { ArtistAlbumsPage } from "./spotify-album"
import { spotifyApiBaseUrl } from "./spotify-api-url"
import { Artist } from "./spotify-artist"

// Spotify caps a page of an artist's albums at 10.
const artistAlbumsPageSize = 10

// The include_groups values for the parts of an artist's discography. Spotify
// no longer says which group an album belongs to, so each group is requested
// on its own.
export type AlbumGroup = "album" | "single" | "appears_on"

// Since February 2026 the follow endpoints are gone, and the changelog names
// the library endpoints as their replacement: following an artist means
// saving its URI to the user's library, like any other item. The reference
// pages for saving and removing do not list artist URIs, though the one for
// checking does; a refusal rolls the Follow button back and says so.
const libraryUrl = (path: "" | "/contains", artistUri: string) =>
  `${spotifyApiBaseUrl}/me/library${path}?uris=${encodeURIComponent(artistUri)}`

// One answer for each URI asked about, in order.
const LibraryContains = Schema.Tuple([Schema.Boolean])

// An artist, their discography, and whether the user follows them, fetched
// with SpotifyApi's getJson and changed with its sendCommand.
export const artistRequests = <E>(
  getJson: <A>(url: string, responseSchema: Schema.Decoder<A>) => Effect.Effect<A, E>,
  sendCommand: (request: HttpClientRequest.HttpClientRequest) => Effect.Effect<void, E>,
) => ({
  getArtist: (artistId: string) =>
    getJson(`${spotifyApiBaseUrl}/artists/${encodeURIComponent(artistId)}`, Artist),
  getArtistAlbumsPage: (artistId: string, albumGroup: AlbumGroup, offset: number) =>
    getJson(
      `${spotifyApiBaseUrl}/artists/${encodeURIComponent(artistId)}/albums?include_groups=${albumGroup}&limit=${artistAlbumsPageSize}&offset=${offset}`,
      ArtistAlbumsPage,
    ),
  isFollowingArtist: (artistUri: string) =>
    getJson(libraryUrl("/contains", artistUri), LibraryContains).pipe(
      Effect.map(([isFollowing]) => isFollowing),
    ),
  followArtist: (artistUri: string) =>
    sendCommand(HttpClientRequest.put(libraryUrl("", artistUri))),
  unfollowArtist: (artistUri: string) =>
    sendCommand(HttpClientRequest.delete(libraryUrl("", artistUri))),
})
