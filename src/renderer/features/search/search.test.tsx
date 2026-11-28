import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { Effect } from "effect"
import { describe, expect, it } from "vitest"
import { SessionExpired } from "../../../shared/spotify-auth-replies"
import { fakeMainProcess } from "../../lib/fake-main-process"
import { fakeRendererRuntime } from "../../lib/fake-renderer-runtime"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { spotifyApiFakeWith } from "../spotify/spotify-api-fake"
import { FakeMainView } from "../track-list/fake-main-view"
import { recordingSpotify } from "./recording-spotify-search"
import { SearchField } from "./search-field"
import { searchTestRoute } from "./search-test-route"

const spotifyExpiringOnLaterSearchPages = () => ({
  ...recordingSpotify(),
  layer: spotifyApiFakeWith((spotify) => ({
    search: (query, types, offset) =>
      offset === 0 ? spotify.search(query, types, offset) : Effect.fail(new SessionExpired()),
  })),
})

const rootRoute = createRootRoute({
  component: () => (
    <>
      <SearchField />
      <FakeMainView>
        <Outlet />
      </FakeMainView>
    </>
  ),
})
const searchRoute = searchTestRoute(rootRoute)
const albumRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/album/$albumId",
  component: () => <h1>Album</h1>,
})
const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: () => <h1>Home</h1>,
})

const renderSearch = async (spotify = recordingSpotify()) => {
  const router = createRouter({
    routeTree: rootRoute.addChildren([homeRoute, searchRoute, albumRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <RendererRuntimeContext
      value={fakeRendererRuntime({ mainProcess: fakeMainProcess(), spotifyApi: spotify.layer })}
    >
      <RouterProvider router={router} />
    </RendererRuntimeContext>,
  )
  await screen.findByRole("heading", { name: "Home" })
  return { router, spotify }
}

const searchField = () => screen.getByRole("searchbox", { name: "Search" })

const typeSearch = async (text: string) => {
  await userEvent.clear(searchField())
  await userEvent.type(searchField(), text)
}

const allTypes = ["track", "artist", "album", "playlist"]

const trackRows = () =>
  within(screen.getByRole("table", { name: "Tracks" }))
    .getAllByRole("row")
    .slice(1)

const pressWithKeyboard = async (button: HTMLElement) => {
  act(() => button.focus())
  await userEvent.keyboard("{Enter}")
}

const cardLinks = (sectionName: string) =>
  within(screen.getByRole("list", { name: sectionName }))
    .getAllByRole("link")
    .map((card) => card.getAttribute("href"))

describe("Search", () => {
  it("searches once, after the user pauses typing", async () => {
    const { router, spotify } = await renderSearch()

    await typeSearch("glass")

    expect(await screen.findByRole("heading", { name: "Results for “glass”" })).toBeInTheDocument()
    expect(await screen.findByRole("link", { name: /^Glass Harbour/ })).toBeInTheDocument()
    expect(router.state.location.href).toBe("/search?q=glass")
    expect(spotify.searches).toEqual([{ query: "glass", types: allTypes, offset: 0 }])
  })

  it("shows results in sections that link to artist, album, and playlist pages", async () => {
    await renderSearch()

    await typeSearch("the")

    await screen.findByRole("region", { name: "Artists" })
    expect(cardLinks("Artists")).toEqual(["/artist/fake-artist-2", "/artist/fake-artist-4"])
    expect(cardLinks("Albums")).toEqual(["/album/fake-album-2"])
    // The fake also returns a removed playlist, as null, which is left out.
    expect(cardLinks("Playlists")).toEqual(["/playlist/fake-playlist-big-archive"])
    expect(screen.queryByRole("region", { name: "Tracks" })).toBeNull()
  })

  it("loads the next ten results of one section when Load more is pressed", async () => {
    const { spotify } = await renderSearch()
    await typeSearch("quiet")
    const tracks = await screen.findByRole("region", { name: "Tracks" })
    expect(trackRows()).toHaveLength(10)

    await userEvent.click(within(tracks).getByRole("button", { name: "Load more tracks" }))

    await waitFor(() => expect(trackRows()).toHaveLength(20))
    expect(spotify.searches.at(-1)).toEqual({ query: "quiet", types: ["track"], offset: 10 })
  })

  it("keeps the loaded results and offers Retry when Load more fails", async () => {
    await renderSearch(recordingSpotify({ failFirstAtOffset: 10 }))
    await typeSearch("quiet")
    const tracks = await screen.findByRole("region", { name: "Tracks" })

    await userEvent.click(within(tracks).getByRole("button", { name: "Load more tracks" }))
    const alert = await within(tracks).findByRole("alert")
    expect(alert).toHaveTextContent("More tracks didn't load.")
    expect(trackRows()).toHaveLength(10)
    await userEvent.click(within(alert).getByRole("button", { name: "Retry" }))

    await waitFor(() => expect(trackRows()).toHaveLength(20))
  })

  it("goes to the login screen when Load more finds the session has expired", async () => {
    const { router } = await renderSearch(spotifyExpiringOnLaterSearchPages())
    await typeSearch("quiet")
    const tracks = await screen.findByRole("region", { name: "Tracks" })

    await userEvent.click(within(tracks).getByRole("button", { name: "Load more tracks" }))

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"))
    expect(router.state.location.search).toEqual({ sessionExpired: true })
  })

  it("moves focus to Retry when the page Load more asked for fails", async () => {
    await renderSearch(recordingSpotify({ failFirstAtOffset: 10 }))
    await typeSearch("quiet")
    const tracks = await screen.findByRole("region", { name: "Tracks" })

    await pressWithKeyboard(within(tracks).getByRole("button", { name: "Load more tracks" }))

    expect(await within(tracks).findByRole("button", { name: "Retry" })).toHaveFocus()
  })

  it("moves focus to Load more when Retry asks for the page again", async () => {
    await renderSearch(recordingSpotify({ failFirstAtOffset: 10 }))
    await typeSearch("quiet")
    const tracks = await screen.findByRole("region", { name: "Tracks" })
    await userEvent.click(within(tracks).getByRole("button", { name: "Load more tracks" }))

    await pressWithKeyboard(await within(tracks).findByRole("button", { name: "Retry" }))

    await waitFor(() => expect(trackRows()).toHaveLength(20))
    expect(within(tracks).getByRole("button", { name: "Load more tracks" })).toHaveFocus()
  })

  it("moves focus to the first new result when the last page loads", async () => {
    await renderSearch(recordingSpotify({ lastTracksPageAt: 10 }))
    await typeSearch("quiet")
    const tracks = await screen.findByRole("region", { name: "Tracks" })

    await pressWithKeyboard(within(tracks).getByRole("button", { name: "Load more tracks" }))

    await waitFor(() => expect(trackRows()).toHaveLength(20))
    expect(within(tracks).queryByRole("button", { name: "Load more tracks" })).toBeNull()
    expect(trackRows()[10]).toHaveFocus()
  })

  it("says so when nothing matches the query", async () => {
    await renderSearch()

    await typeSearch("zzz")

    expect(await screen.findByText("No results for “zzz”.")).toBeInTheDocument()
    expect(screen.queryByRole("region")).toBeNull()
  })

  it("asks for a query before anything is typed", async () => {
    const { router } = await renderSearch()

    await router.navigate({ to: "/search" })

    expect(
      await screen.findByText("Search for tracks, artists, albums, and playlists."),
    ).toBeInTheDocument()
  })

  it("shows the results after Retry when the search failed", async () => {
    await renderSearch(recordingSpotify({ failFirstAtOffset: 0 }))
    await typeSearch("glass")

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent("Search didn't load.")
    await userEvent.click(within(alert).getByRole("button", { name: "Retry" }))

    expect(await screen.findByRole("link", { name: /^Glass Harbour/ })).toBeInTheDocument()
  })

  // Each query's search takes its own time, so an older one can finish last.
  it("keeps showing the latest query's results when an earlier search answers later", async () => {
    const spotify = recordingSpotify({ slowQuery: "quiet" })
    await renderSearch(spotify)
    await typeSearch("quiet")
    await waitFor(() => expect(screen.getByText("Searching…")).toBeInTheDocument())

    await typeSearch("glass")
    await screen.findByRole("link", { name: /^Glass Harbour/ })
    spotify.releaseSlowSearch()
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(screen.getByRole("heading", { name: "Results for “glass”" })).toBeInTheDocument()
    expect(screen.queryByRole("region", { name: "Tracks" })).toBeNull()
  })

  it("shows the query of the search the user returns to with Back", async () => {
    const { router } = await renderSearch()
    await typeSearch("glass")
    await userEvent.click(await screen.findByRole("link", { name: /^Glass Harbour/ }))
    await screen.findByRole("heading", { name: "Album" })
    await typeSearch("quiet")
    await screen.findByRole("heading", { name: "Results for “quiet”" })

    router.history.back()
    await screen.findByRole("heading", { name: "Album" })
    router.history.back()

    expect(await screen.findByRole("heading", { name: "Results for “glass”" })).toBeInTheDocument()
    expect(searchField()).toHaveValue("glass")
  })

  // A genre comes from a Browse tile, and what the user types is a search of
  // their own.
  it("drops a Browse tile's genre when the user types a new query", async () => {
    const { router, spotify } = await renderSearch()
    await router.navigate({ to: "/search", search: { q: "Hip-Hop", genre: "hip-hop" } })
    await screen.findByRole("heading", { name: "Results for “Hip-Hop”" })

    await typeSearch("glass")

    expect(await screen.findByRole("heading", { name: "Results for “glass”" })).toBeVisible()
    expect(router.state.location.search).toEqual({ q: "glass" })
    expect(spotify.searches.at(-1)).toEqual({ query: "glass", types: allTypes, offset: 0 })
  })

  it("empties the field when the user leaves search for another page", async () => {
    await renderSearch()
    await typeSearch("glass")

    await userEvent.click(await screen.findByRole("link", { name: /^Glass Harbour/ }))

    await screen.findByRole("heading", { name: "Album" })
    expect(searchField()).toHaveValue("")
  })

  it("stays on another page when the field is cleared there before its search is sent", async () => {
    const { router } = await renderSearch()
    await typeSearch("glass")
    await userEvent.click(await screen.findByRole("link", { name: /^Glass Harbour/ }))
    await screen.findByRole("heading", { name: "Album" })
    await userEvent.type(searchField(), "quiet")
    await userEvent.keyboard("{Escape}")
    // Long enough for the waiting search to have been sent, if it was.
    await new Promise((resolve) => setTimeout(resolve, 400))

    expect(router.state.location.pathname).toBe("/album/fake-album-0")
    router.history.back()

    expect(await screen.findByRole("heading", { name: "Results for “glass”" })).toBeInTheDocument()
    expect(searchField()).toHaveValue("glass")
  })

  // The field sends the trimmed query, which must not replace the text the
  // user is still typing when its page opens.
  it("keeps typing intact while the search it sent opens", async () => {
    await renderSearch()
    await typeSearch("glass ")
    await screen.findByRole("heading", { name: "Results for “glass”" })

    await userEvent.type(searchField(), "harbour")

    expect(searchField()).toHaveValue("glass harbour")
  })

  it("drops a search still waiting to be sent when the user opens another page", async () => {
    const { router } = await renderSearch()
    await typeSearch("glass")
    const album = await screen.findByRole("link", { name: /^Glass Harbour/ })

    await userEvent.type(searchField(), "y")
    await userEvent.click(album)
    await screen.findByRole("heading", { name: "Album" })
    // Long enough for the waiting search to have been sent, if it was.
    await new Promise((resolve) => setTimeout(resolve, 400))

    expect(router.state.location.pathname).toBe("/album/fake-album-0")
  })

  it("focuses the search field when / is pressed outside a text field", async () => {
    await renderSearch()

    expect(searchField()).toHaveAttribute("aria-keyshortcuts", "/")
    await userEvent.keyboard("/")

    expect(searchField()).toHaveFocus()
    expect(searchField()).toHaveValue("")
  })

  // Queries such as "AC/DC" contain a slash.
  it("types / into a text field instead of taking it as the shortcut", async () => {
    await renderSearch()

    await userEvent.type(searchField(), "AC/DC")

    expect(searchField()).toHaveValue("AC/DC")
  })

  it("clears the field and the results when Escape is pressed", async () => {
    await renderSearch()
    await typeSearch("glass")
    await screen.findByRole("link", { name: /^Glass Harbour/ })

    await userEvent.keyboard("{Escape}")

    expect(searchField()).toHaveValue("")
    expect(
      await screen.findByText("Search for tracks, artists, albums, and playlists."),
    ).toBeInTheDocument()
  })

  it("drops a search still waiting to be sent when the field is cleared", async () => {
    await renderSearch()
    await typeSearch("glass")
    await screen.findByRole("link", { name: /^Glass Harbour/ })

    await userEvent.type(searchField(), "y")
    await userEvent.keyboard("{Escape}")
    // Long enough for the waiting search to have been sent, if it was.
    await new Promise((resolve) => setTimeout(resolve, 400))

    expect(searchField()).toHaveValue("")
    expect(screen.getByText("Search for tracks, artists, albums, and playlists.")).toBeVisible()
  })

  it("clears the field and the results when the clear button is pressed", async () => {
    await renderSearch()
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull()
    await typeSearch("glass")
    await screen.findByRole("link", { name: /^Glass Harbour/ })

    await userEvent.click(screen.getByRole("button", { name: "Clear search" }))

    expect(searchField()).toHaveValue("")
    expect(searchField()).toHaveFocus()
    expect(
      await screen.findByText("Search for tracks, artists, albums, and playlists."),
    ).toBeInTheDocument()
  })
})
