import { Effect } from "effect"
import { useMemo } from "react"
import { maximumPageSize, SpotifyApi } from "../spotify/spotify-api"
import type { PlaybackStart } from "../spotify/spotify-player-requests"
import type { SavedTrack, SavedTracksPage } from "../spotify/spotify-track"
import { formatListDuration } from "../track-list/format-duration"
import { PageFailedAlert } from "../track-list/page-failed-alert"
import { trackEntry } from "../track-list/track-entry"
import { TrackList } from "../track-list/track-list"
import type { TrackListEntry } from "../track-list/track-row"
import { usePagedItems } from "../track-list/use-paged-items"
import { LikedSongsHeader } from "./liked-songs-header"

interface LoadedLikedSong {
  readonly uri: string
  readonly durationMs: number
  readonly entry: TrackListEntry
}

const toLoadedSong = ({ track, addedAt }: SavedTrack): LoadedLikedSong => ({
  uri: track.uri,
  durationMs: track.durationMs,
  entry: trackEntry(track, addedAt),
})

const loadLikedSongsPage = Effect.fn("loadLikedSongsPage")(function* (offset: number) {
  const spotify = yield* SpotifyApi
  const page = yield* spotify.getLikedSongsPage(offset)
  return page.items.map(toLoadedSong)
})

const loadedDurationsMs = (songs: ReadonlyArray<LoadedLikedSong | undefined>) =>
  songs.filter((song) => song !== undefined).map(({ durationMs }) => durationMs)

// Liked Songs has no context URI that the API accepts, so the songs that have
// loaded play as a list, from the one at the index on.
const likedSongsPlaybackAt = (
  songs: ReadonlyArray<LoadedLikedSong | undefined>,
  index: number,
): PlaybackStart => {
  const loadedBefore = songs.slice(0, index).filter((song) => song !== undefined)
  const uris = songs.filter((song) => song !== undefined).map(({ uri }) => uri)
  return { uris, offset: { position: loadedBefore.length } }
}

export function LikedSongsTracks({ firstPage }: { readonly firstPage: SavedTracksPage }) {
  const firstPageSongs = useMemo(() => firstPage.items.map(toLoadedSong), [firstPage.items])
  const songs = usePagedItems({
    firstPage: firstPageSongs,
    pageSize: maximumPageSize,
    loadPage: loadLikedSongsPage,
  })

  return (
    <div className="flex flex-col gap-8">
      <LikedSongsHeader
        songCount={firstPage.total}
        totalDuration={formatListDuration(loadedDurationsMs(songs.items), firstPage.total)}
      />
      <TrackList
        label="Liked Songs"
        layout="playlist"
        trackCount={firstPage.total}
        trackAt={(index) => songs.items[index]?.entry}
        playbackStartAt={(index) => likedSongsPlaybackAt(songs.items, index)}
        onRowsRendered={songs.loadRange}
      />
      {songs.pageError !== null ? (
        <PageFailedAlert error={songs.pageError} onRetry={songs.retry} />
      ) : null}
    </div>
  )
}
