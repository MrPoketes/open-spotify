import { Navigate } from "@tanstack/react-router"
import { Stream } from "effect"
import { useMemo, useState } from "react"
import { loadOnce } from "../../lib/use-load"
import { useStreamValue } from "../../lib/use-stream-value"
import { sourceSet } from "../../ui/artwork-source-set"
import { useScrolledIntoView } from "../../ui/use-scrolled-into-view"
import { loginDestinationFor } from "../login/login-destination"
import type { BrowseTile } from "./browse-tiles"
import { noTileArtwork, useTileArtworkSearch } from "./tile-artwork-search"
import type { TileBackground } from "./tile-backgrounds"

// The record and the artwork move alike, so either reads as the tile's.
const slideOutOnHover =
  "transition-transform duration-120 ease-out group-hover:-translate-x-1 group-hover:-translate-y-1"

// A record's grooves and center label, printed on the tile like a sleeve's
// artwork, drawn from its sleeve on hover.
function RecordPrint({ background }: { readonly background: TileBackground }) {
  return (
    <span
      aria-hidden
      className={`absolute -right-5 -bottom-5 grid size-24 place-items-center rounded-full border border-foreground/25 ${slideOutOnHover}`}
    >
      <span className="grid size-16 place-items-center rounded-full border border-foreground/20">
        <span className="grid size-9 place-items-center rounded-full bg-foreground/20">
          <span className={`size-1.5 rounded-full ${background}`} />
        </span>
      </span>
    </span>
  )
}

// Searches only once the tile is on screen, so a narrow window does not
// search for the tiles below it until they are scrolled to.
const useTileArtwork = (tile: BrowseTile) => {
  const tileArtworkSearch = useTileArtworkSearch()
  const [isOnScreen, setOnScreen] = useState(false)
  const artworkRef = useScrolledIntoView(() => setOnScreen(true), !isOnScreen)
  const artworkLoad = useMemo(
    () =>
      isOnScreen
        ? loadOnce(tileArtworkSearch(tile), "Could not find artwork for a Browse tile")
        : Stream.empty,
    [isOnScreen, tileArtworkSearch, tile],
  )
  const artworkState = useStreamValue(artworkLoad, undefined)
  const images = artworkState?.status === "loaded" ? artworkState.value : noTileArtwork
  // A lost session goes to login. Any other failed search leaves the record.
  const loginDestination =
    artworkState?.status === "failed" ? loginDestinationFor(artworkState.error) : null
  return { artworkRef, images, loginDestination }
}

interface TileArtworkProps {
  readonly tile: BrowseTile
  readonly background: TileBackground
}

// The artwork of the tile's search, tilted out of the corner like a sleeve on
// a pile. It stays hidden behind the record until it has loaded, so an image
// that fails to load leaves the record, as a failed search does. Then it
// replaces the record at once, since nothing animates on load.
export function TileArtwork({ tile, background }: TileArtworkProps) {
  const { artworkRef, images, loginDestination } = useTileArtwork(tile)
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  if (loginDestination !== null) {
    return <Navigate {...loginDestination} />
  }
  const [widestImage] = images
  const isLoaded = widestImage !== undefined && widestImage.url === loadedUrl

  return (
    <span ref={artworkRef} className="absolute inset-0">
      {isLoaded ? null : <RecordPrint background={background} />}
      {widestImage === undefined ? null : (
        <img
          src={widestImage.url}
          srcSet={sourceSet(images)}
          // A hidden image still loads unless it is lazy, and the tile is on
          // screen by now, so it is not. Without lazy loading the browser
          // cannot measure it, so this is the widest it gets: two fifths of a
          // card grid's tile, which stays under 344 px.
          sizes="138px"
          alt=""
          hidden={!isLoaded}
          onLoad={() => setLoadedUrl(widestImage.url)}
          className={`absolute -right-3 -bottom-2 aspect-square w-2/5 rotate-25 rounded-small object-cover shadow-raised ${slideOutOnHover} group-hover:rotate-20`}
        />
      )}
    </span>
  )
}
