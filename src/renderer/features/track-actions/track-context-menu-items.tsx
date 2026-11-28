import { MenuItems } from "../../ui/menu-items"
import type { TrackListEntry } from "../track-list/track-row"
import { useEditablePlaylists } from "./editable-playlists"
import { trackMenuItems } from "./track-menu-items"
import { useTrackActions } from "./use-track-actions"

interface TrackContextMenuItemsProps {
  readonly entry: TrackListEntry
  readonly onChoose: (action: () => void) => void
}

// Mounted only while a row's context menu is open, so closed rows do not
// subscribe to editable playlists or router navigation.
export function TrackContextMenuItems({ entry, onChoose }: TrackContextMenuItemsProps) {
  const trackActions = useTrackActions()
  const editablePlaylists = useEditablePlaylists()
  const items = trackMenuItems(entry, trackActions, editablePlaylists.state)
  return <MenuItems items={items} onChoose={onChoose} />
}
