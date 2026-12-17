import * as T from 'three'
import { V, clamp } from './math'
import { shape } from './art'

// The wrist uses -Y for reach, -Z for the thumb and +X for the back of a right hand.
// Build the same topology for open and closed poses. Each finger has its own arc,
// knuckle locations and nail bed, with normals interpolated on the GPU.
const skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: T.DoubleSide })
const brown = new T.Color(0xc9815e),
  flushed = new T.Color(0xb76750),
  nail = new T.Color(0xe7aa91)
function build(grip: number, detail: boolean, fist = false) {
  const points: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  function grid(n: number, m: number, fn: (u: number, row: number) => [V, T.Color]) {
    const k = points.length / 3
    for (let row = 0; row <= m; row++)
      for (let j = 0; j <= n; j++) {
        const [p, c] = fn(j / n, row)
        points.push(p.x * 0.001, p.y * 0.001, p.z * 0.001)
        colors.push(c.r, c.g, c.b)
        if (j && row) {
          const i = k + row * (n + 1) + j
          indices.push(i - n - 2, i - 1, i, i - n - 2, i, i - n - 1)
        }
      }
  }
  const palm = [
    [12, 1, 29, 31, 1],
    [0, 0, 31, 33, 0],
    [-14, 0, 29, 35, 0],
    [-29, -0.7, 26, 41, -2],
    [-48, -1, 25, 45, -1],
    [-64, -0.2, 24, 46, 0],
    [-76, -1, 21, 45, 0],
    [-85, -2, 16, 43, -1],
    [-92, -3, 8, 37, -2],
    [-94, -4, 1, 25, -3],
  ]
  grid(detail ? 36 : 14, palm.length - 1, (u, row) => {
    const [y, x, w, d, z] = palm[row],
      a = 2 * Math.PI * u,
      co = Math.cos(a),
      si = Math.sin(a)
    const path = si * d + z,
      weight = Math.sin((row / 9) * Math.PI)
    const bump = weight * Math.cos(2 * Math.PI * (path / 21 + 0.5)) * (co > 0 ? 1.55 : 0.52)
    const hue = brown.clone().lerp(flushed, Math.max(0, (row - 4) * 0.12))
    const shade = 0.9 + 0.1 * co + bump * 0.037 + (co < -0.4 ? 0.15 : 0)
    return [
      new V(x + (w + bump) * co - grip * Math.max(0, row - 4) * 0.81, y + si * 3, path),
      hue.multiplyScalar(shade),
    ]
  })
  for (let f = 0; f < 5; f++) {
    const thumb = f === 4
    const p = thumb ? new V(-9, -28, -23) : new V(1, -[78, 81, 79, 74][f], -32 + 21.1 * f)
    const r = [11.5, 11.8, 10.7, 9.65, 14.6][f]
    const reach = [79, 86, 81, 68, 70][f]
    const joints = fist
      ? thumb
        ? [1.2, 0.74, 0.18]
        : [1.12 + 0.04 * f, 2.71 + 0.032 * f, 4.04 + 0.025 * f]
      : thumb
        ? [0.68 + 0.49 * grip, 0.59 - 0.34 * grip, 0.18 - 0.39 * grip]
        : [
            0.055 + 0.06 * f + 0.39 * grip,
            0.17 + 0.06 * f + 1.32 * grip,
            0.28 + 0.08 * f + 2.32 * grip,
          ]
    const ring = [
      [0, 1.13, 0, 1],
      [0.13, 1.06, 0, 0.91],
      [0.34, 0.93, 0, 0.96],
      [0.417, 0.955, 0.2, 0.87],
      [0.46, 1, 0.5, 0.79],
      [0.5, 0.96, 0.85, 0.9],
      [0.56, 0.88, 1, 1],
      [0.687, 0.86, 1, 0.92],
      [0.735, 0.88, 1.48, 0.77],
      [0.77, 0.852, 1.83, 0.86],
      [0.82, 0.81, 2, 1],
      [0.89, 0.8, 2, 1],
      [0.955, 0.696, 2, 0.98],
      [0.99, 0.456, 2, 0.97],
      [1, 0.07, 2, 0.91],
    ]
    const centers: V[] = [],
      backs: V[] = [],
      widths: V[] = []
    for (let i = 0; i < ring.length; i++) {
      const [t, , joint] = ring[i],
        k = Math.min(1, Math.floor(joint))
      const a = joints[k] + (joints[k + 1] - joints[k]) * (joint - k)
      const spread = fist
        ? thumb
          ? -0.45 + t * 2.05
          : 0.007 * (f - 1.5)
        : thumb
          ? -0.78 + grip * 0.44 + t * 0.38
          : 0.052 * (f - 1.4) - grip * 0.027 * (f - 1.4)
      const forward = new V(-Math.sin(a), -Math.cos(a), spread).normalize()
      const back = new V(Math.cos(a), -Math.sin(a), 0)
      const width = forward.clone().cross(back).normalize()
      if (thumb) back.applyAxisAngle(forward, 1.23)
      if (thumb) width.copy(forward).cross(back)
      const dist = reach * (t - (ring[i - 1]?.[0] ?? 0))
      p.addScaledVector(forward, dist)
      centers.push(p.clone())
      backs.push(back)
      widths.push(width)
    }
    const point = (i: number, a: number, add = 0) => {
      const radius = ring[i][1] * r + add
      return centers[i]
        .clone()
        .addScaledVector(backs[i], radius * Math.cos(a))
        .addScaledVector(widths[i], radius * Math.sin(a) * 0.92)
    }
    grid(detail ? 14 : 7, ring.length - 1, (u, i) => {
      const a = u * Math.PI * 2
      const color = brown.clone().lerp(flushed, 0.135 + 0.43 * (1 - ring[i][3]) + (0.13 * i) / 14)
      return [point(i, a), color.multiplyScalar(ring[i][3] * (0.95 + 0.09 * Math.cos(a)))]
    })
    if (detail) {
      grid(8, 4, (u, j) => {
        const a = (u - 0.5) * 1.59 * [0.49, 0.97, 1, 0.96, 0.69][j]
        return [
          point(j + 9, a, 0.58),
          nail
            .clone()
            .multiplyScalar((j === 0 ? 0.72 : j === 4 ? 1.34 : 1) * (0.85 + 0.15 * Math.cos(a))),
        ]
      })
      for (const row of [4, 8])
        grid(10, 1, (u, j) => {
          const a = (u - 0.5) * 1.84,
            p = point(row, a, 0.38)
          p.lerp(point(row + 1, a, 0.37), j * 0.164 + 0.19 * Math.cos(a * 3))
          return [p, flushed.clone().multiplyScalar(0.7 + 0.26 * Math.abs(u - 0.5))]
        })
    }
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}
const forms = new Map<boolean, T.BufferGeometry>()
export function handModel(parent: T.Group, side: number, detail = true, tone?: number) {
  if (!forms.has(detail)) {
    const geo = build(detail ? 0 : 0.19, detail),
      bent = build(1, detail),
      fist = build(1, detail, true)
    for (const key of ['position', 'normal'] as const)
      geo.morphAttributes[key] = [bent.attributes[key], fist.attributes[key]]
    forms.set(detail, geo)
  }
  const mat = tone ? skin.clone() : skin
  if (tone) {
    mat.color.set(tone)
    mat.color.r /= 0.56
    mat.color.g /= 0.22
    mat.color.b /= 0.12
  }
  const m = shape(parent, forms.get(detail)!, mat)
  m.name = side < 0 ? 'Left palm' : 'Right palm'
  m.scale.x = side
  return (amount: number, fist = 0) => {
    const closed = clamp(fist, 0, 1)
    m.morphTargetInfluences![0] = clamp(amount, 0, 1) * (1 - closed)
    m.morphTargetInfluences![1] = closed
  }
}
