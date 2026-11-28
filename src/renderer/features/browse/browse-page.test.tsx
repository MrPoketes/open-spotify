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
import { describe, expect, it, vi } from "vitest"
import { fakeMainProcess } from "../../lib/fake-main-process"
import { fakeRendererRuntime } from "../../lib/fake-renderer-runtime"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { recordingSpotify } from "../search/recording-spotify-search"
import { searchTestRoute } from "../search/search-test-route"
import { FakeMainView } from "../track-list/fake-main-view"
import { BrowsePage } from "./browse-page"
import { genreTiles, moodTiles } from "./browse-tiles"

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

const tileBackgrounds = (listName: string) =>
  within(screen.getByRole("list", { name: listName }))
    .getAllByRole("link")
    .map((tile) => tile.className.match(/bg-tile-[1-6]/)?.[0])

describe("Browse", () => {
  it("shows a tile for every genre and every mood, each in its own grid", async () => {
    await renderBrowse()

    expect(linkNames("Genres")).toEqual(genreTiles.map(({ name }) => name))
    expect(linkNames("Moods")).toEqual(moodTiles.map(({ name }) => name))
  })

  // A maximized window fits eight tiles on a row, where a fixed color per tile
  // stacked same-colored tiles.
  it("gives no tile the color of the tile beside or below it", async () => {
    // jsdom does no layout. At this width the card grid fits eight tiles on a row.
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1500)
    await renderBrowse()

    // Sixteen genres make two full rows of eight.
    const backgrounds = tileBackgrounds("Genres")
    const firstRow = backgrounds.slice(0, 8)
    const secondRow = backgrounds.slice(8)
    const neighbours = [
      ...pairedWith(firstRow.slice(0, -1), firstRow.slice(1)),
      ...pairedWith(secondRow.slice(0, -1), secondRow.slice(1)),
      ...pairedWith(firstRow, secondRow),
    ]
    expect(new Set(backgrounds).size).toBe(6)
    expect(neighbours.filter(([first, second]) => first === second)).toEqual([])
  })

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
