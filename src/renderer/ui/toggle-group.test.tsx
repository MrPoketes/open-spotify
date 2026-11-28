import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { useState } from "react"
import { assert, describe, expect, it, vi } from "vitest"
import { resizeObservedElements } from "../lib/fake-resize-observer"
import { ToggleGroup, ToggleGroupItem } from "./toggle-group"

const kinds = ["Playlists", "Albums", "Artists"] as const

function KindFilter() {
  const [kind, setKind] = useState<string | undefined>("Playlists")
  return (
    <ToggleGroup
      aria-label="Filter by kind"
      value={kind === undefined ? [] : [kind]}
      onValueChange={([chosenKind]) => setKind(chosenKind)}
    >
      {kinds.map((name) => (
        <ToggleGroupItem key={name} value={name}>
          {name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

// jsdom does no layout, so a test lays the options out side by side, each
// `optionWidth` wide, inside the group's 2 px padding. The pill takes no space.
// Real options are rarely a whole number of pixels wide, and reading such a
// width back from a style returns it rounded.
const layOutOptions = () => {
  const layout = { optionWidth: 77.296875 }
  const boxOf = (element: HTMLElement) => {
    const optionIndex = screen.queryAllByRole("button").indexOf(element)
    if (optionIndex !== -1) {
      return { x: 2 + optionIndex * layout.optionWidth, width: layout.optionWidth }
    }
    if (screen.queryByRole("group") === element) {
      return { x: 0, width: 4 + kinds.length * layout.optionWidth }
    }
    return { x: 0, width: 0 }
  }
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    return DOMRect.fromRect({ ...boxOf(this), y: 0, height: 28 })
  })
  return layout
}

const pill = () => {
  // oxlint-disable-next-line open-spotify/no-dom-node-access -- the pill is decorative and aria-hidden, so no role or label query reaches it
  const pillElement = screen.getByRole("group").querySelector<HTMLElement>("[aria-hidden]")
  assert(pillElement !== null, "The group has no pill")
  return pillElement
}

// Every style the pill passes through while `change` runs, in order, so a
// test can tell whether its transition was on when it moved. Only the pill
// has an inline style in the group.
const pillStylesDuring = async (change: () => Promise<void> | void) => {
  const oldStyles: Array<string> = []
  const keepOldStyles = (styleChanges: ReadonlyArray<MutationRecord>) =>
    oldStyles.push(...styleChanges.map((styleChange) => styleChange.oldValue ?? ""))
  const styleObserver = new MutationObserver(keepOldStyles)
  styleObserver.observe(screen.getByRole("group"), {
    subtree: true,
    attributeFilter: ["style"],
    attributeOldValue: true,
  })
  await change()
  keepOldStyles(styleObserver.takeRecords())
  styleObserver.disconnect()
  return [...oldStyles.slice(1), pill().getAttribute("style") ?? ""]
}

describe("ToggleGroup", () => {
  it("slides the pill to a newly pressed option", async () => {
    layOutOptions()
    render(<KindFilter />)
    expect(pill()).toHaveStyle({ width: "77.296875px", transform: "translateX(2px)" })

    const styles = await pillStylesDuring(() =>
      userEvent.click(screen.getByRole("button", { name: "Artists" })),
    )

    expect(pill()).toHaveStyle({ width: "77.296875px", transform: "translateX(156.59375px)" })
    expect(styles).not.toContainEqual(expect.stringContaining("transition: none"))
  })

  // A sliding pill would trail behind its option while the sidebar's divider
  // is dragged, then slide to catch up.
  it("moves the pill at once when the group resizes", async () => {
    const layout = layOutOptions()
    render(<KindFilter />)
    await userEvent.click(screen.getByRole("button", { name: "Albums" }))

    layout.optionWidth = 98.046875
    const styles = await pillStylesDuring(resizeObservedElements)

    expect(pill()).toHaveStyle({ width: "98.046875px", transform: "translateX(100.046875px)" })
    expect(styles).toContainEqual(
      expect.stringMatching(/^(?=.*transition: none)(?=.*translateX\(100\.047px\))/),
    )
    expect(pill().style.transition).toBe("")
  })

  // Pressing an option in a group as wide as its labels resizes the group,
  // since the pressed label turns bold.
  it("keeps the slide going when pressing an option also resizes the group", async () => {
    layOutOptions()
    render(<KindFilter />)

    const styles = await pillStylesDuring(async () => {
      await userEvent.click(screen.getByRole("button", { name: "Artists" }))
      resizeObservedElements()
    })

    expect(styles).not.toContainEqual(expect.stringContaining("transition: none"))
  })

  it("hides the pill while no option is pressed", async () => {
    layOutOptions()
    render(<KindFilter />)

    await userEvent.click(screen.getByRole("button", { name: "Playlists" }))

    expect(pill()).not.toHaveAttribute("data-shown")
  })
})
