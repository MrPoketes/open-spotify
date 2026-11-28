import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"
import { useCallback, useState, type ReactNode } from "react"
import type { TrackListDensity } from "../../../shared/track-list-density"
import { StatusMessageProvider } from "../../ui/status-message-provider"
import { TileArtworkSearchProvider } from "../browse/tile-artwork-search-provider"
import { FoldersProvider } from "../folders/folders-provider"
import { FullScreenNowPlaying } from "../full-screen/full-screen-now-playing"
import { useFullScreen } from "../full-screen/use-full-screen"
import { FollowedArtistChangesProvider } from "../library/followed-artist-changes-provider"
import { LibraryPlaylistsProvider } from "../library/library-playlists-provider"
import { NowPlayingBar } from "../playback/now-playing-bar"
import { OpenDevicePickerContext } from "../playback/open-device-picker-context"
import { QueuePane } from "../queue/queue-pane"
import { useQueuePane } from "../queue/use-queue-pane"
import { IsMacContext } from "../shortcuts/is-mac-context"
import { ShortcutsDialog } from "../shortcuts/shortcuts-dialog"
import { ThisComputerProvider } from "../this-computer/this-computer-provider"
import { EditablePlaylistsProvider } from "../track-actions/editable-playlists-provider"
import { TrackListDensityProvider } from "../track-list/track-list-density-provider"
import { Sidebar } from "./sidebar"
import { TopBar } from "./top-bar"
import { useHistoryShortcuts } from "./use-history-shortcuts"

interface AppShellProps {
  readonly savedSidebarWidth: number
  readonly savedSidebarCollapsed: boolean
  readonly savedRightPaneWidth: number
  readonly savedTrackListDensity: TrackListDensity
  readonly savedPlayOnThisComputer: boolean
  readonly platform: string
  readonly children: ReactNode
}

// The layout's own hooks register shortcuts, so the platform has to be
// provided above them.
export function AppShell({ platform, ...layoutProps }: AppShellProps) {
  return (
    <IsMacContext value={platform === "darwin"}>
      {/* Once one tooltip is open, the next one the pointer reaches opens at
          once, so moving along a row of icon buttons reads each name. */}
      <TooltipPrimitive.Provider>
        <FollowedArtistChangesProvider>
          <AppShellLayout {...layoutProps} />
        </FollowedArtistChangesProvider>
      </TooltipPrimitive.Provider>
    </IsMacContext>
  )
}

function AppShellLayout({
  savedSidebarWidth,
  savedSidebarCollapsed,
  savedRightPaneWidth,
  savedTrackListDensity,
  savedPlayOnThisComputer,
  children,
}: Omit<AppShellProps, "platform">) {
  const { isQueueOpen, toggleQueue, closeQueue, queueButtonRef, queuePaneRef } = useQueuePane()
  const [isDevicePickerOpen, setDevicePickerOpen] = useState(false)
  const openDevicePicker = useCallback(() => setDevicePickerOpen(true), [])
  const fullScreen = useFullScreen()
  useHistoryShortcuts()

  return (
    <StatusMessageProvider>
      <ThisComputerProvider savedPlayOnThisComputer={savedPlayOnThisComputer}>
        <LibraryPlaylistsProvider>
          <FoldersProvider>
            <div className="flex h-screen flex-col p-2">
              {/* The full-screen view covers the panes, so nothing under it
                  takes focus. */}
              <div inert={fullScreen.isFullScreen} className="flex min-h-0 flex-1">
                <Sidebar savedWidth={savedSidebarWidth} savedCollapsed={savedSidebarCollapsed} />
                {/* The top bar floats over the main view, so a page's artwork wash shows
                    behind it, and the now-playing bar floats over its bottom. */}
                <div className="relative isolate flex min-w-0 flex-1 flex-col overflow-hidden rounded-large bg-surface shadow-raised main-view-anchor main-view-timeline-scope">
                  <TopBar />
                  <main className="min-h-0 flex-1 scroll-pt-(--top-bar-height) overflow-y-auto px-8 pt-(--main-view-content-top) pb-(--main-view-content-bottom) main-view-scroll-timeline">
                    <TrackListDensityProvider savedDensity={savedTrackListDensity}>
                      <EditablePlaylistsProvider>
                        <TileArtworkSearchProvider>
                          <OpenDevicePickerContext value={openDevicePicker}>
                            {children}
                          </OpenDevicePickerContext>
                        </TileArtworkSearchProvider>
                      </EditablePlaylistsProvider>
                    </TrackListDensityProvider>
                  </main>
                </div>
                <QueuePane
                  ref={queuePaneRef}
                  isOpen={isQueueOpen}
                  savedWidth={savedRightPaneWidth}
                  onClose={closeQueue}
                />
              </div>
              {fullScreen.isFullScreen ? (
                <FullScreenNowPlaying
                  onLeave={fullScreen.leave}
                  isDevicePickerOpen={isDevicePickerOpen}
                  onDevicePickerOpenChange={setDevicePickerOpen}
                />
              ) : (
                <NowPlayingBar
                  isQueueOpen={isQueueOpen}
                  onQueueToggle={toggleQueue}
                  queueButtonRef={queueButtonRef}
                  isDevicePickerOpen={isDevicePickerOpen}
                  onDevicePickerOpenChange={setDevicePickerOpen}
                  onFullScreen={fullScreen.enter}
                  fullScreenButtonRef={fullScreen.fullScreenButtonRef}
                />
              )}
            </div>
          </FoldersProvider>
          <ShortcutsDialog />
        </LibraryPlaylistsProvider>
      </ThisComputerProvider>
    </StatusMessageProvider>
  )
}
