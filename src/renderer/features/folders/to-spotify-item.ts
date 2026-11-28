import type { SpotifyItem } from "../../../shared/folders"

// What a menu or drag source knows about the playlist, artist, album, show, or
// track it belongs to.
export interface FolderItemSource {
  readonly uri: string
  readonly name: string
  readonly images: ReadonlyArray<{ readonly url: string }>
}

// A folder shows its items as cards, so it keeps the widest image, which
// Spotify lists first.
export const toSpotifyItem = ({ uri, name, images }: FolderItemSource): SpotifyItem => ({
  _tag: "SpotifyItem",
  uri,
  name,
  imageUrl: images[0]?.url ?? null,
})
