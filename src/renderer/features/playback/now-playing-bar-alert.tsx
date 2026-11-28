import type { ReactNode } from "react"
import { overlayPanelClassName } from "../../ui/overlay-panel-class-name"

interface NowPlayingBarAlertProps {
  readonly children: ReactNode
}

// The bar is a pill of fixed height, so a failed command's alert floats above
// it as a note instead of pushing its controls aside. The bar must be its
// nearest positioned ancestor, so every alert sits in the same place.
export function NowPlayingBarAlert({ children }: NowPlayingBarAlertProps) {
  return (
    <p
      role="alert"
      className={`absolute bottom-full left-1/2 mb-3 -translate-x-1/2 px-3 py-1.5 text-xs whitespace-nowrap text-danger ${overlayPanelClassName}`}
    >
      {children}
    </p>
  )
}
