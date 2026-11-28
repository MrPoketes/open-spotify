import { useEffect, useState } from "react"

// Long enough to reach for a control after moving the pointer, short enough
// that the controls are gone before the eye settles on the artwork.
const idleAfterMs = 3000

// Whether the pointer has rested for a while. Moving it, pressing a button,
// or pressing a key wakes it.
export function usePointerIdle() {
  const [isIdle, setIdle] = useState(false)

  useEffect(() => {
    let idleTimer = setTimeout(() => setIdle(true), idleAfterMs)
    const wake = () => {
      setIdle(false)
      clearTimeout(idleTimer)
      idleTimer = setTimeout(() => setIdle(true), idleAfterMs)
    }
    const wakingEvents = ["pointermove", "pointerdown", "keydown"] as const
    for (const event of wakingEvents) {
      window.addEventListener(event, wake)
    }
    return () => {
      clearTimeout(idleTimer)
      for (const event of wakingEvents) {
        window.removeEventListener(event, wake)
      }
    }
  }, [])

  return isIdle
}
