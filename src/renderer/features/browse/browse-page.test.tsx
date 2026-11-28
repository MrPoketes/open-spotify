import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
  useSearch,
} from "@tanstack/react-router"
import { render, screen, waitFor, within } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { Effect, Schema } from "effect"
import { describe, expect, it } from "vitest"
import { fakeMainProcess } from "../../lib/fake-main-process"
import { fakeRendererRuntime } from "../../lib/fake-renderer-runtime"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { SearchPage } from "../search/search-page"
import { SearchParams } from "../search/search-params"
import { spotifyApiFakeWith } from "../spotify/spotify-api-fake"
import type { SearchType } from "../spotify/spotify-search"
import { FakeMainView } from "../track-list/fake-main-view"
import { BrowsePage } from "./browse-page"
import { genreTiles, moodTiles } from "./browse-tiles"

interface SearchRequest {
  readonly query: string
  readonly types: ReadonlyArray<SearchType>
  readonly offset: number
}

// The fake Spotify API, recording every search it runs. It matches names, so
// it answers a genre search as if every artist and track were in the genre.
const recordingSpotify = () => {
  const searches: Array<SearchRequest> = []
  const layer = spotifyApiFakeWith((spotify) => ({
    search: (query, types, offset) =>
      Effect.suspend(() => {
        searches.push({ query, types, offset })
        return spotify.search(query.startsWith("genre:") ? "" : query, types, offset)
      }),
  }))
  return { searches, layer }
}

const SearchRoute = () => {
  const { q, genre } = useSearch({ strict: false })
  return <SearchPage query={q ?? ""} genre={genre} />
}

const renderBrowse = async () => {
  const spotify = recordingSpotify()
  const rootRoute = createRootRoute({
    component: () => (
      <FakeMainView>
        <Outlet />
      </FakeMainView>
    ),
  })
  const browseRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/browse",
    component: BrowsePage,
  })
  const searchRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/search",
    validateSearch: Schema.toStandardSchemaV1(SearchParams),
    component: SearchRoute,
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([browseRoute, searchRoute]),
    history: createMemoryHistory({ initialEntries: ["/browse"] }),
  })
  render(
    <RendererRuntimeContext
      value={fakeRendererRuntime({ mainProcess: fakeMainProcess(), spotifyApi: spotify.layer })}
    >
      <RouterProvider router={router} />
    </RendererRuntimeContext>,
  )
  await screen.findByRole("heading", { name: "Browse all" })
  return { router, spotify }
}

const linkNames = (listName: string) =>
  within(screen.getByRole("list", { name: listName }))
    .getAllByRole("link")
    .map((tile) => tile.textContent)

describe("Browse", () => {
  it("shows a tile for every genre and every mood, each in its own grid", async () => {
    await renderBrowse()

    expect(linkNames("Genres")).toEqual(genreTiles.map(({ name }) => name))
    expect(linkNames("Moods")).toEqual(moodTiles.map(({ name }) => name))
  })

  // Spotify's genre filter only applies to artists and tracks, so albums and
  // playlists are found by the genre's name instead.
  it("searches artists and tracks in the genre and albums and playlists by name when a genre tile is pressed", async () => {
    const { router, spotify } = await renderBrowse()

    await userEvent.click(screen.getByRole("link", { name: "Hip-Hop" }))

    expect(await screen.findByRole("heading", { name: "Results for “Hip-Hop”" })).toBeVisible()
    expect(router.state.location.search).toEqual({ q: "Hip-Hop", genre: "hip-hop" })
    expect(spotify.searches).toEqual([
      { query: 'genre:"hip-hop"', types: ["track", "artist"], offset: 0 },
      { query: "Hip-Hop", types: ["album", "playlist"], offset: 0 },
    ])
  })

  it("loads more artists in the genre on a genre tile's search", async () => {
    const { spotify } = await renderBrowse()
    await userEvent.click(screen.getByRole("link", { name: "Hip-Hop" }))

    await userEvent.click(await screen.findByRole("button", { name: "Load more artists" }))

    await waitFor(() => expect(linkNames("Artists")).toHaveLength(20))
    expect(spotify.searches.at(-1)).toEqual({
      query: 'genre:"hip-hop"',
      types: ["artist"],
      offset: 10,
    })
  })

  it("moves between tiles with the arrow keys and searches by a mood's name when its tile is pressed", async () => {
    const { spotify } = await renderBrowse()

    await userEvent.tab()
    await userEvent.tab()
    await userEvent.keyboard("{ArrowDown}")
    expect(screen.getByRole("link", { name: "Focus" })).toHaveFocus()
    await userEvent.keyboard("{Enter}")

    expect(await screen.findByRole("heading", { name: "Results for “Focus”" })).toBeVisible()
    expect(spotify.searches).toEqual([
      { query: "Focus", types: ["track", "artist", "album", "playlist"], offset: 0 },
    ])
  })
})
