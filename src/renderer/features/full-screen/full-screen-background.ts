import { hexColorOf, rgbChannels } from "../../../shared/hex-color-channels"
import { contrastRatio } from "../../../shared/theme-contrast"

// WCAG 2.2 AA for body text.
const textContrastTarget = 4.5

// How finely the artwork's color moves toward the canvas.
const mixSteps = 20

const mix = (from: string, to: string, amount: number) => {
  const toChannels = rgbChannels(to)
  return hexColorOf(
    rgbChannels(from).map(
      (channel, index) => channel + ((toChannels[index] ?? 0) - channel) * amount,
    ),
  )
}

interface ThemeTextColors {
  readonly canvas: string
  readonly foreground: string
  readonly muted: string
}

// The artwork's color, moved toward the theme's canvas only as far as the
// theme's text needs to read on it: darker in a dark theme, lighter in a light
// one. The canvas itself is the last resort, which the theme's own contrast
// check already covers.
export const fullScreenBackground = (artworkColor: string, theme: ThemeTextColors) => {
  const candidates = Array.from({ length: mixSteps + 1 }, (_, step) =>
    mix(artworkColor, theme.canvas, step / mixSteps),
  )
  const readable = candidates.find(
    (candidate) =>
      contrastRatio(theme.foreground, candidate) >= textContrastTarget &&
      contrastRatio(theme.muted, candidate) >= textContrastTarget,
  )
  return readable ?? theme.canvas
}
