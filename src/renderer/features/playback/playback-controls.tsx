import { Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from "lucide-react"
import { NowPlayingBarAlert } from "./now-playing-bar-alert"
import { PlayerControlButton } from "./player-control-button"
import { SeekBar } from "./seek-bar"
import { useMediaSession } from "./use-media-session"
import { usePlaybackActions } from "./use-playback-actions"
import { usePlaybackShortcuts } from "./use-playback-shortcuts"
import type { PlayerStateOrLoading } from "./use-player-state"

interface PlaybackControlsProps {
  readonly playerState: PlayerStateOrLoading
}

export function PlaybackControls({ playerState }: PlaybackControlsProps) {
  const playback = usePlaybackActions(playerState)
  usePlaybackShortcuts(playback)
  useMediaSession(playerState, playback)
  const { isPlaying, shuffle, repeat, failure } = playback

  // A row wider than the widest bar at the default spacing (@7xl), such as
  // the full-screen view's, stretches the seek bar out.
  return (
    <div className="flex w-32 flex-col items-center gap-1 justify-self-center @sm:w-56 @6xl:w-72 @7xl:w-144">
      <div className="flex items-center gap-3">
        {/* The narrowest bar keeps previous, play, and next; shuffle and
            repeat give way first. */}
        <span className="hidden @sm:contents">
          <PlayerControlButton
            label="Shuffle"
            icon={Shuffle}
            isOn={shuffle}
            unavailableReason={playback.toggleShuffle.unavailableReason}
            onPress={playback.toggleShuffle.run}
          />
        </span>
        <PlayerControlButton
          label="Previous"
          icon={SkipBack}
          unavailableReason={playback.previous.unavailableReason}
          onPress={playback.previous.run}
        />
        <PlayerControlButton
          label={isPlaying ? "Pause" : "Play"}
          icon={isPlaying ? Pause : Play}
          isPrimary
          unavailableReason={playback.playOrPause.unavailableReason}
          onPress={playback.playOrPause.run}
        />
        <PlayerControlButton
          label="Next"
          icon={SkipForward}
          unavailableReason={playback.next.unavailableReason}
          onPress={playback.next.run}
        />
        <span className="hidden @sm:contents">
          <PlayerControlButton
            label={repeat === "track" ? "Repeat one track" : "Repeat"}
            icon={repeat === "track" ? Repeat1 : Repeat}
            isOn={repeat !== "off"}
            unavailableReason={playback.cycleRepeat.unavailableReason}
            onPress={playback.cycleRepeat.run}
          />
        </span>
      </div>
      <SeekBar
        unavailableReason={playback.seek.unavailableReason}
        onSeek={playback.seek.run}
        onSeekBy={playback.seekBy.run}
      />
      {failure !== null && <NowPlayingBarAlert>{failure}</NowPlayingBarAlert>}
    </div>
  )
}
