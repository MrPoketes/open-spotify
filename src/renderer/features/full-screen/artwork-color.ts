import { Context, Effect, Layer, Schema } from "effect"
import { hexColorOf } from "../../../shared/hex-color-channels"

export class ArtworkColorUnreadable extends Schema.TaggedError<ArtworkColorUnreadable>()(
  "ArtworkColorUnreadable",
  { url: Schema.String, cause: Schema.Defect() },
) {}

// Enough pixels to find the artwork's color, few enough to read at once.
const sampleSize = 16

const loadArtwork = (url: string) =>
  Effect.callback<HTMLImageElement, ArtworkColorUnreadable>((resume) => {
    const image = new Image()
    // Spotify's image hosts allow any origin. Without a CORS request, the
    // canvas the image is drawn on would refuse to give back its pixels.
    image.crossOrigin = "anonymous"
    image.addEventListener("load", () => resume(Effect.succeed(image)))
    image.addEventListener("error", (cause) =>
      resume(Effect.fail(new ArtworkColorUnreadable({ url, cause }))),
    )
    image.src = url
    // A track that changes before its cover loads stops the download.
    return Effect.sync(() => image.removeAttribute("src"))
  })

const readPixels = Effect.fn("readPixels")(function* (image: HTMLImageElement, url: string) {
  const canvas = document.createElement("canvas")
  canvas.width = sampleSize
  canvas.height = sampleSize
  const context = canvas.getContext("2d")
  if (context === null) {
    return yield* new ArtworkColorUnreadable({ url, cause: "No 2D canvas" })
  }
  return yield* Effect.try({
    try: () => {
      context.drawImage(image, 0, 0, sampleSize, sampleSize)
      return context.getImageData(0, 0, sampleSize, sampleSize).data
    },
    catch: (cause) => new ArtworkColorUnreadable({ url, cause }),
  })
})

// Colorful pixels count most, so a bright figure on a grey ground gives the
// figure's color instead of a muddy mix of the two.
const vividAverage = (pixels: Uint8ClampedArray) => {
  const totals = [0, 0, 0]
  let totalWeight = 0
  for (let offset = 0; offset < pixels.length; offset += 4) {
    const channels = [pixels[offset] ?? 0, pixels[offset + 1] ?? 0, pixels[offset + 2] ?? 0]
    const weight = Math.max(...channels) - Math.min(...channels) + 1
    channels.forEach((channel, index) => {
      totals[index] = (totals[index] ?? 0) + channel * weight
    })
    totalWeight += weight
  }
  return hexColorOf(totals.map((total) => total / totalWeight))
}

export class ArtworkColor extends Context.Service<
  ArtworkColor,
  {
    // The artwork's color as #rrggbb.
    readonly sample: (url: string) => Effect.Effect<string, ArtworkColorUnreadable>
  }
>()("open-spotify/ArtworkColor") {
  static readonly layer = Layer.succeed(
    ArtworkColor,
    ArtworkColor.of({
      sample: (url) =>
        loadArtwork(url).pipe(
          Effect.flatMap((image) => readPixels(image, url)),
          Effect.map(vividAverage),
        ),
    }),
  )
}
