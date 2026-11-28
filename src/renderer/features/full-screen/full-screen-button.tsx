import { Maximize2, Minimize2 } from "lucide-react"
import type { Ref } from "react"
import { ShortcutIconButton } from "../shortcuts/shortcut-icon-button"

interface FullScreenButtonProps {
  readonly isFullScreen: boolean
  readonly onPress: () => void
  readonly ref?: Ref<HTMLButtonElement>
}

// Enters full screen from the now-playing bar and leaves it from the
// full-screen view.
export function FullScreenButton({ isFullScreen, onPress, ref }: FullScreenButtonProps) {
  return (
    <ShortcutIconButton
      ref={ref}
      label={isFullScreen ? "Exit full screen" : "Full screen"}
      icon={isFullScreen ? Minimize2 : Maximize2}
      shortcut="toggleFullScreen"
      onClick={onPress}
    />
  )
}
