import { clamp, dt, ease } from './math'
const TAU = 2 * Math.PI
export const mix = (a: number, b: number, s: number) => a + (b - a) * s
export function smooth(t: number) {
  const x = clamp(t, 0, 1)
  return x * x * (3 - 2 * x)
}
// Solve in the sagittal plane. Each leg has a supporting phase and a swing phase.
// The ankle moves rearwards by exactly the distance travelled during support.
export function legPose(phase: number, run: number, pelvis: number, weight: number) {
  const cycle = mix(1.36, 2.94, run),
    support = mix(0.552, 0.298, run)
  const u = phase - Math.floor(phase),
    stance = u < support
  const swing = clamp((u - support) / (1 - support), 0, 1)
  const z = weight * cycle * support * (stance ? u / support - 0.5 : 0.5 - smooth(swing))
  const raise = weight * (0.128 + 0.194 * run) * Math.sin(Math.PI * swing) ** 1.45
  const height = pelvis - 0.082 - raise
  const len = Math.min(0.865, Math.hypot(z, height))
  const bend = Math.acos(len / 0.866)
  const hip = Math.atan2(-z, height) + bend,
    knee = -2 * bend
  const toe = weight * ((stance ? 0.16 * Math.max(0, 1 - u * 16) : -0.56 * Math.sin(TAU * swing)) - 0.02)
  return { hip, knee, foot: toe - hip - knee, z, raise, stance }
}
export class Gait {
  phase = 0
  weight = 0
  run = 0
  air = 0
  landing = 0
  turn = 0
  wasAir = false
  tick(distance: number, grounded: boolean, turn: number) {
    const speed = distance / dt
    this.weight = ease(this.weight, clamp(speed / 0.85, 0, 1), 18, dt)
    this.run = ease(this.run, clamp((speed - 2) / 3.5, 0, 1), 13, dt)
    if (grounded) this.phase = (this.phase + distance / mix(1.36, 2.94, this.run)) % 1
    this.air = ease(this.air, grounded ? 0 : 1, 19, dt)
    this.turn = ease(this.turn, clamp(turn * 6, -1, 1), 10, dt)
    if (this.wasAir && grounded && this.air > 0.35) this.landing = 1
    this.wasAir = !grounded
    this.landing = Math.max(0, this.landing - dt * 4.9)
  }
}
