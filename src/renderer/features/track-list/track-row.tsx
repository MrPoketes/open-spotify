import { Link } from "@tanstack/react-router"
import { Clock, Volume2 } from "lucide-react"
import { memo, useId, type CSSProperties, type KeyboardEvent } from "react"
import type { TrackListDensity } from "../../../shared/track-list-density"
import { Artwork } from "../../ui/artwork"
import type { ArtworkSource } from "../../ui/artwork-source-set"
import { ContextMenu } from "../../ui/context-menu"
import { creditsLabelClassName } from "../../ui/credits-label-class-name"
import { Skeleton } from "../../ui/skeleton"
import { ArtistLinks } from "../artist/artist-links"
import { formatArtistNames } from "../spotify/format-artist-names"
import type { SimplifiedArtist } from "../spotify/spotify-artist"
import { spotifyItemKinds } from "../spotify/spotify-item-kinds"
import { TrackContextMenuItems } from "../track-actions/track-context-menu-items"
import { hasTrackMenuItems } from "../track-actions/track-menu-items"
import { formatTrackDuration } from "./format-duration"
import { trackRowHeight } from "./track-row-height"

// Every track on an album shares its artwork and album, and an album has no
// date added, so its list leaves those out. Tracks that are not in a list,
// such as search results or the home page's recently played and top tracks,
// have no date added either.
export type TrackListLayout = "playlist" | "album" | "undated"

const showsAlbum = (layout: TrackListLayout) => layout !== "album"

const showsDateAdded = (layout: TrackListLayout) => layout === "playlist"

export interface TrackListEntry {
  // Null for a row that is not a Spotify track: a podcast episode, a local
  // file, or a track Spotify no longer has.
  readonly trackId: string | null
  readonly title: string
  // Empty for a row without artists, such as a podcast episode.
  readonly artists: ReadonlyArray<SimplifiedArtist>
  // Null when the row has no album to show, such as a podcast episode or a
  // track on an album page. Local files have no id.
  readonly album: { readonly id: string | null; readonly name: string } | null
  // Widest first, as Spotify lists image sizes.
  readonly artwork: ReadonlyArray<ArtworkSource>
  readonly addedAt: Date | null
  // Null when Spotify no longer has the track.
  readonly durationMs: number | null
}

// Columns that do not fit are dropped from the right, so the title is never
// squeezed: date added goes first, then the album. Rows are grids rather than
// table rows so that they can be positioned one by one; Chromium keeps their
// table semantics.
const columnsByLayout: Record<TrackListLayout, string> = {
  playlist:
    "grid-cols-[2rem_minmax(0,1fr)_4rem] @xl:grid-cols-[2rem_minmax(0,3fr)_minmax(0,2fr)_4rem] @3xl:grid-cols-[2rem_minmax(0,3fr)_minmax(0,2fr)_8rem_4rem]",
  album: "grid-cols-[2rem_minmax(0,1fr)_4rem]",
  undated:
    "grid-cols-[2rem_minmax(0,1fr)_4rem] @xl:grid-cols-[2rem_minmax(0,3fr)_minmax(0,2fr)_4rem]",
}

const trackColumns = (layout: TrackListLayout) =>
  `grid items-center gap-4 px-3 ${columnsByLayout[layout]}`

// Album rows would repeat the album's cover, and dense rows are too short for
// artwork.
const showsArtwork = (layout: TrackListLayout, density: TrackListDensity) =>
  showsAlbum(layout) && density === "comfortable"

// A dense row has room for one line, so the artists follow the title on it.
const titleLinesByDensity: Record<TrackListDensity, string> = {
  comfortable: "flex min-w-0 flex-col",
  dense: "flex min-w-0 items-baseline gap-2",
}

const addedAtFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" })

export function TrackListHeader({ layout }: { readonly layout: TrackListLayout }) {
  return (
    <tr
      aria-rowindex={1}
      className={`${trackColumns(layout)} ${creditsLabelClassName} mb-2 h-9 border-b border-border text-left`}
    >
      <th scope="col" className="text-right">
        #
      </th>
      <th scope="col">Title</th>
      {showsAlbum(layout) ? (
        <th scope="col" className="hidden @xl:block">
          Album
        </th>
      ) : null}
      {showsDateAdded(layout) ? (
        <th scope="col" className="hidden @3xl:block">
          Date added
        </th>
      ) : null}
      <th scope="col" aria-label="Duration" className="flex justify-end">
        <Clock aria-hidden size={14} />
      </th>
    </tr>
  )
}

interface RowStyleOptions {
  readonly index: number
  readonly tabIndex: 0 | -1
  readonly isHighlighted: boolean
  readonly offset: number
  readonly layout: TrackListLayout
  readonly density: TrackListDensity
  readonly onFocus: () => void
}

const rowAttributes = ({
  index,
  tabIndex,
  isHighlighted,
  offset,
  layout,
  density,
  onFocus,
}: RowStyleOptions) => ({
  "aria-rowindex": index + 2,
  "data-index": index,
  "aria-current": isHighlighted ? ("true" as const) : undefined,
  tabIndex,
  onFocus,
  style: {
    position: "absolute",
    insetInline: 0,
    height: trackRowHeight[density],
    transform: `translateY(${offset}px)`,
  } satisfies CSSProperties,
  // The highlight is also bold, so it does not rest on color alone.
  // A double-click plays the row, so it must not select its text as well.
  className: `${trackColumns(layout)} rounded-small text-sm select-none transition-colors duration-120 ease-out hover:bg-surface-raised focus-visible:bg-surface-raised ${isHighlighted ? "bg-surface-raised font-semibold" : ""}`,
})

const accessibleName = (index: number, entry: TrackListEntry | undefined) => {
  if (entry === undefined) {
    return `Loading track ${index + 1}`
  }
  return entry.artists.length === 0
    ? entry.title
    : `${entry.title} by ${formatArtistNames(entry.artists)}`
}

interface AlbumCellProps {
  readonly album: TrackListEntry["album"]
  // Only the row that is the list's tab stop puts its link in the tab order.
  readonly tabIndex: 0 | -1
}

function AlbumCell({ album, tabIndex }: AlbumCellProps) {
  const cellClassName = "hidden truncate text-muted @xl:block"
  if (album === null || album.id === null) {
    return <td className={cellClassName}>{album?.name}</td>
  }
  return (
    <td className={cellClassName}>
      <Link
        to="/album/$albumId"
        params={{ albumId: album.id }}
        tabIndex={tabIndex}
        className="transition-colors duration-120 ease-out hover:text-foreground hover:underline"
      >
        {album.name}
      </Link>
    </td>
  )
}

interface PositionCellProps {
  readonly index: number
  readonly isCurrentItem: boolean
  // The row's aria-label replaces its contents, so the row is described by
  // the "Playing" text instead.
  readonly playingTextId: string
}

// The playing row shows an icon in place of its number and its title in the
// accent color, so it does not rest on color alone.
function PositionCell({ index, isCurrentItem, playingTextId }: PositionCellProps) {
  if (!isCurrentItem) {
    return <td className="text-right text-muted tabular-nums">{index + 1}</td>
  }
  return (
    <td className="flex justify-end text-accent">
      <Volume2 aria-hidden size={16} />
      <span id={playingTextId} className="sr-only">
        Playing
      </span>
    </td>
  )
}

interface TrackCellsProps {
  readonly entry: TrackListEntry
  readonly layout: TrackListLayout
  readonly density: TrackListDensity
  readonly tabIndex: 0 | -1
  readonly isCurrentItem: boolean
}

function TrackCells({ entry, layout, density, tabIndex, isCurrentItem }: TrackCellsProps) {
  return (
    <>
      <td className="flex min-w-0 items-center gap-3">
        {showsArtwork(layout, density) ? (
          <Artwork
            sources={entry.artwork}
            size={40}
            className="rounded-small"
            placeholderIcon={spotifyItemKinds.track.icon}
          />
        ) : null}
        <span className={titleLinesByDensity[density]}>
          <span className={`truncate ${isCurrentItem ? "text-accent" : ""}`}>{entry.title}</span>
          <span className="truncate text-xs text-muted">
            <ArtistLinks artists={entry.artists} tabIndex={tabIndex} />
          </span>
        </span>
      </td>
      {showsAlbum(layout) ? <AlbumCell album={entry.album} tabIndex={tabIndex} /> : null}
      {showsDateAdded(layout) ? (
        <td className="hidden text-xs text-muted @3xl:block">
          {entry.addedAt === null ? "" : addedAtFormat.format(entry.addedAt)}
        </td>
      ) : null}
      <td className="text-right text-xs text-muted tabular-nums">
        {entry.durationMs === null ? "" : formatTrackDuration(entry.durationMs)}
      </td>
    </>
  )
}

interface PlaceholderCellsProps {
  readonly layout: TrackListLayout
  readonly density: TrackListDensity
}

function PlaceholderCells({ layout, density }: PlaceholderCellsProps) {
  return (
    <td className="flex items-center gap-3">
      {showsArtwork(layout, density) ? (
        <Artwork
          sources={[]}
          size={40}
          className="rounded-small"
          placeholderIcon={spotifyItemKinds.track.icon}
        />
      ) : null}
      <Skeleton className="h-3 w-2/5 rounded-small" />
    </td>
  )
}

interface TrackRowProps {
  // Undefined until the track's page has loaded.
  readonly entry: TrackListEntry | undefined
  readonly layout: TrackListLayout
  readonly density: TrackListDensity
  readonly index: number
  readonly tabIndex: 0 | -1
  readonly isHighlighted: boolean
  // The row holds the track that the active device plays or has paused.
  readonly isCurrentItem: boolean
  readonly offset: number
  readonly onFocusRow: (index: number) => void
  readonly onKeyDown: (event: KeyboardEvent) => void
  readonly onPlayRow: (index: number) => void
}

// A placeholder and the track that replaces it are the same element, so a
// row keeps keyboard focus when its page arrives. Each disc of an album is
// its own list, so a row's position is also its track number. Memoised so
// focusing, playing, or loading one row does not re-render every other row.
export const TrackRow = memo(function TrackRow({
  entry,
  layout,
  density,
  index,
  tabIndex,
  isHighlighted,
  isCurrentItem,
  offset,
  onFocusRow,
  onKeyDown,
  onPlayRow,
}: TrackRowProps) {
  const playingTextId = useId()
  // A row that is still loading has no actions yet, and a row whose actions
  // would all lead nowhere, such as a local file's, opens no menu.
  const trackMenu =
    entry !== undefined && hasTrackMenuItems(entry)
      ? {
          label: `Actions for ${entry.title}`,
          items: [
            {
              id: "track-actions",
              render: (onChoose: (action: () => void) => void) => (
                <TrackContextMenuItems entry={entry} onChoose={onChoose} />
              ),
            },
          ],
        }
      : null

  return (
    <ContextMenu menu={trackMenu}>
      <tr
        {...rowAttributes({
          index,
          tabIndex,
          isHighlighted,
          offset,
          layout,
          density,
          onFocus: () => onFocusRow(index),
        })}
        aria-label={accessibleName(index, entry)}
        aria-describedby={isCurrentItem ? playingTextId : undefined}
        onDoubleClick={entry === undefined ? undefined : () => onPlayRow(index)}
        onKeyDown={(event) => {
          // Enter on a link in the row follows the link instead.
          if (
            event.key === "Enter" &&
            event.target === event.currentTarget &&
            entry !== undefined
          ) {
            onPlayRow(index)
          }
          onKeyDown(event)
        }}
      >
        <PositionCell index={index} isCurrentItem={isCurrentItem} playingTextId={playingTextId} />
        {entry === undefined ? (
          <PlaceholderCells layout={layout} density={density} />
        ) : (
          <TrackCells
            entry={entry}
            layout={layout}
            density={density}
            tabIndex={tabIndex}
            isCurrentItem={isCurrentItem}
          />
        )}
      </tr>
    </ContextMenu>
  )
})
