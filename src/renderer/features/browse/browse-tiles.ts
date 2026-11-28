import type { SearchParams } from "../search/search-params"

// Whole class names, so Tailwind finds them in the source.
type TileBackground =
  "bg-tile-1" | "bg-tile-2" | "bg-tile-3" | "bg-tile-4" | "bg-tile-5" | "bg-tile-6"

export interface BrowseTile {
  readonly name: string
  readonly background: TileBackground
  readonly search: typeof SearchParams.Type
}

// Spotify filters artists and tracks by genre, so a genre tile searches those
// in its genre and albums and playlists by its name.
const genre = (name: string, spotifyGenre: string, background: TileBackground): BrowseTile => ({
  name,
  background,
  search: { q: name, genre: spotifyGenre },
})

// Moods are not genres Spotify knows, so a mood tile searches by its name,
// which finds the playlists people named after it.
const mood = (name: string, background: TileBackground): BrowseTile => ({
  name,
  background,
  search: { q: name },
})

// Spotify removed its own browse categories for development-mode apps in
// February 2026, so the tiles are ours. Their colors are ordered so that
// neighbours, across and down, differ at most grid widths.
export const genreTiles: ReadonlyArray<BrowseTile> = [
  genre("Pop", "pop", "bg-tile-1"),
  genre("Hip-Hop", "hip-hop", "bg-tile-2"),
  genre("Rock", "rock", "bg-tile-3"),
  genre("Indie", "indie", "bg-tile-4"),
  genre("Electronic", "electronic", "bg-tile-5"),
  genre("R&B", "r&b", "bg-tile-6"),
  genre("Jazz", "jazz", "bg-tile-5"),
  genre("Classical", "classical", "bg-tile-6"),
  genre("Country", "country", "bg-tile-1"),
  genre("Metal", "metal", "bg-tile-2"),
  genre("Folk", "folk", "bg-tile-3"),
  genre("Soul", "soul", "bg-tile-4"),
  genre("Latin", "latin", "bg-tile-3"),
  genre("Blues", "blues", "bg-tile-4"),
  genre("Punk", "punk", "bg-tile-5"),
  genre("Ambient", "ambient", "bg-tile-6"),
]

export const moodTiles: ReadonlyArray<BrowseTile> = [
  mood("Chill", "bg-tile-4"),
  mood("Focus", "bg-tile-5"),
  mood("Workout", "bg-tile-6"),
  mood("Party", "bg-tile-1"),
  mood("Sleep", "bg-tile-2"),
  mood("Romance", "bg-tile-3"),
  mood("Feel Good", "bg-tile-2"),
  mood("Melancholy", "bg-tile-3"),
]
