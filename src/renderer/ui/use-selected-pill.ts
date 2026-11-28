import { useLayoutEffect, useRef } from "react"

type PillMotion = "slide" | "jump"

// Keeps a toggle group's pill under its pressed option. The pill's place is
// written straight to the DOM, so a CSS transition carries it to the new
// option and the options never re-render while it moves.
export function useSelectedPill() {
  const pillRef = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const pill = pillRef.current
    if (pill === null || pill.parentElement === null) {
      return undefined
    }
    const group = pill.parentElement

    // Nothing animates on page load.
    placePill(group, pill, "jump")
    const pressedChanges = new MutationObserver(() => placePill(group, pill, "slide"))
    pressedChanges.observe(group, { subtree: true, attributeFilter: ["data-pressed"] })
    // A resize (the window, the sidebar's divider or collapse, a font swap)
    // moves the options, and a sliding pill would trail behind them.
    const resizes = new ResizeObserver(() => placePill(group, pill, "jump"))
    resizes.observe(group)
    return () => {
      pressedChanges.disconnect()
      resizes.disconnect()
    }
  }, [])

  return pillRef
}

function placePill(group: HTMLElement, pill: HTMLElement, motion: PillMotion) {
  const pressedOption = group.querySelector("[data-pressed]")
  const groupBox = group.getBoundingClientRect()
  // A hidden group has no layout to measure the pill against.
  if (pressedOption === null || groupBox.width === 0) {
    pill.removeAttribute("data-shown")
    return
  }
  const optionBox = pressedOption.getBoundingClientRect()
  const width = `${optionBox.width}px`
  const transform = `translateX(${optionBox.left - groupBox.left - group.clientLeft}px)`
  const shown = pill.hasAttribute("data-shown")
  // Pressing an option in a fitted group also resizes the group, as its label
  // turns bold. By then the pill has its new place, and jumping there would
  // cut the slide short.
  if (shown && pill.style.width === width && pill.style.transform === transform) {
    return
  }
  if (motion === "jump") {
    pill.style.transition = "none"
  }
  pill.style.width = width
  pill.style.transform = transform
  if (!shown) {
    // A hidden pill moves without a transition (see its classes), so it fades
    // in on the pressed option instead of sliding in from where it last stood,
    // as long as the move is committed before it is shown.
    commitStyles(pill)
    pill.setAttribute("data-shown", "")
  }
  if (motion === "jump") {
    commitStyles(pill)
    pill.style.transition = ""
  }
}

// Reading layout makes the browser apply the styles set so far, so a
// transition enabled afterwards starts from them.
function commitStyles(element: HTMLElement) {
  element.getBoundingClientRect()
}
