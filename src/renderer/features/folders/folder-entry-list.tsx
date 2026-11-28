import { Link } from "@tanstack/react-router"
import type { FolderEntry } from "../../../shared/folders"
import { ContextMenu } from "../../ui/context-menu"
import { RovingList } from "../../ui/roving-list"
import type { RovingRowProps } from "../../ui/use-roving-focus"
import { addToFolderMenuItem } from "./add-to-folder-menu"
import { describeFolderEntry } from "./folder-entry-description"

// Dense rows without artwork, so a large folder can be scanned at a glance.
export function FolderEntryList({ entries }: { readonly entries: ReadonlyArray<FolderEntry> }) {
  return (
    <RovingList
      label="Folder contents"
      rows={entries}
      rowKey={(entry) => describeFolderEntry(entry).key}
      className="flex flex-col"
      renderRow={(entry, rovingProps) => <FolderEntryRow entry={entry} rovingProps={rovingProps} />}
    />
  )
}

interface FolderEntryRowProps {
  readonly entry: FolderEntry
  readonly rovingProps: RovingRowProps
}

function FolderEntryRow({ entry, rovingProps }: FolderEntryRowProps) {
  const { name, details, artwork, icon: Icon, page } = describeFolderEntry(entry)
  // A folder is not a Spotify item, so Add to folder cannot hold it.
  const entryMenu =
    entry._tag === "Folder"
      ? null
      : {
          label: `Actions for ${name}`,
          items: [addToFolderMenuItem({ uri: entry.uri, name, images: artwork })],
        }

  return (
    <ContextMenu menu={entryMenu}>
      <Link
        {...page}
        {...rovingProps}
        className="flex h-8 items-center gap-3 rounded-small px-3 transition duration-120 ease-out hover:bg-surface-raised"
      >
        <Icon aria-hidden size={16} className="shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
        <span className="shrink-0 text-xs text-muted">{details}</span>
      </Link>
    </ContextMenu>
  )
}
