import { assert, describe, it, layer } from "@effect/vitest"
import { Effect, Fiber, Stream } from "effect"
import { TestClock } from "effect/testing"
import { offlineSpotifyClient, scriptedSpotify, spotifyApiUsing } from "./scripted-spotify-api"
import { SpotifyApi } from "./spotify-api"
import { spotifyApiFake } from "./spotify-api-fake"
import { spotifyErrorBody } from "./spotify-fake-error-body"
import {
  fakeCurrentUser,
  fakeEpisode,
  fakeFollowedArtists,
  fakeLikedSongs,
  fakePlaylists,
  fakeSavedAlbums,
  fakeSavedShows,
} from "./spotify-fixtures"

layer(spotifyApiFake)("spotifyApiFake", (test) => {
  test.effect("decodes the current user and every fixture playlist", () =>
    Effect.gen(function* () {
      const spotify = yield* SpotifyApi

      const user = yield* spotify.getCurrentUser
      const playlists = yield* Stream.runCollect(spotify.currentUserPlaylists)
      const fullPlaylists = yield* Effect.forEach(playlists, ({ id }) => spotify.getPlaylist(id))

      assert.strictEqual(user.displayName, "Mira Kaelin")
      assert.deepStrictEqual(
        fullPlaylists.map(({ name }) => name),
        fakePlaylists.map(({ name }) => name),
      )
      assert.deepStrictEqual(
        playlists.map(({ items }) => items?.total),
        fakePlaylists.map(({ entries }) => entries.length),
      )
    }),
  )

  // There are more followed artists than fit on one page, and Spotify pages
  // them by cursor instead of by offset.
  test.effect("decodes every page of the user's saved and followed collections", () =>
    Effect.gen(function* () {
      const spotify = yield* SpotifyApi

      const albums = yield* Stream.runCollect(spotify.savedAlbums)
      const artists = yield* Stream.runCollect(spotify.followedArtists)
      const shows = yield* Stream.runCollect(spotify.savedShows)
      const likedSongsCount = yield* spotify.likedSongsCount

      assert.deepStrictEqual(
        albums.map(({ album }) => album.name),
        fakeSavedAlbums.map(({ album }) => album.name),
      )
      assert.deepStrictEqual(
        artists.map(({ name }) => name),
        fakeFollowedArtists.map(({ name }) => name),
      )
      assert.deepStrictEqual(
        shows.map(({ show }) => show.name),
        fakeSavedShows.map(({ show }) => show.name),
      )
      assert.strictEqual(likedSongsCount, fakeLikedSongs.length)
    }),
  )

  test.effect("fetches the page of a playlist's items that starts at the given offset", () =>
    Effect.gen(function* () {
      const spotify = yield* SpotifyApi

      const page = yield* spotify.getPlaylistItemsPage("fake-playlist-late-night-drive", 100)

      assert.strictEqual(page.total, 120)
      assert.deepStrictEqual(
        page.items.map(({ item }) => item?.id),
        Array.from({ length: 20 }, (_, index) => `fake-track-${100 + index}`),
      )
    }),
  )

  test.effect("fetches the page of liked songs that starts at the given offset", () =>
    Effect.gen(function* () {
      const spotify = yield* SpotifyApi

      const page = yield* spotify.getLikedSongsPage(4950)

      assert.strictEqual(page.total, fakeLikedSongs.length)
      assert.deepStrictEqual(
        page.items.map(({ track }) => track.id),
        fakeLikedSongs.slice(4950).map(({ track }) => track.id),
      )
      assert.instanceOf(page.items[0]?.addedAt, Date)
    }),
  )

  // A single local file, podcast episode, or removed track must not make a
  // whole playlist fail to load.
  test.effect("decodes local files, episodes, and removed tracks in a playlist", () =>
    Effect.gen(function* () {
      const spotify = yield* SpotifyApi

      const { items } = yield* spotify.getPlaylistItemsPage("fake-playlist-morning-coffee", 0)
      const playlist = yield* spotify.getPlaylist("fake-playlist-morning-coffee")
      const [localFile, episode, removedTrack] = items.slice(-3)

      assert.strictEqual(localFile?.isLocal, true)
      assert.strictEqual(localFile?.item?.id, null)
      assert.strictEqual(episode?.item?.type, "episode")
      assert.strictEqual(removedTrack?.item, null)
      assert.deepStrictEqual(playlist.items?.items, items)
    }),
  )

  test.effect("pages through a show's episodes, keeping unserved episodes as null", () =>
    Effect.gen(function* () {
      const spotify = yield* SpotifyApi

      const show = yield* spotify.getShow("fake-show-slow-science")
      const firstPage = yield* spotify.getShowEpisodePage("fake-show-slow-science", 0)
      const lastPage = yield* spotify.getShowEpisodePage("fake-show-slow-science", 50)

      assert.strictEqual(show.name, "Slow Science")
      assert.strictEqual(firstPage.items.length, 50)
      assert.isNotNull(firstPage.next)
      assert.strictEqual(lastPage.items[0]?.id, "fake-show-slow-science-episode-50")
      assert.isNull(lastPage.items[5])
      assert.isNull(lastPage.next)
    }),
  )

  test.effect("fails with a 403 SpotifyResponseError for items of a followed playlist", () =>
    Effect.gen(function* () {
      const spotify = yield* SpotifyApi

      const error = yield* Effect.flip(spotify.getPlaylistItemsPage("fake-playlist-indie-finds", 0))

      assert.strictEqual(error._tag, "SpotifyResponseError")
      assert.include(error, { status: 403, message: "Forbidden" })
    }),
  )
})

// Spotify replaced its follow endpoints with the library ones in February
// 2026, and the library's Artists section reads the followed artists back.
describe("following an artist", () => {
  it.effect("unfollows and follows again through the library endpoints", () =>
    Effect.gen(function* () {
      const spotify = yield* SpotifyApi
      const followedArtistUris = Stream.runCollect(spotify.followedArtists).pipe(
        Effect.map((artists) => artists.map(({ uri }) => uri)),
      )
      const artistUri = "spotify:artist:fake-artist-0"

      yield* spotify.unfollowArtist(artistUri)
      const isFollowingAfterUnfollow = yield* spotify.isFollowingArtist(artistUri)
      const followedAfterUnfollow = yield* followedArtistUris
      yield* spotify.followArtist(artistUri)

      assert.isFalse(isFollowingAfterUnfollow)
      assert.notInclude(followedAfterUnfollow, artistUri)
      assert.isTrue(yield* spotify.isFollowingArtist(artistUri))
      assert.include(yield* followedArtistUris, artistUri)
    }).pipe(Effect.provide(spotifyApiFake)),
  )
})

describe("SpotifyApi responses", () => {
  it.effect("retries a 429 response once the Retry-After delay has passed", () => {
    const spotify = scriptedSpotify([
      {
        status: 429,
        body: JSON.stringify(spotifyErrorBody(429, "API rate limit exceeded")),
        headers: { "retry-after": "5" },
      },
      { status: 200, body: JSON.stringify(fakeCurrentUser) },
    ])
    return Effect.gen(function* () {
      const api = yield* SpotifyApi

      const request = yield* Effect.forkChild(api.getCurrentUser)
      yield* TestClock.adjust("4 seconds")
      const requestsBeforeDelay = spotify.requestCount()
      yield* TestClock.adjust("1 second")
      const user = yield* Fiber.join(request)

      assert.strictEqual(requestsBeforeDelay, 1)
      assert.strictEqual(spotify.requestCount(), 2)
      assert.strictEqual(user.id, fakeCurrentUser.id)
    }).pipe(Effect.provide(spotify.layer))
  })

  it.effect("fails with SessionExpired on 401", () => {
    const spotify = scriptedSpotify([
      { status: 401, body: JSON.stringify(spotifyErrorBody(401, "The access token expired")) },
    ])
    return Effect.gen(function* () {
      const api = yield* SpotifyApi

      const error = yield* Effect.flip(api.getCurrentUser)

      assert.strictEqual(error._tag, "SessionExpired")
    }).pipe(Effect.provide(spotify.layer))
  })

  // Spotify has deprecated genres, and the artist page must still open once
  // it stops sending them.
  it.effect("decodes an artist whose response has no genres", () => {
    const artistWithoutGenres = { id: "fake-artist", name: "Fake Artist", images: [], uri: "" }
    const spotify = scriptedSpotify([{ status: 200, body: JSON.stringify(artistWithoutGenres) }])
    return Effect.gen(function* () {
      const api = yield* SpotifyApi

      const artist = yield* api.getArtist("fake-artist")

      assert.deepStrictEqual(artist.genres, [])
    }).pipe(Effect.provide(spotify.layer))
  })

  it.effect("fails with SpotifyDecodeError when a response does not match the schema", () => {
    const spotify = scriptedSpotify([
      { status: 200, body: JSON.stringify({ id: 42, images: "none" }) },
    ])
    return Effect.gen(function* () {
      const api = yield* SpotifyApi

      const error = yield* Effect.flip(api.getCurrentUser)

      assert.strictEqual(error._tag, "SpotifyDecodeError")
    }).pipe(Effect.provide(spotify.layer))
  })

  // A malformed date would otherwise reach the track list and throw while it
  // renders, taking the whole page down instead of offering Retry.
  it.effect("fails with SpotifyDecodeError when a playlist item's added date is malformed", () => {
    const itemWithBadDate = { added_at: "not a date", is_local: false, item: null }
    const spotify = scriptedSpotify([
      {
        status: 200,
        body: JSON.stringify({ items: [itemWithBadDate], next: null, total: 1 }),
      },
    ])
    return Effect.gen(function* () {
      const api = yield* SpotifyApi

      const error = yield* Effect.flip(api.getPlaylistItemsPage("fake-playlist", 0))

      assert.strictEqual(error._tag, "SpotifyDecodeError")
    }).pipe(Effect.provide(spotify.layer))
  })

  it.effect("fails with SpotifyDecodeError when an episode's release date is malformed", () => {
    const episodeWithBadDate = { ...fakeEpisode, release_date: "not a date" }
    const spotify = scriptedSpotify([
      {
        status: 200,
        body: JSON.stringify({ items: [episodeWithBadDate], next: null, total: 1 }),
      },
    ])
    return Effect.gen(function* () {
      const api = yield* SpotifyApi

      const error = yield* Effect.flip(api.getShowEpisodePage("fake-show", 0))

      assert.strictEqual(error._tag, "SpotifyDecodeError")
    }).pipe(Effect.provide(spotify.layer))
  })

  // Proxies and outages answer with HTML instead of Spotify's error object.
  it.effect("falls back to a generic message when an error body is not Spotify's", () => {
    const spotify = scriptedSpotify([{ status: 404, body: "<html>Not Found</html>" }])
    return Effect.gen(function* () {
      const api = yield* SpotifyApi

      const error = yield* Effect.flip(api.getCurrentUser)

      assert.strictEqual(error._tag, "SpotifyResponseError")
      assert.include(error, { status: 404, message: "Spotify responded with HTTP 404" })
    }).pipe(Effect.provide(spotify.layer))
  })

  it.effect("fails with SpotifyRequestError when Spotify cannot be reached", () =>
    Effect.gen(function* () {
      const api = yield* SpotifyApi

      const error = yield* Effect.flip(api.getCurrentUser)

      assert.strictEqual(error._tag, "SpotifyRequestError")
    }).pipe(Effect.provide(spotifyApiUsing(offlineSpotifyClient))),
  )
})
