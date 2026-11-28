import type { ReactNode } from "react"
import { pageTitleClassName } from "./page-title-class-name"

interface PageTitleProps {
  readonly title: ReactNode
  // Muted lines under the title, such as what the page shows.
  readonly children?: ReactNode
}

// The title a page without a page header opens with, and any lines under it.
export function PageTitle({ title, children }: PageTitleProps) {
  return (
    <div className="flex flex-col gap-3 pt-6">
      <h1 className={pageTitleClassName}>{title}</h1>
      {children}
    </div>
  )
}
