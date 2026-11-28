import { RuleTester } from "oxlint/plugins-dev"
import { describe, it } from "vitest"
import { noLayoutSizeFakes } from "./no-layout-size-fakes.ts"

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester()

const expectedMessage =
  "Fake element sizes with fakeElementWidth from src/renderer/lib/fake-element-width.ts (extend it for another size) instead of faking a layout getter on an element prototype."

ruleTester.run("no-layout-size-fakes", noLayoutSizeFakes, {
  valid: [
    {
      code: 'vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width)',
      filename: "src/renderer/lib/fake-element-width.ts",
    },
    'Object.defineProperty(mainView, "clientHeight", { value: 600, configurable: true })',
    'vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(box)',
    'vi.spyOn(Storage.prototype, "clientWidth", "get")',
    "Object.defineProperties(HTMLElement.prototype, { focus: { value: focusSpy } })",
  ],
  invalid: [
    {
      code: 'vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(320)',
      filename: "src/renderer/features/artist/artist-page.test.tsx",
      errors: [{ message: expectedMessage }],
    },
    ...[
      'vi.spyOn(Element.prototype, "clientHeight", "get")',
      'vi.spyOn(HTMLElement.prototype, "offsetWidth", "get")',
      'vi.spyOn(HTMLElement.prototype, "offsetHeight", "get")',
      'vi.spyOn(Element.prototype, "scrollWidth", "get")',
      'vi.spyOn(Element.prototype, "scrollHeight", "get")',
      'vi.spyOn(HTMLDivElement.prototype, "clientWidth", "get")',
      'vi.spyOn(window.HTMLElement.prototype, "clientWidth", "get")',
      'vi.spyOn(HTMLElement.prototype, `clientHeight`, "get")',
      'Object.defineProperty(HTMLElement.prototype, "clientWidth", { value: 320 })',
      'Object.defineProperty(Element.prototype, "scrollHeight", { get: () => 900 })',
      "Object.defineProperties(HTMLElement.prototype, { offsetWidth: { value: 320 } })",
    ].map((code) => ({ code, errors: [{ messageId: "noLayoutSizeFakes" }] })),
  ],
})
