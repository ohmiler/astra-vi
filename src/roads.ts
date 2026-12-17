import { V, at, heading, clamp } from './math'
export type Road = { id: string; a: V; b: V; len: number; yaw: number; w: number; raised: boolean }
export const roads: Road[] = [],
  nodes = new Map<string, V>(),
  links = new Map<V, V[]>()
export function node(x: number, z: number, y = 0) {
  const key = [x, y, z].join(',')
  if (!nodes.has(key)) {
    const p = at(x, z, y)
    nodes.set(key, p)
    links.set(p, [])
  }
  return nodes.get(key)!
}
export function connect(name: string, points: V[], w = 16, raised = false) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i]
    links.get(a)!.push(b)
    links.get(b)!.push(a)
    roads.push({
      id: name + '-' + i,
      a,
      b,
      len: a.distanceTo(b),
      yaw: heading(b.clone().sub(a)),
      w,
      raised,
    })
  }
}
export function grid(name: string, xs: number[], zs: number[], w = 16) {
  xs.forEach((x, i) =>
    connect(
      name + 'N' + i,
      zs.map((z) => node(x, z)),
      w,
    ),
  )
  zs.forEach((z, i) =>
    connect(
      name + 'E' + i,
      xs.map((x) => node(x, z)),
      w,
    ),
  )
}
grid('Luma', [-143, -78, 0], [260, 194, 112, 36, -48, -120])
grid('Key', [-206, -138, -56, -12], [-256, -310, -362])
grid('Prism', [-880, -740, -620, -488, -348, -217, -138, -56], [-474, -593])
const west = [-880, -740, -620, -488]
for (const x of west)
  connect(
    'Coast' + x,
    [-474, -355, -235, -123, 0, 98, 194, 260].map((z) => node(x, z)),
  )
for (const z of [-355, -235, -123, 0, 98, 194, 260])
  connect(
    'Biscuit' + z,
    west.map((x) => node(x, z)),
  )
connect('Tunnel', [node(-138, -362), node(-138, -399), node(-12, -399), node(-12, -362)], 12)
function span(title: string, pts: number[][]) {
  connect(
    title,
    pts.map(([x, z, y]) => node(x, z, y)),
    16,
    true,
  )
}
span('Azul', [
  [0, -149, 1.3],
  [-2, -163, 2.5],
  [-10, -179, 3.8],
  [-24, -192, 4.6],
  [-40, -205, 4.5],
  [-51, -219, 3.5],
  [-56, -237, 1.3],
  [-56, -256, 0],
])
span('Arch', [
  [-56, -362, 0],
  [-56, -375, 1.1],
  [-56, -394, 4.9],
  [-56, -406, 6.5],
  [-56, -418, 7],
  [-56, -430, 6.5],
  [-56, -442, 4.9],
  [-56, -461, 1.1],
  [-56, -474, 0],
])
span('South', [
  [-143, 194, 0],
  [-177, 194, 1.3],
  [-220, 194, 4.5],
  [-273, 194, 5.6],
  [-400, 194, 5.6],
  [-452, 194, 2],
  [-488, 194, 0],
])
const spiral = [node(-56, -474), node(-56, -516, 2)]
for (let i = 1; i <= 16; i++) {
  const a = (i * Math.PI) / 16
  spiral.push(node(-80 + 24 * Math.cos(a), -516 - 24 * Math.sin(a), 2 + i * 0.42))
}
spiral.push(node(-104, -501, 8.72))
connect('Spiral', spiral, 13, true)
export const roof = node(-104, -486, 8.72),
  marina = node(-206, -310)
connect('Deck', [spiral.at(-1)!, roof], 13)

connect('Shore approach', [node(0, -120), node(0, -149, 1.3)], 16, true)
export const plots = [
  [-175, 17, -149, 305],
  [-239, 11, -374, -234],
  [-154, 3, -416, -371],
  [-946, 125, -625, -444],
  [-946, -455, -444, 305],
]
export function nearest(p: V, filter = (_r: Road) => true) {
  let best = Infinity,
    road = roads[0],
    point = new V()
  for (const r of roads)
    if (filter(r)) {
      const d = r.b.clone().sub(r.a),
        t = clamp(p.clone().sub(r.a).dot(d) / (r.len * r.len), 0, 1)
      d.multiplyScalar(t).add(r.a)
      const dist = p.distanceToSquared(d)
      if (dist < best) {
        best = dist
        road = r
        point = d
      }
    }
  return { point, road, dist: Math.sqrt(best) }
}
export const controlled = (p: V) =>
  [-48, -310, -474, 98].includes(p.z) && (links.get(p)?.length ?? 0) >= 3
export function phase(t: number, vertical: boolean) {
  const now = (t + (vertical ? 0 : 10)) % 20
  return now < 7.4 ? 'green' : now < 9 ? 'amber' : 'red'
}
export function signal(t: number, vertical: boolean) {
  return phase(t, vertical) === 'green'
}
export const district = (p: V) =>
  p.z < -434 || (p.x < -420 && p.z < -56)
    ? 'Prism Downtown'
    : p.x < -318
      ? 'Slipway Row'
      : p.z < -207
        ? 'Meridian Key'
        : 'Luma Beach'
export function route(start: V, end: V) {
  const a = nearest(start),
    b = nearest(end)
  if (a.road === b.road) return [a.point, b.point]
  const open = new Set([a.road.a, a.road.b]),
    prev = new Map<V, V>(),
    cost = new Map<V, number>()
  for (const p of open) cost.set(p, a.point.distanceTo(p))
  while (open.size) {
    let cur: V | undefined,
      best = Infinity
    for (const p of open) {
      const d = cost.get(p)! + p.distanceTo(b.point)
      if (d < best) {
        best = d
        cur = p
      }
    }
    if (!cur) return []
    open.delete(cur)
    if (cur === b.road.a || cur === b.road.b) {
      const out = [cur, b.point]
      while (prev.has(out[0])) out.unshift(prev.get(out[0])!)
      return [a.point, ...out]
    }
    for (const p of links.get(cur)!) {
      const n = cost.get(cur)! + p.distanceTo(cur)
      if (n < (cost.get(p) ?? Infinity)) {
        cost.set(p, n)
        prev.set(p, cur)
        open.add(p)
      }
    }
  }
  return []
}
