import { useCallback, useMemo, useState, type ReactNode } from "react"
import { FollowedArtistChangesContext, type FollowedArtistChange } from "./followed-artist-changes"

// Lasts as long as the app shell, which mounts again after every login, so
// one user's follows never show in the next user's library.
export function FollowedArtistChangesProvider({ children }: { readonly children: ReactNode }) {
  const [changes, setChanges] = useState<ReadonlyArray<FollowedArtistChange>>([])
  const recordChange = useCallback(
    (change: FollowedArtistChange) =>
      setChanges((earlierChanges) => [
        change,
        ...earlierChanges.filter(({ artist }) => artist.uri !== change.artist.uri),
      ]),
    [],
  )
  // Every library row reads the library, so a new object on each render would
  // re-render them all whenever the app shell renders.
  const followedArtistChanges = useMemo(() => ({ changes, recordChange }), [changes, recordChange])
  return (
    <FollowedArtistChangesContext value={followedArtistChanges}>
      {children}
    </FollowedArtistChangesContext>
  )
}
