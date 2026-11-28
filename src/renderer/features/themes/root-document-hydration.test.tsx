import {
  createMemoryHistory,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act } from "@testing-library/react"
import { Effect } from "effect"
import { StrictMode } from "react"
import { hydrateRoot, type Root } from "react-dom/client"
import { renderToString } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import { builtInThemes } from "../../../shared/built-in-themes"
import { DesktopBridge } from "../../lib/desktop-bridge"
import { desktopBridgeOver } from "../../lib/desktop-bridge-fakes"
import { fakeMainProcess } from "../../lib/fake-main-process"
import { Route as rootRoute } from "../../routes/__root"
import { appliedToken } from "./applied-theme-token"
import { restoreSavedTheme } from "./saved-theme"

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: () => <main>Open Spotify</main>,
})

const routeTree = rootRoute.addChildren([indexRoute])

const createTestRouter = async () => {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/"] }),
    defaultPendingComponent: () => null,
  })
  await router.load()
  return router
}

describe("root document hydration", () => {
  let hydratedRoot: Root | null = null

  afterEach(() => {
    act(() => {
      hydratedRoot?.unmount()
    })
    hydratedRoot = null
    document.documentElement.removeAttribute("style")
  })

  // client.tsx runs restoreSavedTheme before hydrateRoot(document, <StartClient />)
  // so the first frame uses the user's colors. Hydrating the root route through
  // RouterProvider exercises the same RootDocument shell without booting the
  // full client entry, and must not log a mismatch or strip the applied theme.
  it("hydrates the root document without a mismatch after restoring the saved theme", async () => {
    const serverRouter = await createTestRouter()
    const serverHtml = renderToString(<RouterProvider router={serverRouter} />)

    document.open()
    document.write(`<!DOCTYPE html>${serverHtml}`)
    document.close()

    await Effect.runPromise(
      Effect.gen(function* () {
        const bridge = yield* DesktopBridge
        yield* bridge.setSetting("themeId", "light")
        yield* restoreSavedTheme
      }).pipe(Effect.provide(desktopBridgeOver(fakeMainProcess()))),
    )

    const clientRouter = await createTestRouter()
    const consoleErrors = vi.spyOn(console, "error").mockImplementation(() => undefined)
    const recoverableErrors: Array<unknown> = []

    act(() => {
      hydratedRoot = hydrateRoot(
        document,
        <StrictMode>
          <RouterProvider router={clientRouter} />
        </StrictMode>,
        {
          onRecoverableError: (error) => {
            recoverableErrors.push(error)
          },
        },
      )
    })

    expect(consoleErrors).not.toHaveBeenCalled()
    expect(recoverableErrors).toEqual([])
    expect(appliedToken("color-canvas")).toBe(builtInThemes.light.tokens["color-canvas"])
    expect(document.documentElement.style.colorScheme).toBe("light")
  })
})
