import { writeClipboardText } from "../../lib/write-clipboard-text"
import type { MenuItem } from "../../ui/menu-items"
import { useRunAnnounced } from "../../ui/use-run-announced"
import { useAddToFolder } from "../folders/use-add-to-folder"
import type { Artist } from "../spotify/spotify-artist"
import { spotifyWebLink } from "../spotify/spotify-web-link"
import type { ArtistFollow } from "./use-artist-follow"

// Spotify's own artist menu also has Don't play this artist, Go to artist
// radio, and Report, which the Web API offers no way to do.
export function useArtistMenuItems(artist: Artist, follow: ArtistFollow): ReadonlyArray<MenuItem> {
  const addToFolder = useAddToFolder()
  const runAnnounced = useRunAnnounced()
  const artistLink = spotifyWebLink("artist", artist.id)

  const followItems =
    follow.status === "known"
      ? [{ label: follow.isFollowing ? "Unfollow" : "Follow", onSelect: follow.toggle }]
      : []
  return [
    ...followItems,
    addToFolder(artist),
    {
      label: "Copy link to artist",
      onSelect: () =>
        runAnnounced(writeClipboardText(artistLink), {
          success: "Link copied",
          failure: () => "Couldn't copy the link.",
          failureLog: "Could not copy the artist link",
        }),
    },
    // The main process opens https links from the app in the system browser.
    { label: "Open in Spotify", onSelect: () => window.open(artistLink, "_blank", "noreferrer") },
  ]
}
