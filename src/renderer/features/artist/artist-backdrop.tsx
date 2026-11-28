import type { Image } from "../spotify/spotify-image"

// The artist's picture fills the top of the page behind their name: it bleeds
// through the main view's padding to the sheet's edges (px-8 in
// app-shell.tsx) and up behind the floating top bar. Spotify gives apps only
// square pictures, so it is cropped to cover, kept high to keep the face in
// frame. ArtistNameScrim fades its bottom into the page. Its parent must be
// positioned.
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
      {/* The top bar's icons float over the picture until the page scrolls,
          and need the same contrast as anywhere else. */}
      <div className="absolute inset-x-0 top-0 h-(--main-view-content-top) bg-linear-to-b from-surface/85 from-40% to-transparent" />
    </div>
  )
}

// Lies behind the name and details over the picture and grows with them, so a
// name that wraps to three lines keeps the same contrast as a short one, and
// the picture fades into the page with no hard edge (docs/design.md, Artist
// page). Its parent must be positioned and hold only the name and details.
export function ArtistNameScrim() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -inset-x-8 -top-40 bottom-0 -z-10 artist-name-scrim"
    />
  )
}
