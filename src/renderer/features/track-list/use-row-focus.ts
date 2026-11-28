import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react"
import { targetRowForKey } from "../../ui/use-roving-focus"

interface RowFocusOptions {
  readonly rowsRef: RefObject<HTMLElement | null>
  readonly rowCount: number
  // A row to focus as soon as it is rendered.
  readonly initialFocusedIndex: number | undefined
  readonly scrollToIndex: (index: number) => void
}

// Roving focus for a virtualised list. useRovingFocus cannot serve it: a row
// far away is not in the DOM until the list scrolls to it, so focus moves on
// the first render that contains it.
export function useRowFocus({
  rowsRef,
  rowCount,
  initialFocusedIndex,
  scrollToIndex,
}: RowFocusOptions) {
  const [focusedIndex, setFocusedIndex] = useState(initialFocusedIndex ?? 0)
  const focusPending = useRef(initialFocusedIndex !== undefined)
  const latest = useRef({ focusedIndex, rowCount, scrollToIndex })
  useLayoutEffect(() => {
    latest.current = { focusedIndex, rowCount, scrollToIndex }
  })

  // Focus moves in the commit that mounts the row. The row that had focus may
  // have just scrolled out of the DOM, and a passive effect would leave focus
  // on <body> until it ran.
  useLayoutEffect(() => {
    if (!focusPending.current) {
      return
    }
    const row = rowsRef.current?.querySelector<HTMLElement>(`[data-index="${focusedIndex}"]`)
    if (!row) {
      return
    }
    focusPending.current = false
    row.focus()
  })

  // Focuses the row at a position, or the last row if the list is shorter.
  const focusRow = useCallback((index: number) => {
    const { rowCount: count, scrollToIndex: scroll } = latest.current
    const targetRow = Math.min(index, count - 1)
    focusPending.current = true
    setFocusedIndex(targetRow)
    scroll(targetRow)
  }, [])

  // Kept stable across focus changes so memoised rows do not re-render when
  // another row takes focus.
  const onKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const { focusedIndex: current, rowCount: count } = latest.current
      const targetRow = targetRowForKey(event, current, count)
      if (targetRow === undefined) {
        return
      }
      event.preventDefault()
      focusRow(targetRow)
    },
    [focusRow],
  )

  return { focusedIndex, setFocusedIndex, onKeyDown, focusRow }
}
