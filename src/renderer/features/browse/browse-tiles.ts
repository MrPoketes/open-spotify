import type { SearchParams } from "../search/search-params"

export type TileColor = "tile-1" | "tile-2" | "tile-3" | "tile-4" | "tile-5" | "tile-6"

export interface BrowseTile {
  readonly name: string
  readonly tileColor: TileColor
  readonly search: typeof SearchParams.Type
}

// Spotify filters artists and tracks by genre, so a genre tile searches those
// in its genre and albums and playlists by its name.
const genre = (name: string, spotifyGenre: string, tileColor: TileColor): BrowseTile => ({
  name,
  tileColor,
  search: { q: name, genre: spotifyGenre },
})

// Moods are not genres Spotify knows, so a mood tile searches by its name,
// which finds the playlists people named after it.
const mood = (name: string, tileColor: TileColor): BrowseTile => ({
  name,
  tileColor,
  search: { q: name },
})

// Spotify removed its own browse categories for development-mode apps in
// February 2026, so the tiles are ours. Their colors are ordered so that
// neighbours, across and down, differ at most grid widths.
export const genreTiles: ReadonlyArray<BrowseTile> = [
  genre("Pop", "pop", "tile-1"),
  genre("Hip-Hop", "hip-hop", "tile-2"),
  genre("Rock", "rock", "tile-3"),
  genre("Indie", "indie", "tile-4"),
  genre("Electronic", "electronic", "tile-5"),
  genre("R&B", "r&b", "tile-6"),
  genre("Jazz", "jazz", "tile-5"),
  genre("Classical", "classical", "tile-6"),
  genre("Country", "country", "tile-1"),
  genre("Metal", "metal", "tile-2"),
  genre("Folk", "folk", "tile-3"),
  genre("Soul", "soul", "tile-4"),
  genre("Latin", "latin", "tile-3"),
  genre("Blues", "blues", "tile-4"),
  genre("Punk", "punk", "tile-5"),
  genre("Ambient", "ambient", "tile-6"),
]

export const moodTiles: ReadonlyArray<BrowseTile> = [
  mood("Chill", "tile-4"),
  mood("Focus", "tile-5"),
  mood("Workout", "tile-6"),
  mood("Party", "tile-1"),
  mood("Sleep", "tile-2"),
  mood("Romance", "tile-3"),
  mood("Feel Good", "tile-2"),
  mood("Melancholy", "tile-3"),
]
