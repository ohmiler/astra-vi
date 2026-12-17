import { random } from './math'
import type { Bout, Command } from './boxing'

// Each pedestrian has a persistent temperament. Decisions are made on delayed
// observations of the other fighter's animation, never on the player's key press.
export class StreetBrain {
  private wait = 0
  private cooldown = 0
  private seen = 0
  private side = 1
  private plan: Command = {}
  private rng: () => number
  private previousHits = 0
  private counter = 0
  private pauses = 0
  get maxHealth() {
    return [72, 85, 94][this.style]
  }
  private hurt = 0
  constructor(
    readonly style: number,
    seed: number,
  ) {
    this.rng = random(seed)
    this.side = this.rng() > 0.5 ? 1 : -1
    this.wait = 12 + Math.floor(this.rng() * 11)
  }
  choose(b: Bout, clear: boolean): Command {
    const p = b.rival,
      q = b.hero
    const d = Math.max(0.001, b.distance)
    const x = (q.x - p.x) / d,
      z = (q.z - p.z) / d
    const move = (front: number, side: number) => ({
      x: x * front - z * side,
      z: z * front + x * side,
    })
    if (this.cooldown > 0) this.cooldown--
    if (this.counter > 0) this.counter--
    if (this.hurt > 0) this.hurt--
    if (q.hits !== this.previousHits) {
      this.previousHits = q.hits
      this.hurt = 39 + Math.floor(this.rng() * 23)
      this.side *= -1
      this.wait = 0
    }
    if (!clear) {
      this.seen = 0
      this.wait = 0
      return move(0.04, 0.23 * this.side)
    }
    if (!p.free) {
      this.wait = 0
      this.seen = 0
      return {}
    }
    this.seen = q.winding ? this.seen + 1 : 0
    if (
      (p.notice === 'block' ||
        p.notice === 'parry' ||
        q.notice === 'miss' ||
        p.notice === 'evade') &&
      p.noticeLeft > 27
    ) {
      this.counter = 23
      if (p.noticeLeft === 33) this.wait = 0
    }
    if (--this.wait > 0) return this.plan
    const cautious = this.style === 0
    const quick = this.style === 2
    const select = (cmd: Command, ticks: number) => {
      this.wait = ticks
      this.plan = { x: cmd.x, z: cmd.z, guard: cmd.guard }
      return cmd
    }
    if (this.rng() < 0.22) this.side *= -1
    if (p.stamina < 18 || (this.hurt > 0 && p.health < 29 && d < 1.27 && !quick)) {
      return select(move(-0.54, 0.29 * this.side), 19)
    }
    if (this.seen >= (quick ? 5 : 7) && d < 1.62 && this.rng() < (cautious ? 0.88 : 0.57)) {
      if (p.stamina >= 39 && this.rng() < 0.47) {
        return select({ ...move(-0.38, 0.92 * this.side), move: 'dodge' }, 13)
      }
      return select({ guard: true }, Math.max(12, q.contact - q.age + 4))
    }
    if (this.hurt > 0 && d < 1.43 && this.rng() < (cautious ? 0.62 : 0.33)) {
      return select({ guard: true, ...move(-0.32, 0.48 * this.side) }, 16)
    }
    if (this.counter && d < 1.42 && p.stamina >= 15 && this.cooldown < 29) {
      this.counter = 0
      this.cooldown = 64
      return select({ move: 'quick' }, 8)
    }
    if (d > 1.36) {
      const pace = d > 2.05 ? 0.87 : 0.59
      return select(move(pace, this.side * (d > 2 ? 0.08 : 0.21)), 8)
    }
    if (!this.cooldown && p.stamina >= 18) {
      const power = p.stamina >= 32 && (q.state === 'guard' || this.rng() < (quick ? 0.21 : 0.41))
      this.cooldown =
        (power ? 86 : 62) + (cautious ? 17 : quick ? -6 : 3) + Math.floor(this.rng() * 14)
      this.pauses = 0
      return select({ move: power ? 'power' : 'quick' }, 9)
    }
    this.pauses++
    if (this.pauses < 3 && p.stamina > 28 && this.rng() < 0.44) return select({ guard: true }, 11)
    return select(move(d < 1.1 ? -0.34 : 0.092, 0.46 * this.side), 10)
  }
}
