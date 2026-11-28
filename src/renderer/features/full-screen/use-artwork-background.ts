import { Effect, Fiber } from "effect"
import { use, useEffect, useState } from "react"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { appliedToken } from "../themes/applied-theme-token"
import { ArtworkColor } from "./artwork-color"
import { fullScreenBackground } from "./full-screen-background"

const backgroundFor = (artworkUrl: string | undefined) => {
  if (artworkUrl === undefined) {
    return Effect.succeed(null)
  }
  return Effect.gen(function* () {
    const artworkColor = yield* ArtworkColor
    const color = yield* artworkColor.sample(artworkUrl)
    return fullScreenBackground(color, {
      canvas: appliedToken("color-canvas"),
      foreground: appliedToken("color-foreground"),
      muted: appliedToken("color-muted"),
    })
  }).pipe(
    Effect.catch((error) =>
      Effect.logWarning("Couldn't read the artwork's color", error).pipe(Effect.as(null)),
    ),
  )
}

// The background color for the given artwork, or null where the theme's own
// surface should show: while nothing has been read, for an item without
// artwork, and for artwork whose pixels cannot be read. The last color stays
// until the next one is ready, so the background moves from one to the other.
export function useArtworkBackground(artworkUrl: string | undefined) {
  const runtime = use(RendererRuntimeContext)
  const [background, setBackground] = useState<string | null>(null)

  useEffect(() => {
    const reading = runtime.runFork(
      backgroundFor(artworkUrl).pipe(
        Effect.tap((color) => Effect.sync(() => setBackground(color))),
      ),
    )
    return () => {
      runtime.runFork(Fiber.interrupt(reading))
    }
  }, [runtime, artworkUrl])

  return background
}
