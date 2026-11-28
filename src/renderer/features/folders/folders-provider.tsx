import { useCallback, useState, type ReactNode } from "react"
import { useLoad } from "../../lib/use-load"
import { AskForFolderNameContext } from "./ask-for-folder-name"
import { FolderTreeContext, loadFolderTree } from "./folder-tree"
import { NewFolderDialog } from "./new-folder-dialog"

// Shares what every Add to folder menu needs: the folder tree and the New
// folder dialog.
export function FoldersProvider({ children }: { readonly children: ReactNode }) {
  const folderTree = useLoad(loadFolderTree, "The folders failed to load")
  const [onFolderName, setOnFolderName] = useState<((name: string) => void) | null>(null)
  // Stable across renders so opening or closing the dialog does not re-render
  // an open Add to folder menu.
  const askForFolderName = useCallback(
    (onName: (name: string) => void) => setOnFolderName(() => onName),
    [],
  )

  return (
    <FolderTreeContext value={folderTree}>
      <AskForFolderNameContext value={askForFolderName}>
        {children}
        {onFolderName === null ? null : (
          <NewFolderDialog onCreate={onFolderName} onClose={() => setOnFolderName(null)} />
        )}
      </AskForFolderNameContext>
    </FolderTreeContext>
  )
}
