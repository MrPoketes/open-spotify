// Whole class names, so Tailwind finds them in the source.
const tileBackgrounds = [
  "bg-tile-1",
  "bg-tile-2",
  "bg-tile-3",
  "bg-tile-4",
  "bg-tile-5",
  "bg-tile-6",
] as const

export type TileBackground = (typeof tileBackgrounds)[number]

// The next color across and the color after that down, so no tile shares its
// color with the tile beside or below it at any grid width. No fixed color per
// tile can do that: six colors run out at some column count.
export const tileBackgroundAt = (index: number, columnCount: number): TileBackground => {
  const column = index % columnCount
  const row = Math.floor(index / columnCount)
  return tileBackgrounds[(column + 2 * row) % tileBackgrounds.length] ?? "bg-tile-1"
}
