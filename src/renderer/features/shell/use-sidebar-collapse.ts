import {
  use,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type AnimationEvent,
  type RefObject,
} from "react"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { saveSetting } from "../../lib/saved-setting"
import { useKeyboardShortcut } from "../shortcuts/use-keyboard-shortcut"

// The toggle, its shortcut, and the rail's expand buttons animate the change.
// The divider follows the pointer, so the changes it makes are instant.
type CollapseMotion = "animated" | "instant"

export interface SidebarCollapse {
  readonly isCollapsed: boolean
  // An animated collapse fades the full sidebar's labels out before the rail
  // takes its place, so for that moment the sidebar is collapsed but still
  // shows its full contents.
  readonly isRailShown: boolean
  readonly isAnimating: boolean
}

// The other width may not show the focused control, such as a section
// heading or a row, which would drop focus to the page. So focus that was in
// the sidebar moves to the toggle, which both widths show.
function useFocusToggleAfterChange(
  sidebarRef: RefObject<HTMLElement | null>,
  toggleRef: RefObject<HTMLButtonElement | null>,
) {
  const isFocusInSidebar = useRef(false)
  // Runs after every render, but acts only after a change noted focus.
  useLayoutEffect(() => {
    if (!isFocusInSidebar.current) return
    isFocusInSidebar.current = false
    toggleRef.current?.focus()
  })
  return useCallback(() => {
    isFocusInSidebar.current = sidebarRef.current?.contains(document.activeElement) === true
  }, [sidebarRef])
}

// A change that reverses one still under way skips the fade it would wait
// for, so text never shows while the width changes.
const nextCollapse = (
  current: SidebarCollapse,
  shouldCollapse: boolean,
  motion: CollapseMotion,
): SidebarCollapse => {
  if (motion === "instant") {
    return { isCollapsed: shouldCollapse, isRailShown: shouldCollapse, isAnimating: false }
  }
  if (shouldCollapse) {
    // An expand still widening has not faded its labels in yet, so the rail
    // can come straight back.
    const isExpanding = current.isAnimating && !current.isCollapsed
    return { isCollapsed: true, isRailShown: isExpanding, isAnimating: true }
  }
  // A collapse undone before the rail showed never narrowed the sidebar, so
  // its labels come straight back instead of waiting for a widening that does
  // not happen.
  return { isCollapsed: false, isRailShown: false, isAnimating: current.isRailShown }
}

// The keyframe names are set in app.css. Every fading part of the sidebar
// reports its own end, so a step that already happened returns the same
// state, which re-renders nothing. A collapse undone before its labels
// faded leaves the full sidebar in place.
const nextAfterFade = (collapse: SidebarCollapse, animationName: string): SidebarCollapse => {
  if (
    animationName === "sidebar-labels-fade-out" &&
    collapse.isCollapsed &&
    !collapse.isRailShown
  ) {
    return { ...collapse, isRailShown: true }
  }
  const isLastStep =
    animationName === "sidebar-labels-fade-in" || animationName === "sidebar-rail-fade-in"
  if (isLastStep && collapse.isAnimating) {
    return { ...collapse, isAnimating: false }
  }
  return collapse
}

export function useSidebarCollapse(
  savedCollapsed: boolean,
  sidebarRef: RefObject<HTMLElement | null>,
  toggleRef: RefObject<HTMLButtonElement | null>,
) {
  const runtime = use(RendererRuntimeContext)
  const [collapse, setCollapse] = useState<SidebarCollapse>({
    isCollapsed: savedCollapsed,
    isRailShown: savedCollapsed,
    isAnimating: false,
  })
  const noteFocus = useFocusToggleAfterChange(sidebarRef, toggleRef)
  const setCollapsed = useCallback(
    (shouldCollapse: boolean, motion: CollapseMotion) => {
      noteFocus()
      setCollapse((current) => nextCollapse(current, shouldCollapse, motion))
      runtime.runFork(saveSetting("sidebarCollapsed", shouldCollapse))
    },
    [runtime, noteFocus],
  )
  const toggleCollapsed = useCallback(
    () => setCollapsed(!collapse.isCollapsed, "animated"),
    [collapse.isCollapsed, setCollapsed],
  )
  useKeyboardShortcut("toggleSidebar", toggleCollapsed)
  const followDivider = useCallback(
    (shouldCollapse: boolean) => setCollapsed(shouldCollapse, "instant"),
    [setCollapsed],
  )
  const finishFade = useCallback((event: AnimationEvent) => {
    setCollapse((current) => nextAfterFade(current, event.animationName))
  }, [])
  const rail = useMemo(
    () => (collapse.isRailShown ? { expand: () => setCollapsed(false, "animated") } : null),
    [collapse.isRailShown, setCollapsed],
  )
  return { collapse, toggleCollapsed, followDivider, finishFade, rail }
}
