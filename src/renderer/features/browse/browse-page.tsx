import { Link } from "@tanstack/react-router"
import { cardGridClassNames } from "../../ui/card-grid-class-names"
import { PageSection } from "../../ui/page-section"
import { PageTitle } from "../../ui/page-title"
import { RovingList } from "../../ui/roving-list"
import { useCardGridColumnCount } from "../../ui/use-card-grid-column-count"
import type { RovingRowProps } from "../../ui/use-roving-focus"
import { genreTiles, moodTiles, type BrowseTile } from "./browse-tiles"
import { TileArtwork } from "./tile-artwork"
import { tileBackgroundAt, type TileBackground } from "./tile-backgrounds"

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
      <TileArtwork tile={tile} background={background} />
      {/* After the artwork, so the name stays above it. */}
      <span className="relative font-display text-xl font-bold tracking-tight">{tile.name}</span>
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
      <PageTitle title="Browse all">
        <p className="text-muted">Each tile searches Spotify for its genre or mood.</p>
      </PageTitle>
      <TileGrid label="Genres" tiles={genreTiles} />
      <TileGrid label="Moods" tiles={moodTiles} />
    </div>
  )
}
