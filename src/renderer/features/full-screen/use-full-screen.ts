import { Effect, Schema } from "effect"
import { use, useCallback, useEffect, useRef, useState } from "react"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { useKeyboardShortcut } from "../shortcuts/use-keyboard-shortcut"

class WindowFullScreenError extends Schema.TaggedError<WindowFullScreenError>()(
  "WindowFullScreenError",
  { cause: Schema.Defect() },
) {}

// The view still opens inside the window when the window cannot fill the
// screen, so a refusal is only logged.
const fillScreen = Effect.tryPromise({
  try: () => document.documentElement.requestFullscreen(),
  catch: (cause) => new WindowFullScreenError({ cause }),
}).pipe(Effect.catch((error) => Effect.logWarning("The window didn't go full screen", error)))

// Leaves alone a window the user made full screen from the operating system,
// which has no full-screen element.
const leaveFullScreen = Effect.suspend(() =>
  document.fullscreenElement === null
    ? Effect.void
    : Effect.tryPromise({
        try: () => document.exitFullscreen(),
        catch: (cause) => new WindowFullScreenError({ cause }),
      }),
).pipe(Effect.catch((error) => Effect.logWarning("The window didn't leave full screen", error)))

// Whether the full-screen now-playing view is open. Opening it also makes the
// window fill the screen, and the view closes whenever the window stops
// filling it, such as from the operating system's own controls.
export function useFullScreen() {
  const runtime = use(RendererRuntimeContext)
  const [isFullScreen, setFullScreen] = useState(false)
  // Leaving removes the view, so focus goes back to the button that opened
  // it instead of dropping to the start of the page.
  const fullScreenButtonRef = useRef<HTMLButtonElement>(null)
  const shouldRestoreFocus = useRef(false)

  const enter = useCallback(() => {
    setFullScreen(true)
    runtime.runFork(fillScreen)
  }, [runtime])

  const leave = useCallback(() => {
    shouldRestoreFocus.current = true
    setFullScreen(false)
    runtime.runFork(leaveFullScreen)
  }, [runtime])

  useKeyboardShortcut("toggleFullScreen", isFullScreen ? leave : enter)

  useEffect(() => {
    if (!isFullScreen) {
      return undefined
    }
    const leaveWithWindow = () => {
      if (document.fullscreenElement === null) {
        shouldRestoreFocus.current = true
        setFullScreen(false)
      }
    }
    document.addEventListener("fullscreenchange", leaveWithWindow)
    return () => document.removeEventListener("fullscreenchange", leaveWithWindow)
  }, [isFullScreen])

  useEffect(() => {
    if (!isFullScreen && shouldRestoreFocus.current) {
      shouldRestoreFocus.current = false
      fullScreenButtonRef.current?.focus()
    }
  }, [isFullScreen])

  // Logging out unmounts the app shell, and the login screen must not be
  // left filling the screen.
  useEffect(
    () => () => {
      runtime.runFork(leaveFullScreen)
    },
    [runtime],
  )

  return { isFullScreen, enter, leave, fullScreenButtonRef }
}
