import { Effect } from "effect"
import type { Folder, SpotifyItem } from "../../../shared/folders"
import { DesktopBridge } from "../../lib/desktop-bridge"
import type { AnnouncedOutcome } from "../../ui/use-run-announced"
import { useChangeFolders, type FolderChangeFailure } from "./use-change-folders"

// What a menu or drag source knows about the playlist, artist, album, show, or
// track it belongs to.
export interface FolderItemSource {
  readonly uri: string
  readonly name: string
  readonly images: ReadonlyArray<{ readonly url: string }>
}

// A folder shows its items as cards, so it keeps the widest image, which
// Spotify lists first.
export const toSpotifyItem = ({ uri, name, images }: FolderItemSource): SpotifyItem => ({
  _tag: "SpotifyItem",
  uri,
  name,
  imageUrl: images[0]?.url ?? null,
})

export const addFolderOutcome = (folderName: string): AnnouncedOutcome<FolderChangeFailure> => ({
  success: `Added to ${folderName}`,
  failure: () => `Couldn't add to ${folderName}.`,
  failureLog: "Could not add an item to a folder",
})

// Adds the item last in the folder and says so.
export function useAddFolderItem() {
  const changeFolders = useChangeFolders()
  return (folder: Folder, spotifyItem: SpotifyItem) => {
    const addition = Effect.gen(function* () {
      const bridge = yield* DesktopBridge
      yield* bridge.addFolderItem({ folderId: folder.id, item: spotifyItem })
    })
    changeFolders(addition, addFolderOutcome(folder.name))
  }
}
