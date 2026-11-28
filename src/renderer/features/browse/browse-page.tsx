import { Link } from "@tanstack/react-router"
import { cardGridClassNames } from "../../ui/card-grid-class-names"
import { PageSection } from "../../ui/page-section"
import { pageTitleClassName } from "../../ui/page-title-class-name"
import { RovingList } from "../../ui/roving-list"
import { useCardGridColumnCount } from "../../ui/use-card-grid-column-count"
import type { RovingRowProps } from "../../ui/use-roving-focus"
import { genreTiles, moodTiles, type BrowseTile } from "./browse-tiles"

// Whole class names, so Tailwind finds them in the source.
const tileBackgrounds = [
  "bg-tile-1",
  "bg-tile-2",
  "bg-tile-3",
  "bg-tile-4",
  "bg-tile-5",
  "bg-tile-6",
] as const

type TileBackground = (typeof tileBackgrounds)[number]

// The next color across and the color after that down, so no tile shares its
// color with the tile beside or below it at any grid width. No fixed color per
// tile can do that: six colors run out at some column count.
const tileBackgroundAt = (index: number, columnCount: number): TileBackground => {
  const column = index % columnCount
  const row = Math.floor(index / columnCount)
  return tileBackgrounds[(column + 2 * row) % tileBackgrounds.length] ?? "bg-tile-1"
}

// A record's grooves and center label, printed on the tile like a sleeve's
// artwork. It slides a little out of the corner on hover, like a record
// drawn from its sleeve.
function RecordPrint({ background }: { readonly background: TileBackground }) {
  return (
    <span
      aria-hidden
      className="absolute -right-5 -bottom-5 grid size-24 place-items-center rounded-full border border-foreground/25 transition-transform duration-120 ease-out group-hover:-translate-x-1 group-hover:-translate-y-1"
    >
      <span className="grid size-16 place-items-center rounded-full border border-foreground/20">
        <span className="grid size-9 place-items-center rounded-full bg-foreground/20">
          <span className={`size-1.5 rounded-full ${background}`} />
        </span>
      </span>
    </span>
  )
}

interface ColoredTile {
  readonly tile: BrowseTile
  readonly background: TileBackground
}

interface TileLinkProps extends ColoredTile {
  readonly rovingProps: RovingRowProps
}

function TileLink({ tile, background, rovingProps }: TileLinkProps) {
  return (
    <Link
      {...rovingProps}
      to="/search"
      search={tile.search}
      className={`group relative flex aspect-4/3 overflow-hidden rounded-medium p-4 ${background}`}
    >
      <span className="font-display text-xl font-bold tracking-tight">{tile.name}</span>
      <RecordPrint background={background} />
    </Link>
  )
}

interface TileGridProps {
  readonly label: string
  readonly tiles: ReadonlyArray<BrowseTile>
}

function TileGrid({ label, tiles }: TileGridProps) {
  const { gridRef, columnCount } = useCardGridColumnCount()
  const coloredTiles = tiles.map((tile, index): ColoredTile => ({
    tile,
    background: tileBackgroundAt(index, columnCount),
  }))
  return (
    <PageSection title={label}>
      <RovingList
        ref={gridRef}
        label={label}
        rows={coloredTiles}
        rowKey={({ tile }) => tile.name}
        className={cardGridClassNames.cards}
        renderRow={(coloredTile, rovingProps) => (
          <TileLink {...coloredTile} rovingProps={rovingProps} />
        )}
      />
    </PageSection>
  )
}

export function BrowsePage() {
  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-col gap-3 pt-6">
        <h1 className={pageTitleClassName}>Browse all</h1>
        <p className="text-muted">Each tile searches Spotify for its genre or mood.</p>
      </div>
      <TileGrid label="Genres" tiles={genreTiles} />
      <TileGrid label="Moods" tiles={moodTiles} />
    </div>
  )
}
