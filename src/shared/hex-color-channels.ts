import { sixDigitHexColor } from "./theme"

// Red, green, and blue, each from 0 to 255.
export const rgbChannels = (hexColor: string): readonly [number, number, number] => {
  const longHexColor = sixDigitHexColor(hexColor)
  const channelAt = (offset: number) => Number.parseInt(longHexColor.slice(offset, offset + 2), 16)
  return [channelAt(1), channelAt(3), channelAt(5)]
}

export const hexColorOf = (channels: ReadonlyArray<number>) =>
  `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`
