import { Schema } from "effect"

// A genre, set by a Browse tile, narrows the search to it (see search-query.ts).
export const SearchParams = Schema.Struct({
  q: Schema.optional(Schema.String),
  genre: Schema.optional(Schema.String),
})
