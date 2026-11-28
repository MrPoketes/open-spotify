import { useId } from "react"
import { cn } from "../../ui/class-names"
import { PageControls, PageDetailsLine, PageHeaderGroup } from "../../ui/page-header"
import { pageTitleClassName } from "../../ui/page-title-class-name"
import type { Artist } from "../spotify/spotify-artist"
import { spotifyItemKinds } from "../spotify/spotify-item-kinds"
import { ArtistActions } from "./artist-actions"
import { ArtistBackdrop, ArtistNameScrim } from "./artist-backdrop"
import { useArtistFollow } from "./use-artist-follow"
import { useArtistMenuItems } from "./use-artist-menu-items"

// The name sits over the artist's picture, larger than other page titles
// once the main view is wide enough to give it room.
const artistNameClassName = cn(pageTitleClassName, "@3xl:text-7xl")

// Without a picture there is nothing to hold the name down, so the header
// keeps only the page's usual space above it.
const headerLayoutClassName = (hasPicture: boolean) =>
  `relative flex flex-col justify-end ${hasPicture ? "min-h-88" : "pt-6"}`

export function ArtistHeader({ artist }: { readonly artist: Artist }) {
  const titleId = useId()
  const follow = useArtistFollow(artist)
  const menuItems = useArtistMenuItems(artist, follow)
  const hasPicture = artist.images.length > 0

  return (
    <div className="@container flex flex-col gap-6">
      <PageHeaderGroup
        title={artist.name}
        titleId={titleId}
        menuItems={menuItems}
        className={headerLayoutClassName(hasPicture)}
      >
        <ArtistBackdrop images={artist.images} />
        <div className="relative flex flex-col gap-3">
          {hasPicture ? <ArtistNameScrim /> : null}
          <h1 id={titleId} className={artistNameClassName}>
            {artist.name}
          </h1>
          <PageDetailsLine
            kind={spotifyItemKinds.artist.label}
            details={artist.genres.length > 0 ? [artist.genres.join(", ")] : []}
          />
        </div>
      </PageHeaderGroup>
      <PageControls
        menuItems={menuItems}
        actions={<ArtistActions artist={artist} follow={follow} />}
      />
    </div>
  )
}
