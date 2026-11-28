import { useMemo, type Ref } from "react"
import type { RowFocusHandle } from "../../ui/use-roving-focus"
import type { Track } from "../spotify/spotify-track"
import { trackEntry } from "./track-entry"
import { TrackList } from "./track-list"

interface UndatedTrackListProps {
  readonly label: string
  readonly tracks: ReadonlyArray<Track>
  readonly rowFocusRef?: Ref<RowFocusHandle>
}

export function UndatedTrackList({ label, tracks, rowFocusRef }: UndatedTrackListProps) {
  const entries = useMemo(() => tracks.map((track) => trackEntry(track, null)), [tracks])
  // These tracks share no context, so they play as a list.
  const uris = useMemo(() => tracks.map(({ uri }) => uri), [tracks])
  return (
    <TrackList
      label={label}
      layout="undated"
      trackCount={entries.length}
      trackAt={(index) => entries[index]}
      playbackStartAt={(index) => ({ uris, offset: { position: index } })}
      rowFocusRef={rowFocusRef}
    />
  )
}
