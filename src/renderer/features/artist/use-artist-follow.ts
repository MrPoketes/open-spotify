import { useNavigate } from "@tanstack/react-router"
import { Effect } from "effect"
import { use } from "react"
import { attemptNavigation } from "../../lib/attempt-navigation"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { useLoad } from "../../lib/use-load"
import { useShowStatusMessage } from "../../ui/status-message-context"
import { useFollowedArtistChanges } from "../library/followed-artist-changes"
import { loginDestinationFor } from "../login/login-destination"
import { SpotifyApi, type SpotifyApiError } from "../spotify/spotify-api"
import type { Artist } from "../spotify/spotify-artist"

export type ArtistFollow =
  | { readonly status: "loading" }
  // Spotify did not say whether the user follows the artist, so the page
  // offers neither Follow nor Unfollow rather than guess. A lost session goes
  // to login instead.
  | { readonly status: "unknown"; readonly error: SpotifyApiError }
  | { readonly status: "known"; readonly isFollowing: boolean; readonly toggle: () => void }

const loadIsFollowing = Effect.fn("loadIsFollowing")(function* (artistUri: string) {
  const spotify = yield* SpotifyApi
  return yield* spotify.isFollowingArtist(artistUri)
})

const changeFollowing = Effect.fn("changeFollowing")(function* (
  artistUri: string,
  isFollowing: boolean,
) {
  const spotify = yield* SpotifyApi
  yield* isFollowing ? spotify.followArtist(artistUri) : spotify.unfollowArtist(artistUri)
})

// Following shows at once, on the page and in the library, and goes back with
// a message if Spotify rejects it.
export function useArtistFollow(artist: Artist): ArtistFollow {
  const runtime = use(RendererRuntimeContext)
  const navigate = useNavigate()
  const showStatusMessage = useShowStatusMessage()
  const { recordChange } = useFollowedArtistChanges()
  const following = useLoad(
    loadIsFollowing(artist.uri),
    "Could not tell whether the user follows the artist",
  )

  if (following.state.status === "loading") {
    return { status: "loading" }
  }
  if (following.state.status === "failed") {
    return { status: "unknown", error: following.state.error }
  }

  const displayFollowing = (isFollowing: boolean) => {
    following.replace(isFollowing)
    recordChange({ artist, isFollowing })
  }

  const rollBack = Effect.fn("useArtistFollow.rollBack")(function* (
    wasFollowing: boolean,
    error: SpotifyApiError,
  ) {
    yield* Effect.logWarning("Could not change whether the user follows the artist", error)
    yield* Effect.sync(() => displayFollowing(wasFollowing))
    const loginDestination = loginDestinationFor(error)
    if (loginDestination !== null) {
      yield* attemptNavigation(() => navigate(loginDestination))
      return
    }
    const action = wasFollowing ? "unfollow" : "follow"
    yield* Effect.sync(() =>
      showStatusMessage({ text: `Couldn't ${action} ${artist.name}.`, isFailure: true }),
    )
  })

  const isFollowing = following.state.value
  const toggle = () => {
    displayFollowing(!isFollowing)
    runtime.runFork(
      changeFollowing(artist.uri, !isFollowing).pipe(
        Effect.catch((error) => rollBack(isFollowing, error)),
      ),
    )
  }

  return { status: "known", isFollowing, toggle }
}
