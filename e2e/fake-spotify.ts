import {
  expect,
  type BrowserContext,
  type ElectronApplication,
  type Page,
  type Route,
} from "@playwright/test"
import { Effect, Schema } from "effect"
import { HttpBody, HttpClient, HttpClientRequest, HttpMethod } from "effect/http"
import {
  fakeAccessToken,
  spotifyFakeServer,
} from "../src/renderer/features/spotify/spotify-fake-server"
import { spotifyRedirectUri } from "../src/shared/spotify-redirect-uri"
import { serveFakeCoverArt } from "./fake-cover-art"

class FakeSpotifyFulfillError extends Schema.TaggedError<FakeSpotifyFulfillError>()(
  "FakeSpotifyFulfillError",
  { url: Schema.String, cause: Schema.Defect() },
) {}

const answerFromFakeServer = Effect.fn("answerFromFakeServer")(function* (
  fakeServer: HttpClient.HttpClient,
  route: Route,
) {
  const request = route.request()
  const method = request.method()
  if (!HttpMethod.isHttpMethod(method)) {
    return yield* Effect.die(new Error(`Chromium sent an unknown HTTP method: ${method}`))
  }
  const requestBody = request.postDataBuffer()
  const response = yield* fakeServer.execute(
    HttpClientRequest.make(method)(request.url(), {
      headers: request.headers(),
      body: requestBody === null ? HttpBody.empty : HttpBody.uint8Array(requestBody),
    }),
  )
  const body = yield* response.text
  return yield* Effect.tryPromise({
    try: () => route.fulfill({ status: response.status, headers: response.headers, body }),
    catch: (cause) => new FakeSpotifyFulfillError({ url: request.url(), cause }),
  })
})

// Serves api.spotify.com from the same fixtures the renderer's unit tests
// use, by intercepting the window's requests before they leave Chromium.
async function serveFakeWebApi(context: BrowserContext): Promise<void> {
  const fakeServer = await Effect.runPromise(
    Effect.gen(function* () {
      return yield* HttpClient.HttpClient
    }).pipe(Effect.provide(spotifyFakeServer)),
  )
  await context.route("https://api.spotify.com/**", (route) =>
    Effect.runPromise(answerFromFakeServer(fakeServer, route)),
  )
}

// The real Web Playback SDK cannot sign in with the fake access token, and its
// hidden iframe then logs errors a few seconds after login. This stand-in is
// served from the SDK's own URL, so the content security policy still decides
// whether the script may load, and its player never becomes ready.
const fakeWebPlaybackSdkScript = `
window.Spotify = {
  Player: class {
    addListener() { return true }
    connect() { return Promise.resolve(true) }
    disconnect() {}
    setVolume() { return Promise.resolve() }
  },
}
window.onSpotifyWebPlaybackSDKReady()
`

async function serveFakeWebPlaybackSdk(context: BrowserContext): Promise<void> {
  await context.route("https://sdk.scdn.co/spotify-player.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: fakeWebPlaybackSdkScript }),
  )
}

// Login runs in the main process, out of Playwright's network interception,
// so its two ways out are replaced inside the running app: the system browser
// approves the login at once, and fetch answers only Spotify's token endpoint
// and fails everything else, so nothing reaches the network.
async function fakeSpotifyAccounts(electronApp: ElectronApplication): Promise<void> {
  await electronApp.evaluate(
    ({ safeStorage, shell }, { accessToken, redirectUri }) => {
      // CI's Linux machines run no keyring, and without one safeStorage refuses
      // to encrypt unless it may fall back to its built-in key.
      safeStorage.setUsePlainTextEncryption(true)

      const networkFetch = globalThis.fetch
      // Like Spotify, the fake grants every scope the login asks for.
      let grantedScope = ""
      shell.openExternal = async (authorizeUrl) => {
        const authorizeQuery = new URL(authorizeUrl).searchParams
        // Spotify never calls back to a redirect URI the user did not register.
        if (authorizeQuery.get("redirect_uri") !== redirectUri) {
          return
        }
        grantedScope = authorizeQuery.get("scope") ?? ""
        const state = authorizeQuery.get("state") ?? ""
        const callbackUrl = new URL(redirectUri)
        callbackUrl.search = new URLSearchParams({ code: "fake-code", state }).toString()
        await networkFetch(callbackUrl)
      }
      globalThis.fetch = (input) => {
        const url = input instanceof Request ? input.url : String(input)
        if (url !== "https://accounts.spotify.com/api/token") {
          return Promise.reject(new Error(`The end-to-end test blocks ${url}`))
        }
        const tokens = {
          access_token: accessToken,
          refresh_token: "fake-refresh-token",
          expires_in: 3600,
          scope: grantedScope,
        }
        return Promise.resolve(Response.json(tokens))
      }
    },
    { accessToken: fakeAccessToken, redirectUri: spotifyRedirectUri },
  )
}

export async function startFakeSpotify(electronApp: ElectronApplication): Promise<void> {
  await serveFakeWebApi(electronApp.context())
  await serveFakeWebPlaybackSdk(electronApp.context())
  await serveFakeCoverArt(electronApp.context())
  await fakeSpotifyAccounts(electronApp)
}

export async function logInThroughOnboarding(appWindow: Page): Promise<void> {
  await appWindow.getByRole("textbox", { name: "Client ID" }).fill("fake-client-id")
  await appWindow.keyboard.press("Enter")
  await appWindow.getByRole("button", { name: "Log in with Spotify" }).click()
  await expect(appWindow.getByRole("heading", { name: "Hello, Mira Kaelin" })).toBeVisible()
}
