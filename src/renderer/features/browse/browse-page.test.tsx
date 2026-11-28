import { screen, waitFor, within } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { beforeEach, describe, expect, it } from "vitest"
import { fakeElementWidth } from "../../lib/fake-element-width"
import { installFakeIntersectionObserver } from "../../lib/fake-intersection-observer"
import { recordingSpotify } from "../search/recording-spotify-search"
import { genreTiles, moodTiles } from "./browse-tiles"
import { renderBrowse } from "./render-browse"

// The tiles' artwork searches start only once a test scrolls the tiles into
// view, so the searches these tests record are the ones a tile opens.
beforeEach(installFakeIntersectionObserver)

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
    await renderBrowse(recordingSpotify().layer)

    expect(linkNames("Genres")).toEqual(genreTiles.map(({ name }) => name))
    expect(linkNames("Moods")).toEqual(moodTiles.map(({ name }) => name))
  })

  it.each(gridWidths)(
    "gives no tile the color of the tile beside or below it at $columnCount columns",
    async ({ columnCount, gridWidth }) => {
      fakeElementWidth(gridWidth)
      await renderBrowse(recordingSpotify().layer)

      const backgrounds = tileBackgrounds("Genres")
      const neighbours = neighbouringPairs(backgrounds, columnCount)
      expect(new Set(backgrounds).size).toBe(6)
      expect(neighbours.filter(([first, second]) => first === second)).toEqual([])
    },
  )

  it("searches artists and tracks in the genre and albums and playlists by name when a genre tile is pressed", async () => {
    const spotify = recordingSpotify()
    const router = await renderBrowse(spotify.layer)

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
    await renderBrowse(recordingSpotify().layer)

    await userEvent.click(screen.getByRole("link", { name: "Hip-Hop" }))

    await screen.findByRole("heading", { name: "Results for “Hip-Hop”" })
    expect(screen.getByRole("searchbox", { name: "Search" })).toHaveValue("Hip-Hop")
  })

  it("loads more artists in the genre on a genre tile's search", async () => {
    const spotify = recordingSpotify()
    await renderBrowse(spotify.layer)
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
    const spotify = recordingSpotify()
    await renderBrowse(spotify.layer)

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
