import type { LucideIcon } from "lucide-react"
import { use, type Ref } from "react"
import { Button } from "../../ui/button"
import { Tooltip } from "../../ui/tooltip"
import { IsMacContext } from "./is-mac-context"
import { ariaKeyShortcut, keyComboLabels } from "./key-combo"
import { shortcutKeys, windowShortcuts, type WindowShortcutName } from "./keyboard-shortcuts"

interface ShortcutIconButtonProps {
  readonly label: string
  readonly icon: LucideIcon
  // The window shortcut that does what the button does.
  readonly shortcut: WindowShortcutName
  readonly onClick: () => void
  readonly ref?: Ref<HTMLButtonElement> | undefined
}

// An icon button whose action also has a key. The tooltip shows the key after
// the label, and screen readers announce it.
export function ShortcutIconButton({
  label,
  icon: Icon,
  shortcut,
  onClick,
  ref,
}: ShortcutIconButtonProps) {
  const isMac = use(IsMacContext)
  const keys = shortcutKeys(windowShortcuts[shortcut], isMac)
  return (
    <Tooltip label={label} shortcut={keyComboLabels(keys, isMac).join("+")}>
      <Button
        ref={ref}
        variant="ghost"
        size="icon"
        aria-label={label}
        aria-keyshortcuts={ariaKeyShortcut(keys, isMac)}
        onClick={onClick}
      >
        <Icon aria-hidden size={20} />
      </Button>
    </Tooltip>
  )
}
