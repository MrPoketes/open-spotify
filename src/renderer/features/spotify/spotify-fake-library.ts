import type { HttpClientRequest } from "effect/http"
import { spotifyErrorBody } from "./spotify-fake-error-body"
import type { FakeResponse } from "./spotify-fake-response"
import { fakeFollowedArtists } from "./spotify-fixtures"

// The page size Spotify uses for followed artists when a request has no limit
// parameter.
const defaultFollowedArtistsLimit = 20

// Spotify takes at most this many URIs in one library request.
const libraryUriLimit = 40

const urlWithCursor = (url: URL, cursor: string) => {
  const nextUrl = new URL(url)
  nextUrl.searchParams.set("after", cursor)
  return nextUrl.href
}

// Followed artists are paged by cursor: `after` is the id of the last artist
// on the previous page.
const cursorPageOf = (artists: typeof fakeFollowedArtists, url: URL) => {
  const limit = Number(url.searchParams.get("limit") ?? defaultFollowedArtistsLimit)
  const after = url.searchParams.get("after")
  const start = artists.findIndex(({ id }) => id === after) + 1
  const items = artists.slice(start, start + limit)
  const nextCursor = start + limit < artists.length ? (items.at(-1)?.id ?? null) : null
  return {
    href: url.href,
    items,
    limit,
    total: artists.length,
    next: nextCursor === null ? null : urlWithCursor(url, nextCursor),
    cursors: { after: nextCursor, before: null },
  }
}

const requestedUris = (url: URL) => (url.searchParams.get("uris") ?? "").split(",")

// The user's followed artists, which start as every fixture artist. Like
// Spotify since February 2026, following and unfollowing go through the
// library endpoints with the URIs in the query, and the fake keeps the change,
// so the followed artists and the library check reflect it afterwards. The
// fake library holds nothing but artists.
export const fakeLibrary = () => {
  const followedUris = new Set(fakeFollowedArtists.map(({ uri }) => uri))

  const changeLibrary = (method: string, uris: ReadonlyArray<string>): FakeResponse => {
    if (uris.length > libraryUriLimit || !uris.every((uri) => uri.startsWith("spotify:"))) {
      return [400, spotifyErrorBody(400, "Invalid uris")]
    }
    for (const uri of uris) {
      if (method === "PUT") followedUris.add(uri)
      else followedUris.delete(uri)
    }
    return [200, undefined]
  }

  return (request: HttpClientRequest.HttpClientRequest, url: URL): FakeResponse | undefined => {
    if (url.pathname === "/v1/me/following") {
      const followed = fakeFollowedArtists.filter(({ uri }) => followedUris.has(uri))
      return [200, { artists: cursorPageOf(followed, url) }]
    }
    if (url.pathname === "/v1/me/library/contains") {
      return [200, requestedUris(url).map((uri) => followedUris.has(uri))]
    }
    if (url.pathname === "/v1/me/library" && ["PUT", "DELETE"].includes(request.method)) {
      return changeLibrary(request.method, requestedUris(url))
    }
    return undefined
  }
}
