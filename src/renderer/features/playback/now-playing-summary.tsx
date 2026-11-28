import { Navigate } from "@tanstack/react-router"
import { Button } from "../../ui/button"
import { loginDestinationFor } from "../login/login-destination"
import type { SpotifyAccessDenied, SpotifyApiError } from "../spotify/spotify-api"
import { SpotifyDashboardLink } from "../spotify/spotify-dashboard-link"
import { spotifyErrorDetail } from "../spotify/spotify-error-detail"
import { NowPlayingItemSummary } from "./now-playing-item-summary"
import type { PlayerStateOrLoading } from "./use-player-state"

function UnreachableAccessDenied({ error }: { readonly error: SpotifyAccessDenied }) {
  const detail = spotifyErrorDetail(error)
  const heading =
    error.denial === "userNotRegistered"
      ? "Account not added under User Management."
      : "Spotify Premium is required."
  return (
    <div role="alert" className="flex min-w-0 flex-col">
      <p className="truncate text-sm">
        {heading} <SpotifyDashboardLink />
      </p>
      <p className="truncate text-xs text-muted" title={detail}>
        {detail}
      </p>
    </div>
  )
}

function UnreachableSummary({ error }: { readonly error: SpotifyApiError }) {
  const destination = loginDestinationFor(error)
  if (destination !== null) {
    return <Navigate {...destination} />
  }
  if (error._tag === "SpotifyAccessDenied") {
    return <UnreachableAccessDenied error={error} />
  }
  const detail = spotifyErrorDetail(error)
  return (
    <div className="flex min-w-0 flex-col">
      <p className="text-sm text-muted">Can&apos;t reach Spotify right now.</p>
      <p className="truncate text-xs text-muted" title={detail}>
        {detail}
      </p>
    </div>
  )
}

interface NowPlayingSummaryProps {
  readonly playerState: PlayerStateOrLoading
  readonly onChooseDevice: () => void
}

export function NowPlayingSummary({ playerState, onChooseDevice }: NowPlayingSummaryProps) {
  if (playerState.status === "loading") {
    return null
  }

  if (playerState.status === "unreachable") {
    return <UnreachableSummary error={playerState.error} />
  }

  if (playerState.status === "noActiveDevice") {
    return (
      <div className="flex min-w-0 items-center gap-4">
        {/* A narrow bar keeps only the button; the device picker says the same. */}
        <div className="hidden min-w-0 flex-col @3xl:flex">
          <p className="truncate text-sm font-semibold">No device is playing</p>
          <p className="truncate text-xs text-muted">
            Audio plays in the Spotify app or on another device.
          </p>
        </div>
        <div className="shrink-0">
          <Button onClick={onChooseDevice}>Choose a device</Button>
        </div>
      </div>
    )
  }

  const { item } = playerState.playback
  if (item === null) {
    return <p className="text-sm text-muted">Nothing is playing</p>
  }

  return <NowPlayingItemSummary item={item} />
}
