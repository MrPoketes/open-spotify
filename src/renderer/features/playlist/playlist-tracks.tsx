import { Effect } from "effect"
import { useCallback, useMemo } from "react"
import { maximumPageSize, SpotifyApi } from "../spotify/spotify-api"
import type { Playlist, PlaylistItem, PlaylistItemsPage } from "../spotify/spotify-playlist"
import { formatListDuration } from "../track-list/format-duration"
import { PageFailedAlert } from "../track-list/page-failed-alert"
import { TrackList } from "../track-list/track-list"
import type { TrackListEntry } from "../track-list/track-row"
import { usePagedItems } from "../track-list/use-paged-items"
import { PlaylistHeader } from "./playlist-header"
import { playlistTrackEntry } from "./playlist-track-entry"

interface LoadedPlaylistTrack {
  readonly durationMs: number
  readonly entry: TrackListEntry
}

// A removed track counts as loaded, with no length.
const toLoadedTrack = (playlistItem: PlaylistItem): LoadedPlaylistTrack => ({
  durationMs: playlistItem.item?.durationMs ?? 0,
  entry: playlistTrackEntry(playlistItem),
})

const loadedDurationsMs = (items: ReadonlyArray<LoadedPlaylistTrack | undefined>) =>
  items.filter((item) => item !== undefined).map(({ durationMs }) => durationMs)

const loadItemsPage = Effect.fn("loadItemsPage")(function* (playlistId: string, offset: number) {
  const spotify = yield* SpotifyApi
  const page = yield* spotify.getPlaylistItemsPage(playlistId, offset)
  return page.items.map(toLoadedTrack)
})

interface PlaylistTracksProps {
  readonly playlist: Playlist
  readonly firstPage: PlaylistItemsPage
}

export function PlaylistTracks({ playlist, firstPage }: PlaylistTracksProps) {
  const playlistId = playlist.id
  const firstPageTracks = useMemo(() => firstPage.items.map(toLoadedTrack), [firstPage.items])
  const loadPage = useCallback((offset: number) => loadItemsPage(playlistId, offset), [playlistId])
  const tracks = usePagedItems({
    firstPage: firstPageTracks,
    pageSize: maximumPageSize,
    loadPage,
  })

  return (
    <div className="flex flex-col gap-8">
      <PlaylistHeader
        playlist={playlist}
        totalDuration={formatListDuration(loadedDurationsMs(tracks.items), firstPage.total)}
      />
      <TrackList
        label="Tracks"
        layout="playlist"
        trackCount={firstPage.total}
        trackAt={(index) => tracks.items[index]?.entry}
        playbackStartAt={(index) => ({ contextUri: playlist.uri, offset: { position: index } })}
        onRowsRendered={tracks.loadRange}
      />
      {tracks.pageError !== null ? (
        <PageFailedAlert error={tracks.pageError} onRetry={tracks.retry} />
      ) : null}
    </div>
  )
}
