// jsdom has no View Transitions API. This one applies the update after the
// current task, as Chromium does once it has captured the old state, and
// finishes at once. A test can hold transitions mid-animation to check what
// waits for them.
let isHolding = false
let runningTransitionEnds: Array<() => void> = []

const endRunningTransitions = () => {
  const ends = runningTransitionEnds
  runningTransitionEnds = []
  ends.forEach((end) => end())
}

export const installFakeViewTransitions = () => {
  Object.defineProperty(document, "startViewTransition", {
    value: ({ update }: { readonly update: () => void }) => {
      // Starting a transition skips the one still running, as in Chromium.
      endRunningTransitions()
      const updateCallbackDone = Promise.resolve().then(update)
      const end = isHolding
        ? new Promise<void>((resolve) => runningTransitionEnds.push(resolve))
        : Promise.resolve()
      return { updateCallbackDone, finished: updateCallbackDone.then(() => end) }
    },
  })
}

// Every transition started after this call keeps playing until the returned
// function ends it, or the next transition skips it.
export const holdViewTransitions = () => {
  isHolding = true
  return () => {
    isHolding = false
    endRunningTransitions()
  }
}

// A test that holds transitions must not leave the next one holding them.
export const resetFakeViewTransitions = () => {
  isHolding = false
  runningTransitionEnds = []
}
