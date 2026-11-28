import { Menu as MenuPrimitive } from "@base-ui/react/menu"
import {
  cloneElement,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
} from "react"
import { openedContextMenu, type ContextMenuContent } from "./context-menu-content"
import { DropdownMenuContent } from "./dropdown-menu"
import { MenuItems } from "./menu-items"
import { useActionAfterMenuCloses } from "./use-action-after-menu-closes"

export interface ContextMenuTriggerProps {
  readonly onContextMenu?: (event: MouseEvent<HTMLElement>) => void
  readonly onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void
}

interface ContextMenuProps {
  readonly menu: ContextMenuContent | null
  // The element the menu opens from. It keeps its own props and handlers.
  readonly children: ReactElement<ContextMenuTriggerProps>
}

interface PointAnchor {
  readonly getBoundingClientRect: () => DOMRect
}

interface OpenedState {
  readonly id: number
  readonly anchor: PointAnchor
  readonly opener: HTMLElement
  readonly isOpen: boolean
  readonly openedWithKeyboard: boolean
}

const pointAnchor = (x: number, y: number): PointAnchor => ({
  getBoundingClientRect: () => DOMRect.fromRect({ x, y, width: 0, height: 0 }),
})

const isMenuKey = (event: KeyboardEvent) =>
  event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")

interface OpenedContextMenuProps {
  readonly menu: ContextMenuContent
  readonly opened: OpenedState
  readonly onRequestClose: () => void
  readonly onClosed: () => void
}

// Base UI's Menu is mounted only while open so lists of rows and cards do not
// carry an inactive floating root, store, and document listener on every row.
function OpenedContextMenu({ menu, opened, onRequestClose, onClosed }: OpenedContextMenuProps) {
  const menuActions = useRef<MenuPrimitive.Root.Actions>(null)
  const shouldFocusFirstItem = useRef(opened.openedWithKeyboard)
  const openerRef = useRef<HTMLElement | null>(opened.opener)
  const { choose, runChosenAction } = useActionAfterMenuCloses(openerRef)

  // Base UI focuses the menu itself when it opens, as it does for a menu
  // button's menu opened with the pointer. Opened from the keyboard, focus
  // starts on the first item instead, as in a menu button's menu opened with a
  // key. Only the focus that opening brings moves on: the menu takes focus
  // again whenever the pointer leaves an item.
  const focusFirstItemAfterKey = (event: FocusEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget || !shouldFocusFirstItem.current) {
      return
    }
    shouldFocusFirstItem.current = false
    event.currentTarget.querySelector<HTMLElement>("[role^=menuitem]")?.focus()
  }

  // The menu is modal, so Base UI keeps Tab inside it. It is portalled to the
  // end of the page, so letting Tab go on from it would skip everything after
  // its element anyway: Tab and Shift+Tab close it instead.
  const closeOnTab = (event: KeyboardEvent) => {
    if (event.key !== "Tab") {
      return
    }
    event.preventDefault()
    menuActions.current?.close()
  }

  return (
    <MenuPrimitive.Root
      open={opened.isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onRequestClose()
        }
      }}
      onOpenChangeComplete={(nextOpen) => {
        if (!nextOpen) {
          onClosed()
        }
      }}
      actionsRef={menuActions}
    >
      <DropdownMenuContent
        anchor={opened.anchor}
        positionMethod="fixed"
        align="start"
        side="bottom"
        aria-label={menu.label}
        onFocus={focusFirstItemAfterKey}
        finalFocus={runChosenAction}
        onKeyDown={closeOnTab}
      >
        {"renderItems" in menu ? (
          menu.renderItems(choose)
        ) : (
          <MenuItems items={menu.items} onChoose={choose} />
        )}
      </DropdownMenuContent>
    </MenuPrimitive.Root>
  )
}

// Base UI's Menu, opened at the pointer on right-click or under the element on
// Shift+F10 or the context-menu key, and returning focus to the element when it
// closes. Keeping the child outside the menu root ensures it never remounts,
// and never loses focus, when its menu arrives or closes.
export function ContextMenu({ menu, children }: ContextMenuProps) {
  const [opened, setOpened] = useState<OpenedState | null>(null)
  const shownMenu = openedContextMenu(menu)

  // Drop an open menu whose items went away so it does not pop open on its own
  // if items arrive again later.
  if (opened !== null && shownMenu === null) {
    setOpened(null)
  }

  const openMenu = (anchor: PointAnchor, opener: HTMLElement, openedWithKeyboard: boolean) => {
    setOpened((current) => ({
      id: (current?.id ?? 0) + 1,
      anchor,
      opener,
      isOpen: true,
      openedWithKeyboard,
    }))
  }

  const openAtPointer = (event: MouseEvent<HTMLElement>) => {
    children.props.onContextMenu?.(event)
    if (shownMenu === null || event.defaultPrevented) {
      return
    }
    event.preventDefault()
    // Stop a right-click on an inner target from also opening an enclosing
    // context menu.
    event.stopPropagation()
    openMenu(pointAnchor(event.clientX, event.clientY), event.currentTarget, false)
  }

  const openWithKeyboard = (event: KeyboardEvent<HTMLElement>) => {
    children.props.onKeyDown?.(event)
    if (shownMenu === null || event.defaultPrevented || !isMenuKey(event)) {
      return
    }
    event.preventDefault()
    const { left, bottom } = event.currentTarget.getBoundingClientRect()
    openMenu(pointAnchor(left, bottom), event.currentTarget, true)
  }

  return (
    <>
      {cloneElement(children, { onContextMenu: openAtPointer, onKeyDown: openWithKeyboard })}
      {opened !== null && shownMenu !== null ? (
        <OpenedContextMenu
          key={opened.id}
          menu={shownMenu}
          opened={opened}
          onRequestClose={() =>
            setOpened((current) =>
              current?.id === opened.id ? { ...current, isOpen: false } : current,
            )
          }
          onClosed={() => setOpened((current) => (current?.id === opened.id ? null : current))}
        />
      ) : null}
    </>
  )
}
