import { use, useState, type ReactNode } from "react"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { makeSharedTileArtworkSearch, TileArtworkSearchContext } from "./tile-artwork-search"

// It lasts as long as the app shell, which mounts again after every login, so
// leaving Browse and coming back does not search again, and one user never
// sees artwork found with the user before them.
export function TileArtworkSearchProvider({ children }: { readonly children: ReactNode }) {
  const runtime = use(RendererRuntimeContext)
  // Making the shared search sends no request; the first tile on screen does.
  const [tileArtworkSearch] = useState(() => runtime.runSync(makeSharedTileArtworkSearch))
  return <TileArtworkSearchContext value={tileArtworkSearch}>{children}</TileArtworkSearchContext>
}
