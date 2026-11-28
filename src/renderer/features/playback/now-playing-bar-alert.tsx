import type { ReactNode } from "react"
import { overlayPanelClassName } from "../../ui/overlay-panel-class-name"

const alignmentClassNames = {
  center: "left-1/2 -translate-x-1/2",
  end: "right-0",
}

interface NowPlayingBarAlertProps {
  readonly align: keyof typeof alignmentClassNames
  readonly children: ReactNode
}

// The bar is a pill of fixed height, so a failed command's alert floats above
// it as a note instead of pushing its controls aside. Its parent must be
// positioned.
export function NowPlayingBarAlert({ align, children }: NowPlayingBarAlertProps) {
  return (
    <p
      role="alert"
      className={`absolute bottom-full mb-3 px-3 py-1.5 text-xs whitespace-nowrap text-danger ${alignmentClassNames[align]} ${overlayPanelClassName}`}
    >
      {children}
    </p>
  )
}
