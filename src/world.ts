import { paving, wind } from './materials'
import * as T from 'three'
import { V, at, spin, random } from './math'
import { box, cyl, oval, shape, link, glass, chrome, dark, group, label, batch, Paint } from './art'
import { plots, roads, phase, controlled, links } from './roads'
import { districts, facade } from './districts'
import { Physics } from './physics'
const rng = random(48),
  white = 0xfff5e4,
  coral = 0xf05358,
  aqua = 0x48ccc1
const canopy = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.84 })
function crown() {
  const p: number[] = [],
    c: number[] = [],
    idx: number[] = []
  for (let i = 0; i < 23; i++) {
    const theta = i * 2.399,
      l = 2.9 + rng() * 1.68,
      rise = 2.5 - i * 0.206,
      origin = p.length / 3
    const point = (u: number, v: number, bend = 0) => {
      const d = u * l,
        ang = theta + u * 0.13
      return at(
        d * Math.cos(ang) - v * Math.sin(ang),
        d * Math.sin(ang) + v * Math.cos(ang),
        Math.sin(u * 2.8) * 0.89 + rise * u - bend,
      )
    }
    const col = new T.Color([0x477d39, 0x668e3a, 0x276845, 0x4b813e, 0x72a33f][i % 5]).multiplyScalar(
      1.32 - i * 0.031,
    )
    for (let j = 0; j <= 16; j++) {
      const u = j / 16
      for (const s of [-1, 1]) {
        p.push(...point(u, 0.032 * s).toArray())
        c.push(...col.toArray())
      }
      const k = origin + j * 2
      if (j) idx.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
    for (let j = 1; j < 22; j++)
      for (const s of [-1, 1]) {
        const u = j / 23,
          w = (0.25 + 0.23 * Math.sin(u * 3)) * s * (1 - u * 0.24),
          k = p.length / 3
        for (const a of [
          point(u, 0),
          point(u + 0.059, 0),
          point(u + 0.088, w * 0.78, 0.09),
          point(u + 0.156, w, 0.19 + rng() * 0.224),
        ]) {
          p.push(...a.toArray())
          c.push(
            ...col
              .clone()
              .multiplyScalar(0.72 + rng() * 0.53)
              .toArray(),
          )
        }
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
      }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}
wind(canopy)
const palmTop = crown()
export function city(scene: T.Scene, phy: Physics) {
  const g = new T.Group(),
    lights: T.MeshStandardMaterial[] = [],
    signals: { mat: T.MeshStandardMaterial; ns: boolean; color: string }[] = []
  const lenses = new Map<string, T.MeshStandardMaterial>()
  const lampGroups = Array.from(
    { length: 4 },
    () => new T.MeshStandardMaterial({ color: 0xffeed8, emissive: 0xffbf74 }),
  )
  lights.push(...lampGroups)
  let streetIndex = 0
  const wall = (
    c: Paint,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    q = new T.Quaternion(),
  ) => {
    phy.box(at(x, z, y), w, h, d, q)
    const o = box(g, c, x, y, z, w, h, d)
    o.quaternion.copy(q)
    return o
  }
  const asphalt = new T.MeshStandardMaterial({
    color: 0x555460,
    roughness: 0.43,
    metalness: 0.055,
  })
  paving(asphalt, false)
  const terrazzo = new T.MeshStandardMaterial({ color: 0xc9ac9e, roughness: 0.54 })
  paving(terrazzo, true)
  const sand = 0xf2d4ab
  for (const [a, b, u, v] of plots) wall(terrazzo, (a + b) / 2, -1.003, (u + v) / 2, b - a, 2, v - u)
  wall(sand, 28, -1.04, 78, 22, 2, 454)
  wall(sand, 41, -1.37, 78, 5, 2, 454)
  function palm(x: number, z: number, h = 7 + rng() * 4) {
    const slope = (rng() - 0.5) * 1.4
    for (let i = 0; i < 6; i++) {
      const a = i / 6,
        b = (i + 1) / 6
      link(
        g,
        i % 2 ? 0x856052 : 0x97725c,
        at(x + slope * a * a, z, a * h - 0.04),
        at(x + slope * b * b, z, b * h + 0.04),
        0.44 - a * 0.2,
      )
    }
    phy.box(at(x, z, 1.6), 0.35, 3.2, 0.35)
    cyl(g, 0x776044, x, 0.07, z, 0.94, 0.14)
    const s = 0.81 + rng() * 0.37
    shape(g, palmTop, canopy, x + slope, h, z, s, s, s).rotation.y = rng() * 6
    for (let i = 0; i < 4; i++)
      oval(
        g,
        0x684727,
        x + slope + rng() * 0.5 - 0.25,
        h - 0.14,
        z + rng() * 0.45 - 0.22,
        0.28,
        0.42,
        0.3,
      )
  }
  function lamp(x: number, z: number) {
    const s = x > 0 ? -1 : 1
    cyl(g, dark, x, 3.37, z, 0.109, 6.74)
    cyl(g, dark, x, 0.45, z, 0.228, 0.9)
    link(g, dark, at(x, z, 6.46), at(x + s * 1.44, z, 7), 0.085)
    box(g, dark, x + 1.72 * s, 7, z, 1.18, 0.152, 0.41)
    const m = lampGroups[streetIndex++ % 4]
    box(g, m, x + 1.72 * s, 6.913, z, 1.03, 0.034, 0.366)
  }
  for (const r of roads) {
    const p = r.a.clone().lerp(r.b, 0.5),
      elev = Math.asin((r.b.y - r.a.y) / r.len)
    const q = spin(r.yaw).multiply(new T.Quaternion().setFromAxisAngle(at(1), elev))
    const lane = group(g, p.x, p.y, p.z)
    lane.quaternion.copy(q)
    box(lane, asphalt, 0, -0.098, 0, r.w, 0.2, r.len + (r.raised ? 0.25 : 0)).receiveShadow = true
    if (r.raised) {
      phy.box(p.clone().add(at(0, 0, -0.34)), r.w, 0.68, r.len + 0.19, q)
      box(lane, white, 0, -0.437, 0, r.w, 0.66, r.len + 0.2)
    }
    const trim = (p: V) => (links.get(p)!.length >= 3 ? 8.1 : 0)
    const lo = trim(r.b),
      hi = trim(r.a),
      span = r.len - lo - hi
    for (const s of [-1, 1]) {
      if (span > 0) {
        box(lane, 0xffc360, s * 0.14, 0.009, (lo - hi) / 2, 0.106, 0.012, span)
        box(lane, white, s * (r.w / 2 - 0.46), 0.009, (lo - hi) / 2, 0.115, 0.012, span)
        if (r.w > 14)
          for (let j = -r.len / 2 + lo + 3; j < r.len / 2 - hi - 1; j += 7)
            box(lane, 0xfff6d9, s * 3.94, 0.01, j, 0.114, 0.014, 2.9)
      }
      if (r.raised && span > 0.1) {
        const v = at(s * (r.w / 2 - 0.14), (lo - hi) / 2, 0.49)
          .applyQuaternion(q)
          .add(p)
        wall(white, v.x, v.y, v.z, 0.31, 0.98, span + 0.14, q)
        box(lane, chrome, s * (r.w / 2 - 0.14), 1.13, (lo - hi) / 2, 0.112, 0.14, span)
      }
    }
  }
  for (const [p, ns] of links) {
    if (ns.length < 3) continue
    for (const b of ns) {
      const a = Math.atan2(b.x - p.x, b.z - p.z),
        lane = group(g, p.x, p.y, p.z)
      lane.rotation.y = a
      for (let i = -6; i <= 6; i++) box(lane, white, i * 1.07, 0.017, 9, 0.62, 0.02, 2.12)
      box(lane, white, 3.96, 0.017, 11, 7.5, 0.02, 0.26)
      if (!controlled(p)) {
        cyl(lane, 0x96918b, 8.24, 1.26, 11.15, 0.063, 2.52)
        shape(
          lane,
          new T.CylinderGeometry(0.399, 0.399, 0.045, 8, 1, false, Math.PI / 8),
          0xaaaaa6,
          8.24,
          2.36,
          11.14,
        ).rotation.x = Math.PI / 2
        shape(
          lane,
          new T.CylinderGeometry(0.374, 0.374, 0.026, 8, 1, false, Math.PI / 8),
          0xaf2419,
          8.24,
          2.36,
          11.174,
        ).rotation.x = Math.PI / 2
        label(lane, 'STOP', 8.24, 2.36, 11.2, 0.579, 0.19, '')
        continue
      }
      cyl(lane, dark, 8.7, 2.93, 10, 0.16, 5.86)
      box(lane, dark, 6, 5.78, 10, 5.62, 0.151, 0.15)
      box(lane, dark, 4.24, 5.13, 10, 0.52, 1.34, 0.37)
      const vertical = Math.abs(b.x - p.x) < 1
      for (const color of ['green', 'amber', 'red']) {
        const key = color + vertical
        if (!lenses.has(key)) {
          const mat = new T.MeshStandardMaterial({
            color: 0x181a21,
            emissive: color === 'green' ? 0x00ef6b : color === 'amber' ? 0xff9100 : 0xf70c0c,
          })
          lenses.set(key, mat)
          signals.push({ mat, color, ns: vertical })
        }
        const m = lenses.get(key)!
        cyl(
          lane,
          m,
          4.24,
          color === 'green' ? 4.74 : color === 'amber' ? 5.13 : 5.52,
          10.2,
          0.345,
          0.06,
        ).rotation.x = Math.PI / 2
      }
      const street = vertical
        ? p.z === -48
          ? 'Pearl St'
          : p.z === -310
            ? 'Marina Dr'
            : p.z === 98
              ? 'Slipway Rd'
              : 'Prism Ave'
        : p.x === 0
          ? 'Ocean Blvd'
          : p.x === -56
            ? 'Meridian Way'
            : p.x === -620
              ? 'Harbor Blvd'
              : 'Coast Ave'
      label(lane, street, 6.67, 5.32, 10.19, 2.55, 0.68, '#13735f')
    }
  }
  for (let j = 0; j < 10; j++) {
    const z = 2 - j * 2.29
    box(g, 0x285458, -15.83, 0.38, z, 0.38, 0.76, 2.256)
    box(g, chrome, -15.804, 2.85, z, 0.23, 0.059, 2.22)
    for (let i = 0; i < 8; i++) box(g, 0xa29183, -15.84, 1.866, z + i * 0.182 - 0.72, 0.15, 2.063, 0.031)
  }
  const lobby = new T.MeshStandardMaterial({ color: 0xd3a480, emissive: 0xffad5f, roughness: 0.37 })
  lights.push(lobby)
  for (const z of [-12.45, -10.16, -5.58, -3.29, 1.29]) {
    box(g, lobby, -15.943, 1.823, z, 0.045, 2.076, 2.07)
    box(g, 0x1b3441, -15.715, 1.992, z, 0.044, 0.06, 2.108)
  }
  for (const z of [-1.49, -0.53]) {
    box(g, 0x123041, -15.661, 1.32, z, 0.116, 2.64, 0.942)
    box(g, glass, -15.594, 1.51, z, 0.03, 2.07, 0.792)
    box(g, chrome, -15.53, 1.19, z + (-1.01 - z) * 0.789, 0.076, 0.787, 0.036)
  }
  for (let j = 0; j < 15; j++) {
    const z = 3.36 - j * 0.39
    box(g, 0xe5ccb8, -15.746, 3.156, z, 0.171, 0.567, 0.053)
    box(g, 0xf3dacc, -15.746, 3.156, z, 0.169, 0.053, 0.398).rotation.x = 0.83
  }
  label(g, 'OFFICE', -15.28, 2.49, -3, 1.65, 0.483, '#21505d', '#ffdb95', 1.42)
  for (const z of [-8.7, -19.64, -22.34, -34.9]) {
    cyl(g, white, -12.36, 0.367, z, 1.33, 0.735)
    for (const y of [0.08, 0.62, 0.7]) cyl(g, 0xddcaba, -12.36, y, z, 1.363, 0.029)
    cyl(g, 0x60403f, -12.36, 0.76, z, 1.24, 0.088)
    for (let k = 0; k < 16; k++) {
      const a = k * 2.4
      const m = oval(
        g,
        k % 2 ? 0x307957 : 0x619645,
        -12.36 + Math.sin(a) * 0.36,
        1.17,
        z + Math.cos(a) * 0.36,
        0.179,
        1.335,
        0.055,
      )
      m.rotation.order = 'YXZ'
      m.rotation.y = a
      m.rotation.x = 0.36 + rng() * 0.87
    }
  }
  for (const z of [-12, -31, -64]) {
    cyl(g, 0x792927, -8.74, 0.056, z, 0.416, 0.111)
    for (const y of [0.134, 0.574, 0.644]) cyl(g, 0xa43121, -8.74, y, z, 0.329, 0.047)
    for (const s of [-1, 1]) {
      cyl(g, 0x933228, -8.74 + s * 0.199, 0.437, z, 0.193, 0.116).rotation.z = 1.571
      cyl(g, 0x90261d, -8.74 + s * 0.264, 0.437, z, 0.113, 0.037).rotation.z = 1.571
    }
    cyl(g, 0xbd3d28, -8.74, 0.829, z, 0.092, 0.099)
    cyl(g, 0xcb4139, -8.74, 0.344, z, 0.274, 0.7)
    oval(g, 0xff5b44, -8.74, 0.707, z, 0.338, 0.285, 0.338)
    cyl(g, chrome, -8.74, 0.433, z + 0.176, 0.192, 0.121).rotation.x = 1.571
    cyl(g, 0x972e26, -8.74, 0.433, z + 0.237, 0.156, 0.026).rotation.x = 1.571
  }
  function hotel(x: number, z: number, floors: number, tint: number, w = 24) {
    const g1 = group(g, x, 0, z)
    phy.box(at(x - 9, z, floors * 1.6 + 1.9), 16, 3.2 * floors + 3.8, w)
    box(g1, glass, -9, 1.91, 0, 16, 3.82, w)
    for (let j = -w / 2; j < w / 2; j += 3) box(g1, white, -0.91, 1.92, j, 0.36, 3.84, 0.17)
    box(g1, tint, -9, 4 + floors * 1.6, 0, 15, floors * 3.2, w)
    for (let i = 0; i <= floors; i++) {
      const y = 3.82 + i * 3.2
      box(g1, white, -7.97, y, 0, 16, 0.34, w)
      for (const s of [-1, 1]) cyl(g1, white, -1.5, y, (s * w) / 2, 3.05, 0.34)
      if (i === floors) break
      for (let j = -w / 2 + 1.9; j < w / 2; j += 4) {
        box(g1, glass, -1.458, y + 1.56, j, 0.14, 2.52, 3.34)
        box(g1, chrome, -1.37, y + 1.55, j, 0.048, 2.55, 0.057)
        box(g1, white, -0.057, y + 0.63, j, 0.087, 1.04, 0.069)
      }
      for (const t of [0.51, 1.12]) box(g1, chrome, 0, y + t, 0, 0.06, 0.065, w)
      box(g1, tint, -0.089, y + 0.378, 0, 0.153, 0.44, w)
    }
    for (const s of [-1, 1]) {
      box(g1, tint, -8, 2 + floors * 1.6, (s * w) / 2, 14, floors * 3.2 + 4, 0.55)
      for (let i = 0; i < floors; i++)
        box(g1, glass, -8, 5.4 + i * 3.2, s * (w / 2 + 0.28), 11, 1.7, 0.09)
    }
  }
  hotel(-15, -10, 4, 0xff9b84, 28)
  hotel(-18, -32, 6, 0x81ddd1, 14)
  hotel(-19, -72, 5, 0xf7b6c7, 22)
  hotel(-22, -97, 8, 0xffcf86, 21)
  for (const [z, txt] of [
    [-32, 'PEARL CURRENT'],
    [-72, 'GANNET SURF'],
  ] as const)
    label(g, txt, -17, 4.3, z, 12, 1.75, '#1d4f57', undefined, 1.57)
  // Scalloped canvas portico, terrazzo and the projecting road sign.
  for (let i = 0; i < 20; i++) {
    const z = 3.45 - i * 0.313,
      c = i % 2 ? 0xffeacb : coral
    box(g, c, -13.32, 3.44, z, 5.66, 0.145, 0.316).rotation.z = -0.093
    cyl(g, c, -10.52, 3.17, z, 0.316, 0.128).rotation.z = Math.PI / 2
  }
  for (const z of [3.8]) cyl(g, white, -10.55, 1.61, z, 0.123, 3.22)
  box(g, 0x126067, -12.89, 4.64, -14.38, 5.38, 3.22, 0.37)
  box(g, coral, -12.89, 4.64, -14.158, 5.12, 2.946, 0.14)
  label(g, 'Sundrop', -12.9, 5.04, -14.051, 5, 1.6, '', '#fff4c5', 0, 'italic bold')
  label(g, 'M O T E L', -12.9, 3.87, -14.05, 4.15, 0.795, '', '#fff9e9')
  for (let i = 0; i < 3; i++) box(g, white, -10.51, 4.56 - i * 0.23, -14.07, 1.21, 0.088, 0.09)
  for (const z of [-8, -15, -24, -38, -59, -75, -92, -111, 16, 30]) {
    palm(12 + rng() * 2, z, 6 + rng() * 4)
    if (z < -37) palm(-12.94, z - 1.4, 7 + rng() * 5)
  }
  for (let i = -130; i < 65; i += 2.2) {
    box(g, 0xd1bbad, 9, 0.026, i, 1.77, 0.07, 2.18)
    box(g, 0xd9a87f, 15, 0.025, i, 4, 0.052, 2.18)
    if (i % 22 < -19) box(g, dark, 8.45, 0.067, i, 0.39, 0.015, 0.8)
  }
  for (let i = -125; i < 60; i += 32) lamp(10.38, i)
  cyl(g, dark, 8.73, 1.41, -80, 0.066, 2.82)
  box(g, 0x167878, 8.73, 2.46, -80, 1.36, 0.731, 0.098)
  label(g, '08  LUMA', 8.73, 2.468, -79.94, 1.31, 0.51, '#12525b', '#ffeabc')
  for (let i = 0; i < 6; i++) box(g, 0xf4c257, 7.68, 0.023, -84 + i * 1.64, 0.218, 0.012, 1.23)
  for (const z of [-19, -69]) {
    const tint = z === -19 ? 0x13bdbe : coral
    for (const a of [-1, 1])
      for (const b of [-1, 1]) box(g, white, 25 + a, 1.02, z + 1.25 * b, 0.15, 2.12, 0.15)
    box(g, white, 25, 2, z, 4.6, 0.19, 5)
    box(g, tint, 25, 3, z, 2.9, 2, 3)
    box(g, glass, 25, 3.41, z, 2.96, 0.74, 3.05)
    box(g, white, 25, 4.17, z, 4.147, 0.187, 4.14).rotation.z = 0.11
    label(g, 'GUARD', 25, 2.69, z + 1.523, 2.3, 0.54, '#df4741')
  }
  for (let i = 0; i < 15; i++) {
    const x = 21 + rng() * 10,
      z = -10 - rng() * 114
    cyl(g, white, x, 1, z, 0.059, 2)
    shape(g, new T.ConeGeometry(1.35, 0.61, 10), [0xff7657, white, aqua][i % 3], x, 2, z)
    box(g, white, x, 0.27, z + 1, 0.8, 0.138, 2)
  }
  for (const [x, z, h, s] of [
    [33, -558, 150, 1],
    [86, -565, 119, -1],
  ]) {
    phy.box(at(x, z, h * 0.36), 28, h * 0.72, 31.5)
    for (let j = 0; j < h; j += 3.6) {
      const width = 8 + 37 * Math.sqrt(1 - (j / h) ** 2),
        a = x + s * (45 - width) * 0.5
      box(g, facade, a, j + 1.8, z, width, 3.61, 32)
      box(g, white, a, j + 3.6, z, width + 0.84, 0.42, 32.93)
      box(g, white, a + (s * width) / 2, j + 1.8, z + 16, 2.05, 3.68, 1.4)
    }
  }
  districts(g, phy, wall, palm, hotel, lamp, lights)
  batch(g, scene, 132)
  return (time: number, night: number) => {
    signals.forEach((s) => (s.mat.emissiveIntensity = phase(time, s.ns) === s.color ? 1.45 : 0.004))
    lights.forEach((l, i) => (l.emissiveIntensity = Math.max(0, night * 3 - (i % 4) * 0.18)))
  }
}
