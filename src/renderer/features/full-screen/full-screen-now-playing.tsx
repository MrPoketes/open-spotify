import { useEffect, useRef, type RefObject } from "react"
import { Artwork } from "../../ui/artwork"
import { DevicePicker } from "../playback/device-picker"
import { NowPlayingSummary } from "../playback/now-playing-summary"
import {
  playableItemArtwork,
  playableItemByline,
  playableItemSummaryArtwork,
} from "../playback/playable-item-description"
import { PlaybackControls } from "../playback/playback-controls"
import { playingItem, usePlayerState } from "../playback/use-player-state"
import { VolumeControl } from "../playback/volume-control"
import type { PlayableItem } from "../spotify/spotify-playable-item"
import { FullScreenButton } from "./full-screen-button"
import { useArtworkBackground } from "./use-artwork-background"
import { usePointerIdle } from "./use-pointer-idle"

interface LeaveOnEscapeOptions {
  readonly viewRef: RefObject<HTMLElement | null>
  readonly isDevicePickerOpen: boolean
  readonly onLeave: () => void
}

// Escape closes an open device picker alone, as it closes the innermost thing
// everywhere. A tooltip it closes on the way does not count: Escape closes it
// and the view around it with one press.
function useLeaveOnEscape({ viewRef, isDevicePickerOpen, onLeave }: LeaveOnEscapeOptions) {
  useEffect(() => {
    if (isDevicePickerOpen) {
      return undefined
    }
    const leaveOnEscape = (event: KeyboardEvent) => {
      const isInView =
        event.target instanceof Node && viewRef.current?.contains(event.target) === true
      if (event.key === "Escape" && isInView) {
        event.preventDefault()
        onLeave()
      }
    }
    window.addEventListener("keydown", leaveOnEscape)
    return () => window.removeEventListener("keydown", leaveOnEscape)
  }, [viewRef, isDevicePickerOpen, onLeave])
}

function PlayingItemHeading({ item }: { readonly item: PlayableItem }) {
  return (
    <div className="min-w-0">
      <h2 className="line-clamp-2 font-display text-5xl font-bold tracking-tight text-balance">
        {item.name}
      </h2>
      <p className="mt-2 truncate text-xl text-muted">{playableItemByline(item)}</p>
    </div>
  )
}

interface FullScreenNowPlayingProps {
  readonly onLeave: () => void
  readonly isDevicePickerOpen: boolean
  readonly onDevicePickerOpenChange: (isOpen: boolean) => void
}

// The playing item's artwork, title, and controls over the whole screen, on a
// color read from the artwork (docs/design.md, Full-screen now playing).
export function FullScreenNowPlaying({
  onLeave,
  isDevicePickerOpen,
  onDevicePickerOpenChange,
}: FullScreenNowPlayingProps) {
  const playerState = usePlayerState()
  const item = playingItem(playerState)
  const artwork = item === null ? [] : playableItemArtwork(item)
  // Spotify lists the smallest image last, and one color reads the same from
  // any size.
  const background = useArtworkBackground(artwork.at(-1)?.url)
  const isPointerIdle = usePointerIdle()
  const viewRef = useRef<HTMLElement>(null)
  useLeaveOnEscape({ viewRef, isDevicePickerOpen, onLeave })

  // Focus moves into the view, which covers everything else.
  useEffect(() => viewRef.current?.focus(), [])

  return (
    <section
      ref={viewRef}
      aria-label="Now playing, full screen"
      tabIndex={-1}
      data-idle={isPointerIdle ? "" : undefined}
      style={background === null ? undefined : { backgroundColor: background }}
      className="fixed inset-0 z-20 flex flex-col gap-8 bg-surface p-8 transition-colors duration-1000 ease-out hide-controls-when-idle"
    >
      <header className="flex items-start justify-between gap-8 full-screen-heading-transition">
        <div className="@container min-w-0 flex-1">
          {item === null ? (
            <NowPlayingSummary
              playerState={playerState}
              onChooseDevice={() => onDevicePickerOpenChange(true)}
            />
          ) : (
            <PlayingItemHeading item={item} />
          )}
        </div>
        <div data-hides-when-idle>
          <FullScreenButton isFullScreen onPress={onLeave} />
        </div>
      </header>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className="aspect-square h-full max-w-full">
          {item !== null && (
            <Artwork
              sources={artwork}
              size="fill"
              className="rounded-medium shadow-raised now-playing-artwork-transition"
              placeholderIcon={playableItemSummaryArtwork(item).placeholderIcon}
            />
          )}
        </div>
      </div>
      {/* Laid out like the widest now-playing bar, with nothing on the left. */}
      <div
        data-hides-when-idle
        className="@container relative grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 now-playing-bar-anchor full-screen-controls-transition"
      >
        <div />
        <PlaybackControls playerState={playerState} />
        <div className="flex min-w-0 items-center justify-end gap-2">
          <DevicePicker
            playerState={playerState}
            isOpen={isDevicePickerOpen}
            onOpenChange={onDevicePickerOpenChange}
          />
          <VolumeControl playerState={playerState} />
        </div>
      </div>
    </section>
  )
}
