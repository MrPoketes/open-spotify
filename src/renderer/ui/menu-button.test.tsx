import { act, render, screen, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { Settings } from "lucide-react"
import { describe, expect, it, onTestFinished, vi } from "vitest"
import { MenuButton } from "./menu-button"
import { MenuItems } from "./menu-items"

const actions = [
  { label: "First", onSelect: () => {} },
  { label: "Second", onSelect: () => {} },
  { label: "Third", onSelect: () => {} },
]

// Opened with the pointer, the menu itself takes focus, a moment after it
// opens, and the arrow keys move from there.
const openWithClick = async () => {
  await userEvent.click(screen.getByRole("button", { name: "Options" }))
  const menu = await screen.findByRole("menu", { name: "Options" })
  await waitFor(() => expect(menu).toHaveFocus())
}

const jsdomFocus: unknown = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "focus")?.value

// Base UI gives focus back after a click outside only where focus() reads its
// preventScroll option, which jsdom's does not.
function focusReadingPreventScroll(this: HTMLElement, options?: FocusOptions) {
  void options?.preventScroll
  if (typeof jsdomFocus === "function") {
    Reflect.apply(jsdomFocus, this, [options])
  }
}

describe("MenuButton", () => {
  // Keyboard users must be able to leave a menu without choosing anything and
  // continue from where they were.
  it("closes on Escape and returns focus to its button", async () => {
    render(<MenuButton label="Options" icon={Settings} items={actions} />)
    const menuButton = screen.getByRole("button", { name: "Options" })

    await openWithClick()
    await userEvent.keyboard("{Escape}")

    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
    expect(menuButton).toHaveFocus()
    expect(menuButton).toHaveAttribute("aria-expanded", "false")
  })

  it("wraps arrow key focus around the ends of the menu", async () => {
    render(<MenuButton label="Options" icon={Settings} items={actions} />)
    screen.getByRole("button", { name: "Options" }).focus()

    await userEvent.keyboard("{ArrowUp}")
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "Third" })).toHaveFocus())

    await userEvent.keyboard("{ArrowDown}")
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "First" })).toHaveFocus())
  })

  it("moves focus to the first item on Home and the last item on End", async () => {
    render(<MenuButton label="Options" icon={Settings} items={actions} />)

    await openWithClick()
    await userEvent.keyboard("{End}")
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "Third" })).toHaveFocus())

    await userEvent.keyboard("{Home}")
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "First" })).toHaveFocus())
  })

  // App-wide shortcuts, such as Alt+Left to go back, listen on the window and
  // must still work while a menu has focus.
  it("leaves arrow keys, Home and End held with Ctrl, Alt or Cmd to app-wide shortcuts", async () => {
    render(<MenuButton label="Options" icon={Settings} items={actions} />)
    await openWithClick()
    await userEvent.keyboard("{ArrowDown}")
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "First" })).toHaveFocus())
    const keysHeardByWindow: Array<string> = []
    const hearKey = (event: KeyboardEvent) => keysHeardByWindow.push(event.key)
    window.addEventListener("keydown", hearKey)
    onTestFinished(() => window.removeEventListener("keydown", hearKey))

    await userEvent.keyboard(
      "{Control>}{ArrowDown}{/Control}{Alt>}{Home}{/Alt}{Meta>}{End}{/Meta}{Alt>}{ArrowLeft}{/Alt}",
    )

    expect(screen.getByRole("menuitem", { name: "First" })).toHaveFocus()
    expect(keysHeardByWindow).toEqual(
      expect.arrayContaining(["ArrowDown", "Home", "End", "ArrowLeft"]),
    )
  })

  // Ctrl+↓ turns the volume down from anywhere in the window.
  it("stays closed when an arrow key is pressed with Ctrl, Alt or Cmd", async () => {
    render(<MenuButton label="Options" icon={Settings} items={actions} />)
    screen.getByRole("button", { name: "Options" }).focus()

    await userEvent.keyboard(
      "{Control>}{ArrowDown}{/Control}{Alt>}{ArrowDown}{/Alt}{Meta>}{ArrowUp}{/Meta}",
    )

    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
  })

  // A menu button is one stop in the page's tab order, so Tab carries on to
  // the next control instead of landing back on the button.
  it("closes on Tab and moves focus on to the next control", async () => {
    render(
      <>
        <MenuButton label="Options" icon={Settings} items={actions} />
        <button type="button">Next</button>
      </>,
    )

    await openWithClick()
    await userEvent.tab()

    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Next" })).toHaveFocus()
  })

  // The button comes just before its menu in the tab order, so Shift+Tab
  // lands on it, and a menu left open there would no longer hear Escape.
  it("closes on Shift+Tab and returns focus to its button", async () => {
    render(<MenuButton label="Options" icon={Settings} items={actions} />)
    const menuButton = screen.getByRole("button", { name: "Options" })

    await openWithClick()
    await userEvent.tab({ shift: true })

    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
    expect(menuButton).toHaveFocus()
    expect(menuButton).toHaveAttribute("aria-expanded", "false")
  })

  // A click elsewhere, such as in the search field, closes the menu, and
  // typing must then go where the click put focus.
  it("leaves focus on the control a click outside moved it to", async () => {
    vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(focusReadingPreventScroll)
    render(
      <>
        <MenuButton label="Options" icon={Settings} items={actions} />
        <input aria-label="Search" />
      </>,
    )
    const searchField = screen.getByRole("textbox", { name: "Search" })

    await openWithClick()
    // A browser focuses the field on the press, while the menu fades out.
    act(() => searchField.focus())
    await userEvent.click(searchField)

    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument())
    expect(searchField).toHaveFocus()
  })

  it("closes when a click lands outside it", async () => {
    render(
      <>
        <MenuButton label="Options" icon={Settings} items={actions} />
        <p>Elsewhere</p>
      </>,
    )

    await openWithClick()
    await userEvent.click(screen.getByText("Elsewhere"))

    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
  })

  // Page header menu buttons hold deferred items such as Add to folder so they
  // do not subscribe to the folder tree while closed.
  it("defers building a deferred menu item until the menu opens", async () => {
    let builds = 0
    const selected: Array<string> = []
    render(
      <MenuButton
        label="Options"
        icon={Settings}
        items={[
          {
            id: "deferred",
            render: (onChoose) => {
              builds += 1
              return (
                <MenuItems
                  items={[{ label: "Deferred action", onSelect: () => selected.push("chosen") }]}
                  onChoose={onChoose}
                />
              )
            },
          },
        ]}
      />,
    )
    expect(builds).toBe(0)

    await openWithClick()
    expect(builds).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole("menuitem", { name: "Deferred action" }))

    expect(selected).toEqual(["chosen"])
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
  })
})
