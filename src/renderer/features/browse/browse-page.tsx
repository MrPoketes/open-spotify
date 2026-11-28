import { Link } from "@tanstack/react-router"
import { cardGridClassNames } from "../../ui/card-grid-class-names"
import { PageSection } from "../../ui/page-section"
import { pageTitleClassName } from "../../ui/page-title-class-name"
import { RovingList } from "../../ui/roving-list"
import type { RovingRowProps } from "../../ui/use-roving-focus"
import { genreTiles, moodTiles, type BrowseTile, type TileColor } from "./browse-tiles"

const tileBackgrounds: Record<TileColor, string> = {
  "tile-1": "bg-tile-1",
  "tile-2": "bg-tile-2",
  "tile-3": "bg-tile-3",
  "tile-4": "bg-tile-4",
  "tile-5": "bg-tile-5",
  "tile-6": "bg-tile-6",
}

// A record's grooves and center label, printed on the tile like a sleeve's
// artwork. It slides a little out of the corner on hover, like a record
// drawn from its sleeve.
function RecordPrint({ tileBackground }: { readonly tileBackground: string }) {
  return (
    <span
      aria-hidden
      className="absolute -right-5 -bottom-5 grid size-24 place-items-center rounded-full border border-foreground/25 transition-transform duration-120 ease-out group-hover:-translate-x-1 group-hover:-translate-y-1"
    >
      <span className="grid size-16 place-items-center rounded-full border border-foreground/20">
        <span className="grid size-9 place-items-center rounded-full bg-foreground/20">
          <span className={`size-1.5 rounded-full ${tileBackground}`} />
        </span>
      </span>
    </span>
  )
}

interface TileLinkProps {
  readonly tile: BrowseTile
  readonly rovingProps: RovingRowProps
}

function TileLink({ tile, rovingProps }: TileLinkProps) {
  const tileBackground = tileBackgrounds[tile.tileColor]
  return (
    <Link
      {...rovingProps}
      to="/search"
      search={tile.search}
      className={`group relative flex aspect-4/3 overflow-hidden rounded-medium p-4 ${tileBackground}`}
    >
      <span className="font-display text-xl font-bold tracking-tight">{tile.name}</span>
      <RecordPrint tileBackground={tileBackground} />
    </Link>
  )
}

function TileGrid({
  label,
  tiles,
}: {
  readonly label: string
  readonly tiles: ReadonlyArray<BrowseTile>
}) {
  return (
    <PageSection title={label}>
      <RovingList
        label={label}
        rows={tiles}
        rowKey={(tile) => tile.name}
        className={cardGridClassNames.cards}
        renderRow={(tile, rovingProps) => <TileLink tile={tile} rovingProps={rovingProps} />}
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
