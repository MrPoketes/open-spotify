import { useId, useState } from "react"
import { useLoad } from "../../lib/use-load"
import { Button } from "../../ui/button"
import { PageSection } from "../../ui/page-section"
import { LoadedContent } from "../home/loaded-content"
import type { Artist } from "../spotify/spotify-artist"
import type { Track } from "../spotify/spotify-track"
import { UndatedTrackList } from "../track-list/undated-track-list"
import { loadPopularTracks } from "./popular-tracks"

const collapsedTrackCount = 5

const title = "Popular"

function PopularTrackList({ tracks }: { readonly tracks: ReadonlyArray<Track> }) {
  const listId = useId()
  const [isExpanded, setIsExpanded] = useState(false)
  return (
    <div className="flex flex-col items-start gap-2">
      <div id={listId} className="self-stretch">
        <UndatedTrackList
          label={title}
          tracks={isExpanded ? tracks : tracks.slice(0, collapsedTrackCount)}
        />
      </div>
      {tracks.length > collapsedTrackCount ? (
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={isExpanded}
          aria-controls={listId}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {isExpanded ? "Show less" : "See more"}
        </Button>
      ) : null}
    </div>
  )
}

// A search that finds none of the artist's tracks leaves the section out,
// rather than a heading over nothing.
export function PopularTracksSection({ artist }: { readonly artist: Artist }) {
  const { state, retry } = useLoad(
    loadPopularTracks(artist),
    `${artist.name}'s popular tracks failed to load`,
  )
  if (state.status === "loaded" && state.value.length === 0) {
    return null
  }
  return (
    <PageSection title={title}>
      <LoadedContent
        state={state}
        loadingMessage="Loading popular tracks…"
        shape="rows"
        failureMessage="Popular tracks didn't load."
        onRetry={retry}
      >
        {(tracks) => <PopularTrackList tracks={tracks} />}
      </LoadedContent>
    </PageSection>
  )
}
