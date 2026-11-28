import { sixDigitHexColor } from "../../../shared/theme"

// Red, green, and blue, each from 0 to 255.
export const rgbChannels = (color: string) => {
  const longHexColor = sixDigitHexColor(color)
  return [1, 3, 5].map((offset) => Number.parseInt(longHexColor.slice(offset, offset + 2), 16))
}

export const hexColor = (channels: ReadonlyArray<number>) =>
  `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`
