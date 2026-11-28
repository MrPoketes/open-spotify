// jsdom runs no CSS animations and has no AnimationEvent. Without one, React
// listens for `webkitAnimationEnd` instead of `animationend`, and an event a
// test fires would lose the name of the animation that ended.
class FakeAnimationEvent extends Event {
  readonly animationName: string
  constructor(type: string, init: EventInit & { readonly animationName?: string } = {}) {
    super(type, init)
    this.animationName = init.animationName ?? ""
  }
}

Object.defineProperty(window, "AnimationEvent", { value: FakeAnimationEvent })
