import { Effect, Stream } from "effect"
import type { LibraryEntryKind } from "../../../shared/library-layout"
import { formatCount } from "../../ui/format-count"
import { formatArtistNames } from "../spotify/format-artist-names"
import type { SavedAlbum } from "../spotify/spotify-album"
import { SpotifyApi } from "../spotify/spotify-api"
import type { Artist } from "../spotify/spotify-artist"
import type { Image } from "../spotify/spotify-image"
import { spotifyItemKinds } from "../spotify/spotify-item-kinds"
import type { SimplifiedPlaylist } from "../spotify/spotify-playlist"
import type { SavedShow } from "../spotify/spotify-show"
import type { FollowedArtistChange } from "./followed-artist-changes"
import type { LibraryPlaylistsLoad } from "./library-playlists"

export interface LibraryEntry {
  readonly uri: string
  readonly kind: LibraryEntryKind
  readonly name: string
  readonly details: string
  readonly images: ReadonlyArray<Image>
  readonly page:
    | { readonly to: "/collection/tracks" }
    | { readonly to: "/playlist/$playlistId"; readonly params: { readonly playlistId: string } }
    | { readonly to: "/album/$albumId"; readonly params: { readonly albumId: string } }
    | { readonly to: "/artist/$artistId"; readonly params: { readonly artistId: string } }
    | { readonly to: "/show/$showId"; readonly params: { readonly showId: string } }
}

const likedSongsEntry = (songCount: number): LibraryEntry => ({
  uri: "spotify:collection:tracks",
  kind: "liked-songs",
  name: "Liked Songs",
  details: `${spotifyItemKinds.playlist.label} · ${formatCount(songCount, "song", "songs")}`,
  images: [],
  page: { to: "/collection/tracks" },
})

const playlistEntry = (playlist: SimplifiedPlaylist): LibraryEntry => ({
  uri: playlist.uri,
  kind: "playlist",
  name: playlist.name,
  details: `${spotifyItemKinds.playlist.label} · ${playlist.owner.displayName ?? playlist.owner.id}`,
  images: playlist.images ?? [],
  page: { to: "/playlist/$playlistId", params: { playlistId: playlist.id } },
})

const albumEntry = ({ album }: SavedAlbum): LibraryEntry => ({
  uri: album.uri,
  kind: "album",
  name: album.name,
  details: `${spotifyItemKinds.album.label} · ${formatArtistNames(album.artists)}`,
  images: album.images,
  page: { to: "/album/$albumId", params: { albumId: album.id } },
})

const artistEntry = (artist: Artist): LibraryEntry => ({
  uri: artist.uri,
  kind: "artist",
  name: artist.name,
  details: spotifyItemKinds.artist.label,
  images: artist.images,
  page: { to: "/artist/$artistId", params: { artistId: artist.id } },
})

const showEntry = ({ show }: SavedShow): LibraryEntry => ({
  uri: show.uri,
  kind: "show",
  name: show.name,
  details: spotifyItemKinds.show.label,
  images: show.images,
  page: { to: "/show/$showId", params: { showId: show.id } },
})

export const loadLibraryEntries = Effect.fn("loadLibraryEntries")(function* (
  loadPlaylists: LibraryPlaylistsLoad,
) {
  const spotify = yield* SpotifyApi
  const library = yield* Effect.all(
    {
      likedSongsCount: spotify.likedSongsCount,
      playlists: loadPlaylists,
      albums: Stream.runCollect(spotify.savedAlbums),
      artists: Stream.runCollect(spotify.followedArtists),
      shows: Stream.runCollect(spotify.savedShows),
    },
    { concurrency: "unbounded" },
  )
  // An entry for zero liked songs would hide the empty-library message.
  const likedSongs = library.likedSongsCount > 0 ? [likedSongsEntry(library.likedSongsCount)] : []
  return [
    ...likedSongs,
    ...library.playlists.map(playlistEntry),
    ...library.albums.map(albumEntry),
    ...library.artists.map(artistEntry),
    ...library.shows.map(showEntry),
  ]
})

// An artist followed since the library loaded leads the Artists section, as
// the newest entry, and an unfollowed one leaves it. A library loaded again
// already holds the change, so the entry is never there twice.
export const withFollowedArtistChanges = (
  entries: ReadonlyArray<LibraryEntry>,
  changes: ReadonlyArray<FollowedArtistChange>,
) => {
  // The same entries as loaded, so the rows they render need not render again.
  if (changes.length === 0) {
    return entries
  }
  const changedUris = new Set(changes.map(({ artist }) => artist.uri))
  return [
    ...changes.flatMap(({ artist, isFollowing }) => (isFollowing ? [artistEntry(artist)] : [])),
    ...entries.filter(({ uri }) => !changedUris.has(uri)),
  ]
}
