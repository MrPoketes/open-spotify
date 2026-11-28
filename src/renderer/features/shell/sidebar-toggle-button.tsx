import { PanelLeftClose, PanelLeftOpen } from "lucide-react"
import type { Ref } from "react"
import { ShortcutIconButton } from "../shortcuts/shortcut-icon-button"

interface SidebarToggleButtonProps {
  readonly isCollapsed: boolean
  readonly onToggle: () => void
  readonly ref: Ref<HTMLButtonElement>
}

// The same button collapses and expands the sidebar, so it keeps focus when
// it is pressed.
export function SidebarToggleButton({ isCollapsed, onToggle, ref }: SidebarToggleButtonProps) {
  return (
    <ShortcutIconButton
      ref={ref}
      label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
      icon={isCollapsed ? PanelLeftOpen : PanelLeftClose}
      shortcut="toggleSidebar"
      onClick={onToggle}
    />
  )
}
