import { memo } from "react"
import { CardGrid } from "../../ui/card-grid"
import { artistCard } from "../artist/artist-card"
import { withFolderMenu } from "../folders/add-to-folder-menu"
import type { Artist } from "../spotify/spotify-artist"
import { TopItemsSection } from "./top-items-section"
import type { TopItems } from "./use-top-items"

export const TopArtistsSection = memo(function TopArtistsSection({
  topArtists,
}: {
  readonly topArtists: TopItems<Artist>
}) {
  return (
    <TopItemsSection
      kind="artists"
      topItems={topArtists}
      renderItems={(artists, title) => (
        <CardGrid
          label={title}
          cards={artists.map((artist) => withFolderMenu(artistCard(artist), artist.uri))}
        />
      )}
    />
  )
})
