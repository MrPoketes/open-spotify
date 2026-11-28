import { Effect, Fiber, Stream } from "effect"
import { use, useEffect, useLayoutEffect, useRef, useState } from "react"
import { RendererRuntimeContext, type RendererServices } from "./renderer-runtime"

interface StreamSnapshot<A> {
  readonly stream: Stream.Stream<A, never, RendererServices>
  readonly value: A
}

// Emitting the value already shown (including initialValue on the first emit)
// keeps the previous snapshot so React skips a redundant re-render.
const updateSnapshot =
  <A>(stream: Stream.Stream<A, never, RendererServices>, value: A, initialValue: unknown) =>
  (current: StreamSnapshot<A> | undefined): StreamSnapshot<A> | undefined => {
    const shown = current?.stream === stream ? current.value : initialValue
    return Object.is(shown, value) ? current : { stream, value }
  }

// Runs the stream while the component is mounted and returns its latest value.
// Passing a different stream starts over from initialValue, so a component can
// load again by creating a new stream.
export function useStreamValue<A, Initial>(
  stream: Stream.Stream<A, never, RendererServices>,
  initialValue: Initial,
): A | Initial {
  const runtime = use(RendererRuntimeContext)
  const [latest, setLatest] = useState<StreamSnapshot<A>>()
  const latestInitial = useRef(initialValue)
  useLayoutEffect(() => {
    latestInitial.current = initialValue
  })

  useEffect(() => {
    const recordValue = (value: A) =>
      Effect.sync(() => setLatest(updateSnapshot(stream, value, latestInitial.current)))
    const subscription = runtime.runFork(Stream.runForEach(stream, recordValue))
    return () => {
      runtime.runFork(Fiber.interrupt(subscription))
    }
  }, [runtime, stream])

  return latest?.stream === stream ? latest.value : initialValue
}
