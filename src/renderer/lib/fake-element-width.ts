import { vi } from "vitest"

// jsdom does no layout, so every element measures 0 px wide. This makes every
// element measure the given width instead, for code that reads clientWidth.
export const fakeElementWidth = (width: number): void => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width)
}
