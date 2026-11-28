import { Schema } from "effect"

// A genre, set by a Browse tile, finds the artists and tracks Spotify files
// under it instead of those that match the query.
export const SearchParams = Schema.Struct({
  q: Schema.optional(Schema.String),
  genre: Schema.optional(Schema.String),
})
