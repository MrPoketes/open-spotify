import type { SearchParams } from "../search/search-params"

export interface BrowseTile {
  readonly name: string
  readonly search: typeof SearchParams.Type
}

// A genre tile carries the Spotify genre its search filters by (see
// search-query.ts).
const genre = (name: string, spotifyGenre: string): BrowseTile => ({
  name,
  search: { q: name, genre: spotifyGenre },
})

// Moods are not genres Spotify knows, so a mood tile searches by its name,
// which finds the playlists people named after it.
const mood = (name: string): BrowseTile => ({
  name,
  search: { q: name },
})

// Spotify removed its own browse categories for development-mode apps in
// February 2026, so the tiles are ours.
export const genreTiles: ReadonlyArray<BrowseTile> = [
  genre("Pop", "pop"),
  genre("Hip-Hop", "hip-hop"),
  genre("Rock", "rock"),
  genre("Indie", "indie"),
  genre("Electronic", "electronic"),
  genre("R&B", "r&b"),
  genre("Jazz", "jazz"),
  genre("Classical", "classical"),
  genre("Country", "country"),
  genre("Metal", "metal"),
  genre("Folk", "folk"),
  genre("Soul", "soul"),
  genre("Latin", "latin"),
  genre("Blues", "blues"),
  genre("Punk", "punk"),
  genre("Ambient", "ambient"),
]

export const moodTiles: ReadonlyArray<BrowseTile> = [
  mood("Chill"),
  mood("Focus"),
  mood("Workout"),
  mood("Party"),
  mood("Sleep"),
  mood("Romance"),
  mood("Feel Good"),
  mood("Melancholy"),
]
