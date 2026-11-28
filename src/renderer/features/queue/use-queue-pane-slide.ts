import { useCallback, useState, type TransitionEvent } from "react"

// "closing" keeps the pane on screen while it slides out.
export type QueuePaneSlide = "closed" | "opening" | "open" | "closing"

// A change that reverses a slide still under way turns it around from where
// it is, since the slide is a CSS transition.
const slideTowards = (slide: QueuePaneSlide, isOpen: boolean): QueuePaneSlide => {
  if (isOpen) {
    return slide === "closed" || slide === "closing" ? "opening" : slide
  }
  return slide === "open" || slide === "opening" ? "closing" : slide
}

const slideAfterTransition = (slide: QueuePaneSlide): QueuePaneSlide => {
  if (slide === "opening") return "open"
  if (slide === "closing") return "closed"
  return slide
}

// The slide is a transition of the pane slot's width, so React renders as it
// starts and ends, never per frame.
export function useQueuePaneSlide(isOpen: boolean) {
  const [slide, setSlide] = useState<QueuePaneSlide>("closed")
  const nextSlide = slideTowards(slide, isOpen)
  // Adjusting the state while rendering mounts the pane in the same commit
  // that opens it, so the shell's effect can move focus into it.
  if (nextSlide !== slide) {
    setSlide(nextSlide)
  }
  // The pane's controls run color transitions of their own, whose ends bubble
  // up too. Nothing in the pane but its slot changes width.
  const finishSlide = useCallback((event: TransitionEvent) => {
    if (event.propertyName !== "width") return
    setSlide(slideAfterTransition)
  }, [])
  return { slide, finishSlide }
}
