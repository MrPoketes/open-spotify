import type { SearchType } from "../spotify/spotify-search"

// Spotify's genre filter applies only to artists and tracks.
export const genreFilteredTypes: ReadonlyArray<SearchType> = ["track", "artist"]

export const typesSearchedByName: ReadonlyArray<SearchType> = ["album", "playlist"]

export const genreQuery = (genre: string) => `genre:"${genre}"`

// What to ask Spotify for one kind of result. In a genre, artists and tracks
// are those Spotify files under it; everything else matches the query.
export const searchQueryFor = (query: string, genre: string | undefined, type: SearchType) =>
  genre !== undefined && genreFilteredTypes.includes(type) ? genreQuery(genre) : query
