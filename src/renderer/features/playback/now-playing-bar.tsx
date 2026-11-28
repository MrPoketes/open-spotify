import { ListMusic } from "lucide-react"
import type { RefObject } from "react"
import { ArtworkWash } from "../../ui/artwork-wash"
import { FullScreenButton } from "../full-screen/full-screen-button"
import { DevicePicker } from "./device-picker"
import { NowPlayingSummary } from "./now-playing-summary"
import { playableItemArtwork } from "./playable-item-description"
import { PlaybackControls } from "./playback-controls"
import { PlayerControlButton } from "./player-control-button"
import { playingItem, usePlayerState } from "./use-player-state"
import { VolumeControl } from "./volume-control"

interface NowPlayingBarProps {
  readonly isQueueOpen: boolean
  readonly onQueueToggle: () => void
  readonly queueButtonRef: RefObject<HTMLButtonElement | null>
  // The app shell holds whether the picker is open, because playing from a
  // page with no active device opens it too.
  readonly isDevicePickerOpen: boolean
  readonly onDevicePickerOpenChange: (isOpen: boolean) => void
  readonly onFullScreen: () => void
  readonly fullScreenButtonRef: RefObject<HTMLButtonElement | null>
}

export function NowPlayingBar({
  isQueueOpen,
  onQueueToggle,
  queueButtonRef,
  isDevicePickerOpen,
  onDevicePickerOpenChange,
  onFullScreen,
  fullScreenButtonRef,
}: NowPlayingBarProps) {
  const playerState = usePlayerState()
  const item = playingItem(playerState)

  return (
    // The pill is the container its layout responds to (docs/design.md,
    // Now-playing bar): until it is wide enough to center the playback
    // controls, they sit beside what plays, and a narrow pill leaves out what
    // plays. It is also the positioned box its alerts float above.
    <section
      aria-label="Now playing"
      className="@container h-(--now-playing-bar-height) rounded-pill border border-border bg-surface shadow-overlay over-main-view-bottom now-playing-bar-anchor"
    >
      <ArtworkWash
        placement="nowPlaying"
        sources={item === null ? [] : playableItemArtwork(item)}
      />
      <div className="grid h-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 @sm:gap-4 @sm:px-4 @lg:grid-cols-[minmax(0,1fr)_auto_auto] @lg:pr-6 @6xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className="hidden min-w-0 @lg:block">
          <NowPlayingSummary
            playerState={playerState}
            onChooseDevice={() => onDevicePickerOpenChange(true)}
          />
        </div>
        <PlaybackControls playerState={playerState} />
        <div className="flex min-w-0 items-center justify-end gap-1 @sm:gap-2">
          <PlayerControlButton
            ref={queueButtonRef}
            label="Queue"
            icon={ListMusic}
            isOn={isQueueOpen}
            unavailableReason={null}
            onPress={onQueueToggle}
          />
          <DevicePicker
            playerState={playerState}
            isOpen={isDevicePickerOpen}
            onOpenChange={onDevicePickerOpenChange}
          />
          <VolumeControl playerState={playerState} />
          {/* The narrowest bar leaves it to its shortcut. */}
          <span className="hidden @sm:contents">
            <FullScreenButton
              ref={fullScreenButtonRef}
              isFullScreen={false}
              onPress={onFullScreen}
            />
          </span>
        </div>
      </div>
    </section>
  )
}
