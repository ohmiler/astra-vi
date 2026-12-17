import { Vector3 as V, Quaternion as Q, MathUtils } from 'three'
export { V, Q }
export const dt = 1 / 60,
  Y = new V(0, 1, 0),
  down = new V(0, -1, 0),
  identity = new Q(),
  clamp = MathUtils.clamp
export const at = (x = 0, z = 0, y = 0) => new V(x, y, z)
export const heading = (v: V) => Math.atan2(-v.x, -v.z)
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const ease = (a: number, b: number, k: number, t: number) => a + (b - a) * (1 - Math.exp(-k * t))
export const facing = (a: number) => at(-Math.sin(a), -Math.cos(a))
export const spin = (a: number) => new Q().setFromAxisAngle(Y, a)
export const offset = (p: V, yaw: number, x: number, z: number, y = 0) =>
  at(x, z, y).applyAxisAngle(Y, yaw).add(p)
export function random(seed = 757) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
