import { describe, expect, it } from "vitest"
import { findDuplicateCode } from "./duplicate-code.ts"

const risingPanel =
  "transition-[opacity,translate] duration-200 ease-out starting:translate-y-2 starting:opacity-0"

const component = (classNames: ReadonlyArray<string>) =>
  `export const Panel = () => (
    <>
      ${classNames.map((className) => `<div className="${className}" />`).join("\n      ")}
    </>
  )`

describe("findDuplicateCode on short runs of Tailwind classes", () => {
  // AGENTS.md rule 4: the third copy of a class run is extracted instead of
  // pasted, even when each pair of copies is too short to count as duplicated.
  it("reports a run of five classes in three files and names every file", () => {
    const sources = new Map([
      ["src/modal.tsx", component([`fixed inset-0 m-auto ${risingPanel}`])],
      ["src/status.tsx", component(["p-4", `${risingPanel} rounded-large px-4`])],
      ["src/picker.tsx", component([`w-72 ${risingPanel} bg-surface-overlay`])],
    ])

    expect(findDuplicateCode(sources)).toEqual([
      "Tailwind classes repeated in 3 files (duration-200 ease-out starting:opacity-0 starting:translate-y-2 transition-[opacity,translate]): src/modal.tsx:3, src/status.tsx:4, src/picker.tsx:3",
    ])
  })

  it("ignores a run of five classes in only two files", () => {
    const sources = new Map([
      ["src/modal.tsx", component([`fixed inset-0 ${risingPanel}`])],
      ["src/status.tsx", component([`${risingPanel} rounded-large`])],
    ])

    expect(findDuplicateCode(sources)).toEqual([])
  })

  it("reports a run that three files share even when each pair shares more", () => {
    const sources = new Map([
      ["src/modal.tsx", component([`${risingPanel} shadow-overlay rounded-large`])],
      ["src/status.tsx", component([`${risingPanel} shadow-overlay bg-surface`])],
      ["src/picker.tsx", component([`${risingPanel} rounded-large bg-surface`])],
    ])

    expect(findDuplicateCode(sources)).toEqual([
      "Tailwind classes repeated in 3 files (duration-200 ease-out starting:opacity-0 starting:translate-y-2 transition-[opacity,translate]): src/modal.tsx:3, src/status.tsx:3, src/picker.tsx:3",
    ])
  })

  // Here every three of the four files also share one padding class, so
  // intersecting only three lists at a time never yields the run itself.
  it("reports a run in four files that every three of them extend differently", () => {
    const sources = new Map([
      ["src/modal.tsx", component([`${risingPanel} p-2 p-3 p-4`])],
      ["src/status.tsx", component([`${risingPanel} p-1 p-3 p-4`])],
      ["src/picker.tsx", component([`${risingPanel} p-1 p-2 p-4`])],
      ["src/alert.tsx", component([`${risingPanel} p-1 p-2 p-3`])],
    ])

    expect(findDuplicateCode(sources)).toContain(
      "Tailwind classes repeated in 4 files (duration-200 ease-out starting:opacity-0 starting:translate-y-2 transition-[opacity,translate]): src/modal.tsx:3, src/status.tsx:3, src/picker.tsx:3, src/alert.tsx:3",
    )
  })

  it("reports a run once when one of its files also holds a shorter part of it", () => {
    const sources = new Map([
      ["src/modal.tsx", component([`${risingPanel} shadow-overlay`, risingPanel])],
      ["src/status.tsx", component([`fixed ${risingPanel} shadow-overlay`])],
      ["src/picker.tsx", component([`w-72 ${risingPanel} shadow-overlay`])],
    ])

    expect(findDuplicateCode(sources)).toEqual([
      "Tailwind classes repeated in 3 files (duration-200 ease-out shadow-overlay starting:opacity-0 starting:translate-y-2 transition-[opacity,translate]): src/modal.tsx:3, src/status.tsx:3, src/picker.tsx:3",
    ])
  })

  it("ignores a run of plain layout utilities with no variant or arbitrary value", () => {
    const layoutRow = "flex items-center gap-3 px-3 py-2"
    const sources = new Map([
      ["src/menu.tsx", component([`${layoutRow} w-full text-left`])],
      ["src/queue.tsx", component([`${layoutRow} text-sm`])],
      ["src/folders.tsx", component([`h-8 ${layoutRow}`])],
    ])

    expect(findDuplicateCode(sources)).toEqual([])
  })
})
