import { createElement } from "react"
import type { GridCard } from "../../ui/card-grid"
import type { MenuItem } from "../../ui/menu-items"
import { AddToFolderMenuItem } from "./add-to-folder-menu-item"
import { toSpotifyItem, type FolderItemSource } from "./use-add-folder-item"

// Defers reading the folder tree until the menu opens, so closed rows, cards,
// and page headers do not re-render when folders change.
export const addToFolderMenuItem = (source: FolderItemSource): MenuItem => {
  const spotifyItem = toSpotifyItem(source)
  return {
    id: "add-to-folder",
    render: (onChoose) => createElement(AddToFolderMenuItem, { spotifyItem, onChoose }),
  }
}

// Gives a card the Add to folder context menu for the Spotify item it shows.
// A card's title and artwork are the item's name and images.
export const withFolderMenu = (card: GridCard, uri: string): GridCard => ({
  ...card,
  menuItems: [addToFolderMenuItem({ uri, name: card.title, images: card.artwork })],
})
