import type { GridCard } from "../../ui/card-grid"
import type { MenuItem } from "../../ui/menu-items"
import { AddToFolderSubmenu } from "./add-to-folder-submenu"
import { toSpotifyItem, type FolderItemSource } from "./to-spotify-item"

export const addToFolderMenuItem = (source: FolderItemSource): MenuItem => {
  const spotifyItem = toSpotifyItem(source)
  return {
    id: "add-to-folder",
    render: (onChoose) => <AddToFolderSubmenu spotifyItem={spotifyItem} onChoose={onChoose} />,
  }
}

// Gives a card the Add to folder context menu for the Spotify item it shows.
// A card's title and artwork are the item's name and images.
export const withFolderMenu = (card: GridCard, uri: string): GridCard => ({
  ...card,
  menuItems: [addToFolderMenuItem({ uri, name: card.title, images: card.artwork })],
})
