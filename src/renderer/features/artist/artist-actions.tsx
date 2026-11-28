import { Navigate } from "@tanstack/react-router"
import { Effect } from "effect"
import { Shuffle } from "lucide-react"
import { Button } from "../../ui/button"
import { IconButton } from "../../ui/icon-button"
import { Skeleton } from "../../ui/skeleton"
import { loginDestinationFor } from "../login/login-destination"
import { ContextPlayButton } from "../playback/context-play-button"
import { usePlayerCommandFromPage } from "../playback/use-player-command-from-page"
import type { Artist } from "../spotify/spotify-artist"
import type { ArtistFollow } from "./use-artist-follow"

// Shuffle goes on before playback starts, so the first track is already a
// shuffled pick rather than the artist's first.
function ShufflePlayButton({ artist }: { readonly artist: Artist }) {
  const sendCommand = usePlayerCommandFromPage()
  return (
    <IconButton
      label={`Shuffle play ${artist.name}`}
      icon={Shuffle}
      onClick={() =>
        sendCommand(
          (player) =>
            player
              .setShuffle(true)
              .pipe(Effect.andThen(player.startPlayback({ contextUri: artist.uri }))),
          `Couldn't play ${artist.name}.`,
        )
      }
    />
  )
}

// The label says the state, so it never relies on color. While Spotify has
// not said whether the user follows the artist, a skeleton holds its place.
function FollowButton({ follow }: { readonly follow: ArtistFollow }) {
  if (follow.status === "loading") {
    return <Skeleton className="h-9 w-24" />
  }
  if (follow.status === "unknown") {
    const loginDestination = loginDestinationFor(follow.error)
    return loginDestination === null ? null : <Navigate {...loginDestination} />
  }
  return (
    <Button variant="outline" onClick={follow.toggle}>
      {follow.isFollowing ? "Following" : "Follow"}
    </Button>
  )
}

interface ArtistActionsProps {
  readonly artist: Artist
  readonly follow: ArtistFollow
}

export function ArtistActions({ artist, follow }: ArtistActionsProps) {
  return (
    <>
      <ContextPlayButton contextUri={artist.uri} contextName={artist.name} />
      <ShufflePlayButton artist={artist} />
      <FollowButton follow={follow} />
    </>
  )
}
