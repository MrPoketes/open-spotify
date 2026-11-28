// jsdom has no View Transitions API. This one applies the update after the
// current task, as Chromium does once it has captured the old state, and
// finishes at once. A test can hold transitions mid-animation to check what
// waits for them.
let heldTransitionEnds: Array<() => void> | null = null

const animationEnd = () => {
  const held = heldTransitionEnds
  if (held === null) {
    return Promise.resolve()
  }
  return new Promise<void>((resolve) => held.push(resolve))
}

export const installFakeViewTransitions = () => {
  Object.defineProperty(document, "startViewTransition", {
    value: ({ update }: { readonly update: () => void }) => {
      const updateCallbackDone = Promise.resolve().then(update)
      const end = animationEnd()
      return { updateCallbackDone, finished: updateCallbackDone.then(() => end) }
    },
  })
}

// Every transition started after this call keeps playing until the returned
// function ends them.
export const holdViewTransitions = () => {
  const held: Array<() => void> = []
  heldTransitionEnds = held
  return () => {
    heldTransitionEnds = null
    held.forEach((end) => end())
  }
}

// A test that holds transitions must not leave the next one holding them.
export const resetFakeViewTransitions = () => {
  heldTransitionEnds = null
}
