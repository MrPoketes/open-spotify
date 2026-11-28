import type { Image } from "../spotify/spotify-image"

// The artist's picture fills the top of the page behind their name: it bleeds
// through the main view's padding to the sheet's edges (px-8 in
// app-shell.tsx) and up behind the floating top bar. Spotify gives apps only
// square pictures, so it is cropped to cover, kept high to keep the face in
// frame. A gradient of the sheet's own color fades it into the page with no
// hard edge and lies under the name and details, so they keep their contrast
// on any picture (docs/design.md, Artist page). Its parent must be positioned.
export function ArtistBackdrop({ images }: { readonly images: ReadonlyArray<Image> }) {
  const [largestImage] = images
  if (largestImage === undefined) {
    return null
  }
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -inset-x-8 -top-(--main-view-content-top) bottom-0 -z-10 overflow-hidden"
    >
      <img
        src={largestImage.url}
        alt=""
        className="size-full object-cover object-[50%_30%] parallax-on-scroll"
      />
      <div className="absolute inset-0 bg-linear-to-t from-surface via-surface/75 via-40% to-transparent to-80%" />
      {/* The top bar's icons float over the picture until the page scrolls,
          and need the same contrast as anywhere else. */}
      <div className="absolute inset-x-0 top-0 h-(--main-view-content-top) bg-linear-to-b from-surface/85 from-40% to-transparent" />
    </div>
  )
}
