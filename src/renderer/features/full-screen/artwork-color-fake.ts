import { Effect, Layer } from "effect"
import { ArtworkColor, ArtworkColorUnreadable } from "./artwork-color"

// Gives each listed artwork its color. Any other artwork cannot be read, as
// in jsdom, which has no canvas.
export const artworkColorsFrom = (colorsByUrl: Readonly<Record<string, string>>) =>
  Layer.succeed(
    ArtworkColor,
    ArtworkColor.of({
      sample: (url) => {
        const color = colorsByUrl[url]
        return color === undefined
          ? Effect.fail(new ArtworkColorUnreadable({ url, cause: "Not a listed artwork" }))
          : Effect.succeed(color)
      },
    }),
  )
