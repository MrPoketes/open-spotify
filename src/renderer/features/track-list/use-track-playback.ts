import { useCallback } from "react"
import { useLatestRef } from "../../lib/use-latest-ref"
import { usePlayerCommandFromPage } from "../playback/use-player-command-from-page"
import { usePlayingItemId } from "../playback/use-playing-item-id"
import type { PlaybackStart } from "../spotify/spotify-player-requests"
import type { TrackListEntry } from "./track-row"

// Plays a list's tracks where the list says, and tells which of its rows
// holds the track that the active device plays or has paused.
export function useTrackPlayback(playbackStartAt: (index: number) => PlaybackStart) {
  const playingTrackId = usePlayingItemId()
  const sendCommand = usePlayerCommandFromPage()
  const latest = useLatestRef({ playbackStartAt, sendCommand })

  // Kept stable so memoised rows do not re-render when the list re-renders.
  const play = useCallback(
    (index: number) => {
      latest.current.sendCommand(
        (player) => player.startPlayback(latest.current.playbackStartAt(index)),
        "Couldn't play this track.",
      )
    },
    [latest],
  )

  return {
    isCurrentItem: (entry: TrackListEntry | undefined) =>
      playingTrackId !== null && entry?.trackId === playingTrackId,
    play,
  }
}
