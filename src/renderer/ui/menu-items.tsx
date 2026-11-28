import { Menu as MenuPrimitive } from "@base-ui/react/menu"
import type { ReactNode } from "react"
import {
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "./dropdown-menu"

export interface MenuAction {
  // Tells apart actions with the same label, such as two playlists that
  // share a name.
  readonly id?: string
  readonly label: string
  readonly onSelect: () => void
  // Set only for an action that turns something on or off, such as an item's
  // place in a folder.
  readonly checked?: boolean
}

interface MenuSubmenu {
  // Tells apart submenus with the same label, such as two folders that share
  // a name.
  readonly id?: string
  readonly label: string
  readonly items: ReadonlyArray<MenuItem>
}

// Built only while the menu is open, so closed rows, cards, and headers do
// not subscribe to contexts an item reads, such as the folder tree.
interface DeferredMenuItem {
  readonly id: string
  readonly render: (onChoose: (action: () => void) => void) => ReactNode
}

export type MenuItem = MenuAction | MenuSubmenu | DeferredMenuItem

const menuItemKey = (item: MenuItem) => ("render" in item ? item.id : (item.id ?? item.label))

interface MenuItemsProps {
  readonly items: ReadonlyArray<MenuItem>
  // Takes the chosen item's action, for the menu to run once it has closed
  // (useActionAfterMenuCloses).
  readonly onChoose: (action: () => void) => void
}

// The items of a menu button's or a context menu's menu, with a submenu for
// each item that holds items of its own.
export function MenuItems({ items, onChoose }: MenuItemsProps) {
  return items.map((item) => <MenuEntry key={menuItemKey(item)} item={item} onChoose={onChoose} />)
}

function MenuEntry({
  item,
  onChoose,
}: {
  readonly item: MenuItem
  readonly onChoose: MenuItemsProps["onChoose"]
}) {
  if ("render" in item) {
    return item.render(onChoose)
  }
  if ("items" in item) {
    return (
      <MenuPrimitive.SubmenuRoot>
        {/* A submenu opens on a click or a key, as docs/design.md (Menus) sets,
            so moving the pointer across the menu does not open and close every
            submenu on its way. */}
        <DropdownMenuSubTrigger openOnHover={false}>{item.label}</DropdownMenuSubTrigger>
        <DropdownMenuSubContent aria-label={item.label}>
          <MenuItems items={item.items} onChoose={onChoose} />
        </DropdownMenuSubContent>
      </MenuPrimitive.SubmenuRoot>
    )
  }
  const choose = () => onChoose(item.onSelect)
  if (item.checked === undefined) {
    return <DropdownMenuItem onClick={choose}>{item.label}</DropdownMenuItem>
  }
  // A checkbox item stays open by default, for ticking several; here each
  // choice is a whole action, like any other item's.
  return (
    <DropdownMenuCheckboxItem checked={item.checked} onCheckedChange={choose} closeOnClick>
      {item.label}
    </DropdownMenuCheckboxItem>
  )
}
