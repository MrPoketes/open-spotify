import { createContext, use } from "react"
import type { Artist } from "../spotify/spotify-artist"

export interface FollowedArtistChange {
  readonly artist: Artist
  readonly isFollowing: boolean
}

interface FollowedArtistChanges {
  // The latest change to each artist the user followed or unfollowed since the
  // library loaded, newest first.
  readonly changes: ReadonlyArray<FollowedArtistChange>
  readonly recordChange: (change: FollowedArtistChange) => void
}

// The app shell provides the changes, so following an artist on their page
// shows in the library without loading it again. A page rendered without the
// shell, as in a test of a single page, records into nothing.
export const FollowedArtistChangesContext = createContext<FollowedArtistChanges>({
  changes: [],
  recordChange: () => undefined,
})

export const useFollowedArtistChanges = () => use(FollowedArtistChangesContext)
