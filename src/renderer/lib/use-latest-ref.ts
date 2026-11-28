import { useLayoutEffect, useRef, type RefObject } from "react"

// Keeps the latest value in a ref updated synchronously after commit so a
// stable callback passed to memoised rows can read current props or state
// without changing identity. React's useEffectEvent does not fit because
// callbacks it returns may not be passed as props.
export function useLatestRef<A>(value: A): RefObject<A> {
  const latest = useRef(value)
  useLayoutEffect(() => {
    latest.current = value
  })
  return latest
}
