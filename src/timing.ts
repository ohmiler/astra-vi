import { clamp, dt } from './math'
/** A pause from inside a step (for example time expiry) also drops the pending remainder. */
export class FixedClock {
  remainder = 0
  reset() {
    this.remainder = 0
  }
  advance(elapsed: number, paused: () => boolean, tick: () => void) {
    let steps = 0
    this.remainder += clamp(elapsed, 0, 0.12)
    while (this.remainder >= dt && !paused()) {
      this.remainder -= dt
      tick()
      steps++
    }
    if (paused()) this.reset()
    return { steps, alpha: this.remainder / dt }
  }
}
