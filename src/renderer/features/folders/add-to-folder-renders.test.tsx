import { screen, waitFor, within } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { Effect, Stream } from "effect"
import { Profiler } from "react"
import { describe, expect, it } from "vitest"
import type { DesktopApi } from "../../../preload/desktop-api"
import type { FolderTree } from "../../../shared/folders"
import { ipcChannels } from "../../../shared/ipc-channels"
import { fakeMainProcess } from "../../lib/fake-main-process"
import { renderScreen } from "../../lib/render-screen"
import { RowDragArea } from "../../ui/row-drag-area"
import { StatusMessageProvider } from "../../ui/status-message-provider"
import { Library } from "../library/library"
import { spotifyApiFakeWithEmptyLibrary } from "../spotify/spotify-api-fake"
import { FakeMainView } from "../track-list/fake-main-view"
import { TrackList } from "../track-list/track-list"
import type { TrackListEntry } from "../track-list/track-row"
import { openAddToFolder } from "./add-to-folder-menu-queries"
import { FoldersProvider } from "./folders-provider"
import { lowOrbit } from "./low-orbit-album"
import { SidebarFolderTree } from "./sidebar-folder-tree"

const focusId = "b4d8e2f1-6a3c-4b9d-a7e5-2c1f0e9d8b7a"

const folderTree: FolderTree = [{ _tag: "Folder", id: focusId, name: "Focus", entries: [] }]

const quietRivers: TrackListEntry = {
  trackId: "4uLU6hMCjMI75M1A2tKUQC",
  title: "Quiet Rivers",
  artists: [{ id: "0OdUWJ0sBjDrqHygGUXeCF", name: "Kite Theory" }],
  album: { id: "2noRn2Aes5aoNVsU6iWThc", name: "Low Orbit" },
  artwork: [],
  addedAt: null,
  durationMs: 200_000,
}

const libraryWithLowOrbit = () =>
  spotifyApiFakeWithEmptyLibrary(() => ({
    savedAlbums: Stream.make(lowOrbit),
    // Keep playback polling quiet so only folder changes can re-render the list.
    getPlaybackState: Effect.succeedNone,
  }))

const noop = () => {}

const deferredSignal = () => {
  let resolve: () => void = noop
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

// Pauses the second folder tree read (the refresh after a change) until the
// test releases it, simulating a change landing while a menu is already open.
const mainProcessHoldingRefresh = (): {
  readonly mainProcess: DesktopApi
  readonly waitForRefreshToStart: Promise<void>
  readonly finishRefresh: () => void
} => {
  const backing = fakeMainProcess({ folderTree })
  let treeReads = 0
  const refreshStarted = deferredSignal()
  const refreshReleased = deferredSignal()
  const mainProcess: DesktopApi = {
    invoke: async (channel, request) => {
      if (channel === ipcChannels.getFolderTree && ++treeReads === 2) {
        refreshStarted.resolve()
        await refreshReleased.promise
      }
      return backing.invoke(channel, request)
    },
  }
  return {
    mainProcess,
    waitForRefreshToStart: refreshStarted.promise,
    finishRefresh: refreshReleased.resolve,
  }
}

describe("Folder tree change renders", () => {
  it("does not re-render closed library rows or track rows when the folder tree changes", async () => {
    let libraryRenders = 0
    let trackListRenders = 0
    const user = userEvent.setup()

    await renderScreen(
      <StatusMessageProvider>
        <FoldersProvider>
          <RowDragArea>
            <SidebarFolderTree />
            <Profiler id="library" onRender={() => (libraryRenders += 1)}>
              <Library />
            </Profiler>
          </RowDragArea>
          <FakeMainView>
            <Profiler id="track list" onRender={() => (trackListRenders += 1)}>
              <TrackList
                label="Tracks"
                layout="playlist"
                trackCount={1}
                trackAt={() => quietRivers}
                playbackStartAt={() => ({ uris: [], offset: { position: 0 } })}
              />
            </Profiler>
          </FakeMainView>
        </FoldersProvider>
      </StatusMessageProvider>,
      fakeMainProcess({ folderTree }),
      libraryWithLowOrbit(),
    )

    await screen.findByRole("link", { name: /^Low Orbit.*Album/ })
    await screen.findByRole("row", { name: "Quiet Rivers by Kite Theory" })
    await screen.findByRole("treeitem", { name: /^Focus/ })
    libraryRenders = 0
    trackListRenders = 0

    await user.click(screen.getByRole("button", { name: "New folder" }))
    const renameField = await screen.findByRole("textbox", { name: "Folder name" })
    await user.clear(renameField)
    await user.type(renameField, "Evening{Enter}")
    await screen.findByRole("treeitem", { name: /^Evening/ })

    expect(libraryRenders).toBe(0)
    expect(trackListRenders).toBe(0)
  })

  it("updates an open Add to folder menu when a folder change lands after it opens", async () => {
    const { mainProcess, waitForRefreshToStart, finishRefresh } = mainProcessHoldingRefresh()
    const user = userEvent.setup()

    await renderScreen(
      <StatusMessageProvider>
        <FoldersProvider>
          <Library />
        </FoldersProvider>
      </StatusMessageProvider>,
      mainProcess,
      libraryWithLowOrbit(),
    )

    const lowOrbitRow = await screen.findByRole("link", { name: /^Low Orbit.*Album/ })
    await user.pointer({ keys: "[MouseRight]", target: lowOrbitRow })
    const initialSubmenu = await openAddToFolder(user)
    await user.click(
      within(initialSubmenu).getByRole("menuitemcheckbox", { name: "Focus", checked: false }),
    )
    await waitForRefreshToStart

    await user.pointer({ keys: "[MouseRight]", target: lowOrbitRow })
    const reopenedSubmenu = await openAddToFolder(user)
    expect(
      within(reopenedSubmenu).getByRole("menuitemcheckbox", { name: "Focus" }),
    ).toHaveAttribute("aria-checked", "false")

    finishRefresh()
    await waitFor(() =>
      expect(
        within(reopenedSubmenu).getByRole("menuitemcheckbox", { name: "Focus" }),
      ).toHaveAttribute("aria-checked", "true"),
    )
  })
})
