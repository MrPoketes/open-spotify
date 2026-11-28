import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { Artwork } from "./artwork"
import type { ArtworkSource } from "./artwork-source-set"
import { cn } from "./class-names"
import { Skeleton } from "./skeleton"

export interface SummaryArtwork {
  readonly sources: ReadonlyArray<ArtworkSource>
  readonly placeholderIcon: LucideIcon
  readonly placeholderColors?: string
  readonly round: boolean
}

// "lead" is what plays in the now-playing bar: a larger cover, lifted like the
// covers on a page, over a semibold title.
type SummarySize = "row" | "lead"

const rowArtworkSize = 40
const leadArtworkSize = 56

interface SummaryArtworkTileProps {
  readonly artwork: SummaryArtwork
  readonly size?: SummarySize
}

// The artwork of a library row (40 px), which the sidebar's icon rail shows on
// its own, or of what plays in the now-playing bar (56 px).
export function SummaryArtworkTile({ artwork, size = "row" }: SummaryArtworkTileProps) {
  const { round, ...artworkProps } = artwork
  return (
    <Artwork
      {...artworkProps}
      size={size === "lead" ? leadArtworkSize : rowArtworkSize}
      className={cn(
        round ? "rounded-full" : "rounded-small",
        size === "lead" && "shadow-raised now-playing-artwork-transition",
      )}
    />
  )
}

// Holds the place of a row's SummaryArtworkTile while the library loads, so
// the tile stays 40 px even when a theme scales the spacing token.
export function SummaryArtworkSkeleton() {
  return (
    <Skeleton
      // oxlint-disable-next-line open-spotify/no-fixed-style-lengths -- Holds the place of SummaryArtworkTile, which takes its size in pixels because Artwork's srcset `sizes` cannot read a CSS variable.
      style={{ width: rowArtworkSize, height: rowArtworkSize }}
      className="shrink-0 rounded-small"
    />
  )
}

interface ArtworkSummaryProps {
  readonly artwork: SummaryArtwork
  readonly title: ReactNode
  readonly details: ReactNode
  readonly size?: SummarySize
}

// The library row layout from docs/design.md: the artwork beside the name and a
// muted line that says what the item is.
export function ArtworkSummary({ artwork, title, details, size = "row" }: ArtworkSummaryProps) {
  const isLead = size === "lead"
  return (
    <div className="flex min-w-0 items-center gap-3">
      <SummaryArtworkTile artwork={artwork} size={size} />
      {/* A narrow now-playing bar shows the cover alone (docs/design.md). */}
      <div className={cn("flex min-w-0 flex-col", isLead && "hidden gap-0.5 @2xl:flex")}>
        <span className={cn("truncate text-sm", isLead && "font-semibold")}>{title}</span>
        <span className="truncate text-xs text-muted">{details}</span>
      </div>
    </div>
  )
}
