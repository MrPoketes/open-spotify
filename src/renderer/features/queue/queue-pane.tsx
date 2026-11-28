import { Navigate } from "@tanstack/react-router"
import { Volume2, X } from "lucide-react"
import { memo, use, useId, useState, type ReactNode, type RefObject } from "react"
import {
  defaultRightPaneWidth,
  maximumRightPaneWidth,
  minimumRightPaneWidth,
} from "../../../shared/right-pane-width"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { saveSetting } from "../../lib/saved-setting"
import { useStreamValue } from "../../lib/use-stream-value"
import { creditsLabelClassName } from "../../ui/credits-label-class-name"
import { IconButton } from "../../ui/icon-button"
import { LoadingMessage } from "../../ui/loading-message"
import { PaneDivider } from "../../ui/pane-divider"
import { loginDestinationFor } from "../login/login-destination"
import { PlayableItemSummary } from "../playback/playable-item-summary"
import { spotifyErrorDetail } from "../spotify/spotify-error-detail"
import { SpotifyAccessDeniedNotice, SpotifyLoadFailure } from "../spotify/spotify-load-failure"
import type { PlayerQueue } from "../spotify/spotify-player-queue"
import { makeQueueContents } from "./queue-contents"
import { QueuePosition } from "./queue-position"
import { UpNextList } from "./up-next-list"
import { useQueuePaneSlide, type QueuePaneSlide } from "./use-queue-pane-slide"

interface QueuePaneProps {
  readonly ref: RefObject<HTMLElement | null>
  readonly isOpen: boolean
  readonly savedWidth: number
  readonly onClose: () => void
}

// The pane slides in from the right edge of its slot as the slot widens,
// and the main view narrows with it (the utilities in app.css). Once the
// pane is open its slot is as wide as the pane, so dragging the divider is
// not animated. The slot is a flex item, which is never narrower than its
// contents unless it has `min-w-0`, so without it the slot would hold the
// pane's full width.
const slotClassName = (slide: QueuePaneSlide) => {
  if (slide === "open") return ""
  if (slide === "closing") return "pane-resizing queue-pane-sliding w-0 opacity-0"
  return "pane-resizing queue-pane-sliding"
}

// The width lives here, not in the shell, so that resizing re-renders only
// the pane. The pane stays mounted while closed so that opening it again
// keeps the width the user chose.
export function QueuePane({ ref, isOpen, savedWidth, onClose }: QueuePaneProps) {
  const runtime = use(RendererRuntimeContext)
  const [width, setWidth] = useState(savedWidth)
  const headingId = useId()
  const { slide, finishSlide } = useQueuePaneSlide(isOpen)

  if (slide === "closed") {
    return null
  }
  // Tab never moves into a pane that is going away.
  const isClosing = slide === "closing"
  return (
    <div
      className={`flex min-w-0 shrink-0 justify-end ${slotClassName(slide)}`}
      onTransitionEnd={finishSlide}
    >
      <PaneDivider
        label="Resize queue"
        paneSide="right"
        paneWidth={width}
        minimumWidth={minimumRightPaneWidth}
        maximumWidth={maximumRightPaneWidth}
        defaultWidth={defaultRightPaneWidth}
        onResize={setWidth}
        onResizeEnd={(newWidth) => runtime.runFork(saveSetting("rightPaneWidth", newWidth))}
        inert={isClosing}
      />
      <aside
        ref={ref}
        inert={isClosing}
        aria-labelledby={headingId}
        tabIndex={-1}
        style={{ width }}
        className="flex shrink-0 flex-col overflow-hidden rounded-large bg-surface shadow-raised"
      >
        <div className="flex h-14 shrink-0 items-center justify-between px-4">
          <h2 id={headingId} className="font-display text-xl font-bold">
            Queue
          </h2>
          <IconButton label="Close queue" icon={X} onClick={onClose} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          <QueueBody />
        </div>
      </aside>
    </div>
  )
}

// Dragging the divider changes the width on every pointer move, and
// re-rendering the whole queue each time made dragging slow.
const QueueBody = memo(function QueueBody() {
  const [contentsStream, setContentsStream] = useState(makeQueueContents)
  const contents = useStreamValue(contentsStream, { status: "loading" } as const)

  if (contents.status === "loading") {
    return (
      <div className="px-2">
        <LoadingMessage>Loading the queue…</LoadingMessage>
      </div>
    )
  }
  if (contents.status === "failed") {
    return (
      <div className="px-2">
        <SpotifyLoadFailure
          error={contents.error}
          message="The queue didn't load."
          onRetry={() => setContentsStream(makeQueueContents())}
        />
      </div>
    )
  }
  if (contents.status === "unreachable") {
    const destination = loginDestinationFor(contents.error)
    if (destination !== null) {
      return <Navigate {...destination} />
    }
    if (contents.error._tag === "SpotifyAccessDenied") {
      return (
        <div className="px-2">
          <SpotifyAccessDeniedNotice error={contents.error} message="The queue didn't load." />
        </div>
      )
    }
    return (
      <QueueMessage title="Can't reach Spotify right now.">
        {spotifyErrorDetail(contents.error)}
      </QueueMessage>
    )
  }
  if (contents.status === "noActiveDevice") {
    return (
      <QueueMessage title="No device is playing">
        Choose a device in the now-playing bar to see what plays next.
      </QueueMessage>
    )
  }
  return <QueueSections queue={contents.queue} />
})

function QueueSections({ queue: { currentlyPlaying, upNext } }: { readonly queue: PlayerQueue }) {
  if (currentlyPlaying === null && upNext.length === 0) {
    return (
      <QueueMessage title="Your queue is empty">
        Play something in Spotify, and what plays next shows up here.
      </QueueMessage>
    )
  }
  return (
    <div className="flex flex-col gap-6">
      {currentlyPlaying !== null && (
        <QueueSection heading="Now playing">
          <div className="flex items-center gap-3 px-2 py-1">
            <QueuePosition>
              <Volume2 aria-hidden size={16} className="text-accent" />
            </QueuePosition>
            <PlayableItemSummary item={currentlyPlaying} isPlaying />
          </div>
        </QueueSection>
      )}
      <QueueSection heading="Next up">
        <UpNextList items={upNext} />
      </QueueSection>
    </div>
  )
}

interface QueueSectionProps {
  readonly heading: string
  readonly children: ReactNode
}

function QueueSection({ heading, children }: QueueSectionProps) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3 id={headingId} className={`px-2 ${creditsLabelClassName}`}>
        {heading}
      </h3>
      {children}
    </section>
  )
}

interface QueueMessageProps {
  readonly title: string
  readonly children?: ReactNode
}

function QueueMessage({ title, children }: QueueMessageProps) {
  return (
    <div className="flex flex-col gap-1 px-2 text-sm">
      <p className="font-semibold">{title}</p>
      {children !== undefined && <p className="text-muted">{children}</p>}
    </div>
  )
}
