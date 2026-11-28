import { screen, waitFor } from "@testing-library/react"
import { Effect, Queue, Stream } from "effect"
import { Profiler } from "react"
import { describe, expect, it } from "vitest"
import { fakeMainProcess } from "./fake-main-process"
import { renderScreen } from "./render-screen"
import { useStreamValue } from "./use-stream-value"

function StreamReader({
  stream,
  initialValue,
}: {
  readonly stream: Stream.Stream<string>
  readonly initialValue: string
}) {
  return <p>{useStreamValue(stream, initialValue)}</p>
}

describe("useStreamValue", () => {
  // React can render a component once more before bailing out of a state
  // update that returns the same value, so unchanged emissions must not reach
  // setState at all.
  it("does not re-render when a stream emits the value already shown", async () => {
    const incoming = await Effect.runPromise(Queue.unbounded<string>())
    let delivered = 0
    const stream = Stream.fromQueue(incoming).pipe(
      Stream.tap(() => Effect.sync(() => (delivered += 1))),
    )
    let renders = 0

    await renderScreen(
      <Profiler id="stream reader" onRender={() => (renders += 1)}>
        <StreamReader stream={stream} initialValue="start" />
      </Profiler>,
      fakeMainProcess(),
    )
    expect(screen.getByText("start")).toBeInTheDocument()
    expect(renders).toBe(1)

    Queue.offerUnsafe(incoming, "start")
    await waitFor(() => expect(delivered).toBe(1))

    Queue.offerUnsafe(incoming, "next")
    expect(await screen.findByText("next")).toBeInTheDocument()
    expect(renders).toBe(2)

    Queue.offerUnsafe(incoming, "next")
    await waitFor(() => expect(delivered).toBe(3))

    Queue.offerUnsafe(incoming, "done")
    expect(await screen.findByText("done")).toBeInTheDocument()
    expect(renders).toBe(3)
  })
})
