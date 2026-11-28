export interface ArtworkSource {
  readonly url: string
  readonly width: number | null
}

// With srcset the browser fetches the smallest source that is sharp at the
// displayed size on the current screen, instead of the largest one for every
// row.
export const sourceSet = (sources: ReadonlyArray<ArtworkSource>) =>
  sources.flatMap(({ url, width }) => (width === null ? [] : [`${url} ${width}w`])).join(", ")
