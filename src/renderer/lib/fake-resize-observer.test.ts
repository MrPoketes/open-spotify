import { describe, expect, it } from "vitest"
import { FakeResizeObserver, resizeObservedElements } from "./fake-resize-observer"

describe("FakeResizeObserver", () => {
  // Libraries such as @tanstack/virtual-core clean up with unobserve instead
  // of disconnect, so leaving an empty entry would keep firing stale callbacks.
  it("stops notifying a callback once its last observed element is unobserved", () => {
    let calls = 0
    const observer = new FakeResizeObserver(() => {
      calls += 1
    })
    const element = document.createElement("div")

    observer.observe(element)
    observer.unobserve(element)
    resizeObservedElements()

    expect(calls).toBe(0)
  })
})
