import { Volume2, VolumeX } from "lucide-react"
import { clamp } from "../../lib/clamp"
import { Slider } from "../../ui/slider"
import { NowPlayingBarAlert } from "./now-playing-bar-alert"
import { PlayerControlButton } from "./player-control-button"
import { usePlaybackShortcut } from "./use-playback-shortcut"
import type { PlayerStateOrLoading } from "./use-player-state"
import { useVolumeControl } from "./use-volume-control"

const shortcutStepPercent = 10

interface VolumeControlProps {
  readonly playerState: PlayerStateOrLoading
}

// Like the playback controls, an unavailable slider is aria-disabled rather
// than disabled, so it stays focusable and its title says why.
export function VolumeControl({ playerState }: VolumeControlProps) {
  const volumeControl = useVolumeControl(playerState)
  const { volume, isMuted, unavailableReason, failure } = volumeControl

  // The slider shows each step at once and sends the volume once the presses
  // stop, so quick presses and a held key add up to one request. At 0 or 100
  // there is nothing to send.
  const volumeShortcut = (stepPercent: number) => ({
    unavailableReason,
    run: () => {
      const targetVolume = clamp(volume + stepPercent, 0, 100)
      if (targetVolume !== volume) {
        volumeControl.changeVolume(targetVolume)
      }
    },
  })
  usePlaybackShortcut("volumeUp", volumeShortcut(shortcutStepPercent))
  usePlaybackShortcut("volumeDown", volumeShortcut(-shortcutStepPercent))

  return (
    <div className="flex shrink-0 items-center gap-1">
      <PlayerControlButton
        label={isMuted ? "Unmute" : "Mute"}
        icon={isMuted ? VolumeX : Volume2}
        unavailableReason={unavailableReason}
        onPress={volumeControl.toggleMute}
      />
      {/* A narrow bar keeps only Mute; the volume keys still work. */}
      <div className="hidden w-16 @lg:flex @4xl:w-24">
        <Slider
          label="Volume"
          valueText={`${volume}%`}
          unavailableReason={unavailableReason}
          max={100}
          step={1}
          value={volume}
          onValueChange={volumeControl.changeVolume}
        />
      </div>
      {failure !== null && <NowPlayingBarAlert>{failure}</NowPlayingBarAlert>}
    </div>
  )
}
