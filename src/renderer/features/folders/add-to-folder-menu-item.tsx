import { Effect } from "effect"
import { use } from "react"
import type { SpotifyItem } from "../../../shared/folders"
import { DesktopBridge } from "../../lib/desktop-bridge"
import { MenuItems } from "../../ui/menu-items"
import { useShowStatusMessage } from "../../ui/status-message-context"
import type { AnnouncedOutcome } from "../../ui/use-run-announced"
import { addToFolderItem, holdsItem, type AddToFolderActions } from "./add-to-folder-item"
import { AskForFolderNameContext } from "./ask-for-folder-name"
import { useFolderTree } from "./folder-tree"
import { addFolderOutcome, useAddFolderItem } from "./use-add-folder-item"
import { useChangeFolders, type FolderChangeFailure } from "./use-change-folders"

const removeFolderOutcome = (folderName: string): AnnouncedOutcome<FolderChangeFailure> => ({
  success: `Removed from ${folderName}`,
  failure: () => `Couldn't remove from ${folderName}.`,
  failureLog: "Could not remove an item from a folder",
})

function useAddToFolder(spotifyItem: SpotifyItem) {
  const folderTree = useFolderTree()
  const askForFolderName = use(AskForFolderNameContext)
  const showStatusMessage = useShowStatusMessage()
  const changeFolders = useChangeFolders()
  const addFolderItem = useAddFolderItem()

  const actions: AddToFolderActions = {
    toggleItem: (folder, target) => {
      if (!holdsItem(folder, target.uri)) {
        addFolderItem(folder, target)
        return
      }
      const removal = Effect.gen(function* () {
        const bridge = yield* DesktopBridge
        yield* bridge.removeFolderItem({ folderId: folder.id, uri: target.uri })
      })
      changeFolders(removal, removeFolderOutcome(folder.name))
    },
    addToNewFolder: (target) =>
      askForFolderName((name) => {
        const creation = Effect.gen(function* () {
          const bridge = yield* DesktopBridge
          const folderId = yield* bridge.createFolder({ name, parentFolderId: null })
          yield* bridge.addFolderItem({ folderId, item: target })
        })
        changeFolders(creation, addFolderOutcome(name))
      }),
    explainMissingFolders: () => {
      if (folderTree.state.status === "failed") {
        folderTree.retry()
        showStatusMessage({ text: "Your folders didn't load. Trying again.", isFailure: true })
        return
      }
      showStatusMessage({ text: "Your folders are still loading.", isFailure: false })
    },
  }

  return addToFolderItem(spotifyItem, folderTree.state, actions)
}

interface AddToFolderMenuItemProps {
  readonly spotifyItem: SpotifyItem
  readonly onChoose: (action: () => void) => void
}

// Mounted only while a menu is open, so closed rows, cards, and headers do not
// subscribe to the folder tree.
export function AddToFolderMenuItem({ spotifyItem, onChoose }: AddToFolderMenuItemProps) {
  const folderItem = useAddToFolder(spotifyItem)
  return <MenuItems items={[folderItem]} onChoose={onChoose} />
}
