import type { ReactNode } from "react"
import type { MenuItem } from "./menu-items"

export type ContextMenuContent =
  | {
      readonly label: string
      readonly items: ReadonlyArray<MenuItem>
    }
  | {
      readonly label: string
      // Built only while the menu is open, so closed rows do not subscribe to
      // the contexts their menu items read.
      readonly renderItems: (onChoose: (action: () => void) => void) => ReactNode
    }

// An element with no menu, or with no items in it, opens nothing
// (docs/design.md, Menus). Returns the menu the element opens, or null.
export const openedContextMenu = (menu: ContextMenuContent | null) => {
  if (menu === null) {
    return null
  }
  if ("items" in menu && menu.items.length === 0) {
    return null
  }
  return menu
}
