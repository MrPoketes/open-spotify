import { act } from "@testing-library/react"

type ResizeCallback = (entries: ReadonlyArray<{ readonly target: Element }>) => void

const observedElements = new Map<ResizeCallback, Set<Element>>()

// jsdom does no layout, so nothing ever resizes on its own, and it has no
// ResizeObserver. This one reports a resize only when a test asks for one.
export class FakeResizeObserver {
  readonly #callback: ResizeCallback
  constructor(callback: ResizeCallback) {
    this.#callback = callback
  }
  observe(element: Element) {
    const elements = observedElements.get(this.#callback) ?? new Set()
    observedElements.set(this.#callback, elements.add(element))
  }
  unobserve(element: Element) {
    const elements = observedElements.get(this.#callback)
    if (!elements) {
      return
    }
    elements.delete(element)
    if (elements.size === 0) {
      observedElements.delete(this.#callback)
    }
  }
  disconnect() {
    observedElements.delete(this.#callback)
  }
}

// An observer left behind by a test must not fire in the next one.
export const resetFakeResizeObserver = () => {
  observedElements.clear()
}

export const resizeObservedElements = () => {
  act(() => {
    for (const [callback, elements] of observedElements) {
      callback([...elements].map((target) => ({ target })))
    }
  })
}
