import { useLayoutEffect, useState } from "react"

// An element's width in pixels, measured again whenever it resizes. It reads
// 0 until the element mounts.
export function useElementWidth() {
  const [element, setElement] = useState<HTMLElement | null>(null)
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    if (element === null) {
      return undefined
    }
    const measure = () => setWidth(element.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])

  return { elementRef: setElement, width }
}
