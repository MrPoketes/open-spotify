import { Effect, Fiber, Stream } from "effect"
import { use, useEffect, useState } from "react"
import { RendererRuntimeContext, type RendererServices } from "./renderer-runtime"
import { useLatestRef } from "./use-latest-ref"

interface StreamSnapshot<A> {
  readonly stream: Stream.Stream<A, never, RendererServices>
  readonly value: A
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
  const latestInitial = useLatestRef(initialValue)
  const latestSnapshot = useLatestRef(latest)

  useEffect(() => {
    const snapshot = latestSnapshot.current
    let shownValue: unknown = snapshot?.stream === stream ? snapshot.value : latestInitial.current
    // A state update that changes nothing can still make React render the
    // component once before it bails out, so a value already shown (including
    // initialValue on the first emit) never reaches setLatest.
    const recordValue = (value: A) =>
      Effect.sync(() => {
        if (Object.is(shownValue, value)) {
          return
        }
        shownValue = value
        setLatest({ stream, value })
      })
    const subscription = runtime.runFork(Stream.runForEach(stream, recordValue))
    return () => {
      runtime.runFork(Fiber.interrupt(subscription))
    }
  }, [runtime, stream, latestInitial, latestSnapshot])

  return latest?.stream === stream ? latest.value : initialValue
}
