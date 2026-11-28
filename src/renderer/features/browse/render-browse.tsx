import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen } from "@testing-library/react"
import type { Layer } from "effect"
import { fakeMainProcess } from "../../lib/fake-main-process"
import { fakeRendererRuntime } from "../../lib/fake-renderer-runtime"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { SearchField } from "../search/search-field"
import { searchTestRoute } from "../search/search-test-route"
import type { SpotifyApi } from "../spotify/spotify-api"
import { FakeMainView } from "../track-list/fake-main-view"
import { BrowsePage } from "./browse-page"
import { TileArtworkSearchProvider } from "./tile-artwork-search-provider"

// For tests: Browse and the search its tiles open, under the shared artwork
// search the app shell provides.
export const renderBrowse = async (spotifyApi: Layer.Layer<SpotifyApi>) => {
  const rootRoute = createRootRoute({
    component: () => (
      <TileArtworkSearchProvider>
        <FakeMainView>
          <Outlet />
        </FakeMainView>
        <SearchField />
      </TileArtworkSearchProvider>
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
      value={fakeRendererRuntime({ mainProcess: fakeMainProcess(), spotifyApi })}
    >
      <RouterProvider router={router} />
    </RendererRuntimeContext>,
  )
  await screen.findByRole("heading", { name: "Browse all" })
  return router
}
