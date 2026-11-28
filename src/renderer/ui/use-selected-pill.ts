import { useLayoutEffect, useRef } from "react"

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
    const place = () => placePill(group, pill)

    // Nothing animates on page load: the first place is taken at once.
    pill.style.transition = "none"
    place()
    commitStyles(pill)
    pill.style.transition = ""

    const pressedChanges = new MutationObserver(place)
    pressedChanges.observe(group, { subtree: true, attributeFilter: ["data-pressed"] })
    // A window resize or a font swap moves the options without changing which
    // one is pressed.
    const resizes = new ResizeObserver(place)
    resizes.observe(group)
    return () => {
      pressedChanges.disconnect()
      resizes.disconnect()
    }
  }, [])

  return pillRef
}

function placePill(group: HTMLElement, pill: HTMLElement) {
  const pressedOption = group.querySelector("[data-pressed]")
  if (pressedOption === null || group.clientWidth === 0) {
    pill.removeAttribute("data-shown")
    return
  }
  const groupBox = group.getBoundingClientRect()
  const optionBox = pressedOption.getBoundingClientRect()
  pill.style.width = `${optionBox.width}px`
  pill.style.transform = `translateX(${optionBox.left - groupBox.left - group.clientLeft}px)`
  if (pill.hasAttribute("data-shown")) {
    return
  }
  // A hidden pill moves without a transition (see its classes), so it fades in
  // on the pressed option instead of sliding in from where it last stood. The
  // move has to be committed first, or showing it would start the slide.
  commitStyles(pill)
  pill.setAttribute("data-shown", "")
}

// Reading layout makes the browser apply the styles set so far, so a
// transition enabled afterwards starts from them.
function commitStyles(element: HTMLElement) {
  element.getBoundingClientRect()
}
