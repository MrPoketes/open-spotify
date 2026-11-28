// jsdom has no Fullscreen API. This one keeps which element fills the screen
// and announces each change as Chromium does, so a test can also leave full
// screen the way the operating system would, behind the page's back.
let fullscreenElement: Element | null = null

const changeFullscreenElement = (element: Element | null) => {
  fullscreenElement = element
  document.dispatchEvent(new Event("fullscreenchange"))
}

export const installFakeFullscreen = () => {
  Object.defineProperty(document, "fullscreenElement", { get: () => fullscreenElement })
  Object.defineProperty(Element.prototype, "requestFullscreen", {
    value(this: Element) {
      changeFullscreenElement(this)
      return Promise.resolve()
    },
  })
  Object.defineProperty(document, "exitFullscreen", {
    value: () => {
      changeFullscreenElement(null)
      return Promise.resolve()
    },
  })
}

// A test that ends in full screen must not start the next one there.
export const resetFakeFullscreen = () => {
  fullscreenElement = null
}
