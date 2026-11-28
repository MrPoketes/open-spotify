import { Effect, Schema } from "effect"
import { use, useCallback, useEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { useKeyboardShortcut } from "../shortcuts/use-keyboard-shortcut"

class WindowFullScreenError extends Schema.TaggedError<WindowFullScreenError>()(
  "WindowFullScreenError",
  { cause: Schema.Defect() },
) {}

// A view transition fails only when its update throws.
class ViewSwitchError extends Schema.TaggedError<ViewSwitchError>()("ViewSwitchError", {
  cause: Schema.Defect(),
}) {}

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

// The view grows out of the now-playing bar and shrinks back into it through
// a view transition, styled in app.css (docs/design.md, Full-screen now
// playing). React must commit inside the update, or the browser would capture
// the old state as the new one.
const switchView = (changeView: () => void, type: "enter-full-screen" | "leave-full-screen") =>
  Effect.tryPromise({
    try: () =>
      document.startViewTransition({ update: () => flushSync(changeView), types: [type] }).finished,
    catch: (cause) => new ViewSwitchError({ cause }),
  }).pipe(Effect.catch((error) => Effect.logWarning("The full-screen view didn't switch", error)))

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
  // Counts the times the view was asked to open or close. A leave that is
  // overtaken, such as by reopening the view while it shrinks, skips its
  // animation, and the window stays in full screen for the latest request.
  const viewRequestCount = useRef(0)

  // Chromium skips a view transition when the window changes size during it,
  // so the window fills the screen before the view grows, and leaves full
  // screen only once the view has shrunk back into the bar.
  const enter = useCallback(() => {
    viewRequestCount.current += 1
    runtime.runFork(
      fillScreen.pipe(Effect.andThen(switchView(() => setFullScreen(true), "enter-full-screen"))),
    )
  }, [runtime])

  const leave = useCallback(() => {
    shouldRestoreFocus.current = true
    viewRequestCount.current += 1
    const leaveRequest = viewRequestCount.current
    runtime.runFork(
      switchView(() => setFullScreen(false), "leave-full-screen").pipe(
        Effect.andThen(
          Effect.suspend(() =>
            viewRequestCount.current === leaveRequest ? leaveFullScreen : Effect.void,
          ),
        ),
      ),
    )
  }, [runtime])

  useKeyboardShortcut("toggleFullScreen", isFullScreen ? leave : enter)

  useEffect(() => {
    if (!isFullScreen) {
      return undefined
    }
    const leaveWithWindow = () => {
      if (document.fullscreenElement === null) {
        leave()
      }
    }
    document.addEventListener("fullscreenchange", leaveWithWindow)
    return () => document.removeEventListener("fullscreenchange", leaveWithWindow)
  }, [isFullScreen, leave])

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
