import { V, clamp, at } from './math'

export type Occupant = { pos: V; speed: number; length: number; radius: number }
export const inner = 2.42,
  outer = 5.69
export type Merge = { start: number; from: number; to: number; span: number }

// The target lane must accommodate a moving rear car as well as the current lead.
export function canMerge(here: V, f: V, lateral: number, speed: number, traffic: Occupant[]) {
  return !traffic.some(({ pos, speed: other, length, radius }) => {
    if (Math.abs(pos.y - here.y) > 2.25) return false
    const x = pos.x - here.x,
      z = pos.z - here.z
    const side = -x * f.z + z * f.x
    if (Math.abs(side - lateral) > radius + 1.15) return false
    const along = x * f.x + z * f.z
    const back = length + 5 + Math.max(0, other) * 1.28
    const ahead = length + 7 + Math.max(0, speed) * 1.25
    return along >= -back && along <= ahead
  })
}
export function shiftLane(move: Merge, travel: number, pos: V, tangent: V) {
  const t = clamp((travel - move.start) / move.span, 0, 1)
  // Quintic smoothstep has zero lateral velocity and acceleration at both ends.
  const h = t * t * t * (10 + t * (6 * t - 15))
  const right = at(-tangent.z, tangent.x).normalize()
  pos.addScaledVector(right, (move.from - move.to) * (1 - h))
  tangent
    .addScaledVector(right, ((move.to - move.from) * 30 * t * t * (1 - t) ** 2) / move.span)
    .normalize()
  return t >= 1
}

// Predict a crossing while there is still time to brake. Reject motion on
// a different deck and a crossing that clears well ahead of the bumper.
export function crossingGap(
  pos: V,
  forward: V,
  speed: number,
  half: number,
  other: V,
  velocity: V,
  radius: number,
) {
  if (Math.abs(other.y - pos.y) > 2.2) return Infinity
  const dx = other.x - pos.x,
    dz = other.z - pos.z
  const along = dx * forward.x + dz * forward.z
  const lateral = dx * forward.z - dz * forward.x
  const sideRate = velocity.x * forward.z - velocity.z * forward.x
  if (along < 0.1 || along > 42 || Math.abs(sideRate) < 0.35 || sideRate * lateral >= 0)
    return Infinity
  const time = Math.max(0, (Math.abs(lateral) - radius - 1.08) / Math.abs(sideRate))
  if (time > 2.15) return Infinity
  const gap = along + time * (velocity.x * forward.x + velocity.z * forward.z) - half - radius
  const clear = (Math.abs(lateral) + radius + 1.08) / Math.abs(sideRate)
  if (gap < -half || clear * Math.max(speed, 2.5) < gap - 2 || time * speed > gap + 2 * half + 1)
    return Infinity
  return Math.max(0, gap)
}

// Acceleration is continuous in regular driving. Imminent stops can bypass the comfort limit.
export function speedStep(target: number, speed: number, prev: number, gas: number, dt: number) {
  const change = (target - speed) / dt
  const brake = target < 0.1 ? 8.7 : 5.2
  const response = clamp(change, -brake, gas)
  const accel = target < speed - 0.45 ? response : clamp(response, prev - 13 * dt, prev + 6.5 * dt)
  const next = change > 0 ? clamp(accel, 0, change) : clamp(accel, change, 0)
  return { speed: Math.max(0, speed + next * dt), accel: next }
}
export function stoppingSpeed(
  gap: number,
  leader: number,
  speed: number,
  rain: number,
  delay: number,
) {
  const braking = 3.9 - 1.33 * rain
  // Solve the time-headway constraint for the next speed, avoiding a stop/start oscillation.
  const headway = braking * (0.74 + rain * 0.42 + delay)
  const margin = 1.46 + Math.max(0, speed - leader) * 0.053
  const comfortable = Math.max(
    0,
    Math.sqrt(Math.max(0, headway ** 2 + leader ** 2 + 2 * braking * (gap - margin))) - headway,
  )
  if (leader < 0.1 && gap < 1.85) return 0
  const emergency = Math.sqrt(Math.max(0, 2 * 6.2 * (gap - 0.77)))
  return Math.min(comfortable, emergency)
}

import type { LanePath } from './lane'
// Cache swept lane conflicts for as long as the two current approaches exist.
// A protected path is released as soon as the rear clears its last conflict.
const arcs = new WeakMap<LanePath, V[]>()
const clashes = new WeakMap<LanePath, WeakMap<LanePath, number>>()
function samples(p: LanePath) {
  let a = arcs.get(p)
  if (!a) {
    a = p.arc.getSpacedPoints(Math.ceil(p.length - p.straight))
    arcs.set(p, a)
  }
  return a
}
export function lastConflict(path: LanePath, other: LanePath) {
  let rows = clashes.get(path)
  if (!rows) {
    rows = new WeakMap()
    clashes.set(path, rows)
  }
  const known = rows.get(other)
  if (known !== undefined) return known
  const a = samples(path),
    b = samples(other)
  let last = -Infinity
  for (let i = b.length - 1; i >= 0; i--) {
    if (a.some((p) => p.distanceToSquared(b[i]) < 2.86 ** 2)) {
      last = other.straight + ((other.length - other.straight) * i) / (b.length - 1)
      break
    }
  }
  rows.set(other, last)
  return last
}
export function amberStop(distance: number, speed: number, wet: number) {
  // A stopped car never launches on amber. Include reaction time and surface grip.
  return speed < 0.55 || distance > 0.29 * speed + (speed * speed) / (8.6 - 2 * wet) + 0.22
}
export function blocksExit(exit: V, heading: V, pos: V, room: number, radius: number) {
  if (Math.abs(exit.y - pos.y) > 2.2) return false
  const dx = pos.x - exit.x,
    dz = pos.z - exit.z
  const along = dx * heading.x + dz * heading.z
  return (
    along > -radius - 1 &&
    along < room + radius + 1.42 &&
    Math.abs(dx * heading.z - dz * heading.x) < 2.42
  )
}
