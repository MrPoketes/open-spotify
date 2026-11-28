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

interface ContextMenuTriggerProps {
  readonly onContextMenu?: (event: MouseEvent<HTMLElement>) => void
  readonly onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void
}

interface ContextMenuProps {
  readonly menu: ContextMenuContent | null
  // The element the menu opens from. It keeps its own props and handlers.
  readonly children: ReactElement
}

const callChildHandler = (
  element: ReactElement,
  key: keyof ContextMenuTriggerProps,
  event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>,
) => {
  const props = element.props
  if (typeof props !== "object" || props === null || !(key in props)) {
    return
  }
  const handler: unknown = Reflect.get(props, key)
  if (typeof handler === "function") {
    Reflect.apply(handler, undefined, [event])
  }
}

interface PointAnchor {
  readonly getBoundingClientRect: () => DOMRect
}

interface OpenedState {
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

  const openAtPointer = (event: MouseEvent<HTMLElement>) => {
    callChildHandler(children, "onContextMenu", event)
    if (shownMenu === null || event.defaultPrevented) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    setOpened({
      anchor: pointAnchor(event.clientX, event.clientY),
      opener: event.currentTarget,
      isOpen: true,
      openedWithKeyboard: false,
    })
  }

  const openWithKeyboard = (event: KeyboardEvent<HTMLElement>) => {
    callChildHandler(children, "onKeyDown", event)
    if (shownMenu === null || event.defaultPrevented || !isMenuKey(event)) {
      return
    }
    event.preventDefault()
    const { left, bottom } = event.currentTarget.getBoundingClientRect()
    setOpened({
      anchor: pointAnchor(left, bottom),
      opener: event.currentTarget,
      isOpen: true,
      openedWithKeyboard: true,
    })
  }

  const triggerProps: ContextMenuTriggerProps = {
    onContextMenu: openAtPointer,
    onKeyDown: openWithKeyboard,
  }

  return (
    <>
      {cloneElement(children, triggerProps)}
      {opened !== null && shownMenu !== null ? (
        <OpenedContextMenu
          menu={shownMenu}
          opened={opened}
          onRequestClose={() =>
            setOpened((current) => (current === null ? null : { ...current, isOpen: false }))
          }
          onClosed={() => setOpened(null)}
        />
      ) : null}
    </>
  )
}
