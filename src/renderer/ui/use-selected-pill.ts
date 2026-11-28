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
    const placePill = pillPlacer(group, pill)

    // Nothing animates on page load.
    placePill("jump")
    const pressedChanges = new MutationObserver(() => placePill("slide"))
    pressedChanges.observe(group, { subtree: true, attributeFilter: ["data-pressed"] })
    // A resize (the window, the sidebar's divider or collapse, a font swap)
    // moves the options, and a sliding pill would trail behind them.
    const resizes = new ResizeObserver(() => placePill("jump"))
    resizes.observe(group)
    return () => {
      pressedChanges.disconnect()
      resizes.disconnect()
    }
  }, [])

  return pillRef
}

// Places the pill under the pressed option, sliding it there or jumping. It
// remembers the place it last set as numbers, because reading it back from
// the pill's style returns it rounded.
function pillPlacer(group: HTMLElement, pill: HTMLElement) {
  let placed = { left: 0, width: 0 }

  return (motion: PillMotion) => {
    const pressedOption = group.querySelector("[data-pressed]")
    const groupBox = group.getBoundingClientRect()
    // A hidden group has no layout to measure the pill against.
    if (pressedOption === null || groupBox.width === 0) {
      pill.removeAttribute("data-shown")
      return
    }
    const optionBox = pressedOption.getBoundingClientRect()
    const left = optionBox.left - groupBox.left - group.clientLeft
    const shown = pill.hasAttribute("data-shown")
    // Pressing an option in a fitted group also resizes the group, as its
    // label turns bold. By then the pill has its new place, and jumping there
    // would cut the slide short.
    if (shown && placed.left === left && placed.width === optionBox.width) {
      return
    }
    placed = { left, width: optionBox.width }
    if (motion === "jump") {
      pill.style.transition = "none"
    }
    pill.style.width = `${optionBox.width}px`
    pill.style.transform = `translateX(${left}px)`
    if (!shown) {
      // A hidden pill moves without a transition (see its classes), so it
      // fades in on the pressed option instead of sliding in from where it
      // last stood, as long as the move is committed before it is shown.
      commitStyles(pill)
      pill.setAttribute("data-shown", "")
    }
    if (motion === "jump") {
      commitStyles(pill)
      pill.style.transition = ""
    }
  }
}

// Reading layout makes the browser apply the styles set so far, so a
// transition enabled afterwards starts from them.
function commitStyles(element: HTMLElement) {
  element.getBoundingClientRect()
}
