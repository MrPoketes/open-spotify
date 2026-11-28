import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, waitFor, within } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { fakeElementWidth } from "../../lib/fake-element-width"
import { fakeMainProcess } from "../../lib/fake-main-process"
import { fakeRendererRuntime } from "../../lib/fake-renderer-runtime"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { recordingSpotify } from "../search/recording-spotify-search"
import { SearchField } from "../search/search-field"
import { searchTestRoute } from "../search/search-test-route"
import { FakeMainView } from "../track-list/fake-main-view"
import { BrowsePage } from "./browse-page"
import { genreTiles, moodTiles } from "./browse-tiles"

const renderBrowse = async () => {
  const spotify = recordingSpotify()
  const rootRoute = createRootRoute({
    component: () => (
      <>
        <FakeMainView>
          <Outlet />
        </FakeMainView>
        <SearchField />
      </>
    ),
  })
  const browseRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/browse",
    component: BrowsePage,
  })
  const searchRoute = searchTestRoute(rootRoute)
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

type Backgrounds = ReadonlyArray<string | undefined>

const pairedWith = (firsts: Backgrounds, seconds: Backgrounds) =>
  firsts.map((first, index) => [first, seconds[index]] as const)

// The pairs of tiles that sit beside or above one another when a grid of
// tiles wraps after columnCount.
const neighbouringPairs = (backgrounds: Backgrounds, columnCount: number) => {
  const rowCount = Math.ceil(backgrounds.length / columnCount)
  const rows = Array.from({ length: rowCount }, (_, row) =>
    backgrounds.slice(row * columnCount, (row + 1) * columnCount),
  )
  return [
    ...rows.flatMap((row) => pairedWith(row.slice(0, -1), row.slice(1))),
    ...pairedWith(backgrounds.slice(0, -columnCount), backgrounds.slice(columnCount)),
  ]
}

const tileBackgrounds = (listName: string) =>
  within(screen.getByRole("list", { name: listName }))
    .getAllByRole("link")
    .map((tile) => tile.className.match(/bg-tile-[1-6]/)?.[0])

// A card grid fits n cards on a row from n * 160 px plus (n - 1) gaps of
// 24 px. A cycle through the six colors stacks same-colored tiles at six
// columns, and a fixed color per tile did at eight, a maximized window.
const gridWidths = [
  { columnCount: 6, gridWidth: 1104 },
  { columnCount: 8, gridWidth: 1472 },
]

describe("Browse", () => {
  it("shows a tile for every genre and every mood, each in its own grid", async () => {
    await renderBrowse()

    expect(linkNames("Genres")).toEqual(genreTiles.map(({ name }) => name))
    expect(linkNames("Moods")).toEqual(moodTiles.map(({ name }) => name))
  })

  it.each(gridWidths)(
    "gives no tile the color of the tile beside or below it at $columnCount columns",
    async ({ columnCount, gridWidth }) => {
      fakeElementWidth(gridWidth)
      await renderBrowse()

      const backgrounds = tileBackgrounds("Genres")
      const neighbours = neighbouringPairs(backgrounds, columnCount)
      expect(new Set(backgrounds).size).toBe(6)
      expect(neighbours.filter(([first, second]) => first === second)).toEqual([])
    },
  )

  it("searches artists and tracks in the genre and albums and playlists by name when a genre tile is pressed", async () => {
    const { router, spotify } = await renderBrowse()

    await userEvent.click(screen.getByRole("link", { name: "Hip-Hop" }))

    expect(await screen.findByRole("heading", { name: "Results for “Hip-Hop”" })).toBeVisible()
    expect(
      screen.getByText(
        "Artists and tracks in the hip-hop genre, and albums and playlists that mention it.",
      ),
    ).toBeVisible()
    expect(router.state.location.search).toEqual({ q: "Hip-Hop", genre: "hip-hop" })
    expect(spotify.searches).toEqual([
      { query: 'genre:"hip-hop"', types: ["track", "artist"], offset: 0 },
      { query: "Hip-Hop", types: ["album", "playlist"], offset: 0 },
    ])
  })

  it("puts a tile's search into the search field", async () => {
    await renderBrowse()

    await userEvent.click(screen.getByRole("link", { name: "Hip-Hop" }))

    await screen.findByRole("heading", { name: "Results for “Hip-Hop”" })
    expect(screen.getByRole("searchbox", { name: "Search" })).toHaveValue("Hip-Hop")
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
