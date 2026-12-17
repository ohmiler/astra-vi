import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { handModel } from './hands'
import { rayon } from './cloth'
import { sculptHead } from './portrait'
import { V, at, clamp, random } from './math'
import { group, oval, cyl, box, shape, link, shade, Paint } from './art'
import { Gait, legPose, mix } from './gait'

const tau = 2 * Math.PI
const linen = rayon()
const denim = new T.MeshStandardMaterial({
  color: 0x31445a,
  roughness: 0.89,
  vertexColors: true,
  side: T.DoubleSide,
})
const tee = 0xf4eee1,
  skin = 0xcf8965,
  thread = 0x1f425c,
  rubber = 0xd7d4ca
const metal = new T.MeshStandardMaterial({ color: 0xe4b669, metalness: 0.67, roughness: 0.21 })
const leather = 0x452923
// y, lateral radius, depth radius, centre z, centre x
type Section = [number, number, number, number?, number?]
function contour(g: T.Object3D, m: Paint, profile: Section[], cloth = 0, gap = 0, n = 32) {
  const uv: number[] = [],
    vertex: number[] = [],
    indices: number[] = [],
    tint: number[] = []
  for (let row = 0; row < profile.length; row++) {
    const [y, w, d, z = 0, x = 0] = profile[row]
    for (let i = 0; i <= n; i++) {
      const opening = gap && y > 0.487 ? Math.max(gap, Math.asin(Math.min(0.96, 0.073 / w))) : gap
      const a = opening + ((tau - 2 * opening) * i) / n
      const fold =
        cloth *
        (0.52 * Math.sin(11 * a + y * 10) +
          0.28 * Math.sin(23 * a - y * 12) +
          0.22 * Math.cos(7 * a + y * 32))
      const hem = cloth * 0.004 * Math.sin(a * 4 + row * 0.49)
      vertex.push(
        x + Math.sin(a) * (w + 0.005 * fold),
        y + hem,
        z - Math.cos(a) * (d + 0.005 * fold),
      )
      const v = 0.92 + fold * 0.113 - 0.073 * Math.cos(2 * a) + 0.028 * Math.sin(row)
      tint.push(v, v, v)
      uv.push((i / n) * (profile[0][0] < -0.16 ? 0.53 : 1.42), y * 1.47 + 0.42)
      if (row && i) {
        const k = row * (n + 1) + i
        indices.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertex, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return shape(g, geo, m)
}
function cord(g: T.Object3D, c: Paint, r: number, ...p: V[]) {
  const curve = new T.CatmullRomCurve3(p)
  return shape(g, new T.TubeGeometry(curve, p.length * 3, r, 5, false), c)
}
// Rigid accessories sharing a joint can render as one vertex-colored surface.
const trimMaterial = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.66,
  side: T.DoubleSide,
})
function combine(joint: T.Group) {
  const geos: T.BufferGeometry[] = []
  for (const o of [...joint.children]) {
    if (
      !(o instanceof T.Mesh) ||
      o.material instanceof T.MeshBasicMaterial ||
      o.material.vertexColors ||
      o.material.metalness > 0.1
    )
      continue
    o.updateMatrix()
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    geo.deleteAttribute('uv')
    geo.applyMatrix4(o.matrix)
    const c = o.material.color,
      data = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < data.length; i += 3) c.toArray(data, i)
    geo.setAttribute('color', new T.BufferAttribute(data, 3))
    geos.push(geo)
    joint.remove(o)
  }
  if (geos.length) {
    shape(joint, mergeGeometries(geos), trimMaterial)
    for (const geo of geos) geo.dispose()
  }
}
export function createRae() {
  const root = new T.Group(),
    hips = group(root, 0, 0.91),
    chest = group(hips),
    head = group(chest, 0, 0.687, -0.032)
  root.name = 'Ray Calder'
  hips.name = 'Pelvis'
  chest.name = 'Spine'
  head.name = 'Head'
  const blink = sculptHead(head)
  const neck = contour(
    chest,
    trimMaterial,
    [
      [0.443, 0.085, 0.064],
      [0.507, 0.077, 0.067],
      [0.534, 0.071, 0.067],
      [0.56, 0.074, 0.073, -0.009],
      [0.593, 0.064, 0.068, -0.009],
      [0.63, 0.063, 0.062, -0.002],
      [0.659, 0.064, 0.062, 0.004],
      [0.68, 0.053, 0.059, 0.008],
    ],
    0,
    0,
    48,
  )
  const rgb = neck.geometry.attributes.color
  const base = new T.Color(skin)
  for (let i = 0; i < rgb.count; i++) {
    const a = ((i % 49) / 48) * tau,
      v = Math.floor(i / 49) / 7
    const shade =
      0.62 -
      0.41 * v +
      0.08 * Math.cos(2 * a) +
      0.125 * Math.exp(-((Math.abs(Math.sin(a)) - 0.28 - 0.63 * v) ** 2) / 0.016)
    rgb.setXYZ(i, base.r * shade, base.g * shade, base.b * shade)
  }
  contour(hips, denim, [
    [-0.111, 0.13, 0.094, 0.008],
    [-0.062, 0.171, 0.122, 0.015],
    [0.026, 0.176, 0.123, 0.01],
    [0.101, 0.145, 0.094],
  ])
  contour(
    chest,
    tee,
    [
      [-0.055, 0.19, 0.13],
      [0.02, 0.175, 0.122],
      [0.148, 0.17, 0.119],
      [0.239, 0.194, 0.123, -0.006],
      [0.352, 0.206, 0.143, -0.013],
      [0.439, 0.232, 0.127, -0.015],
      [0.481, 0.193, 0.086],
      [0.512, 0.119, 0.097],
      [0.523, 0.084, 0.082],
      [0.529, 0.068, 0.064],
    ],
    0.67,
  )
  contour(
    chest,
    linen,
    [
      [-0.124, 0.219, 0.164, 0.006],
      [-0.099, 0.221, 0.161, 0.005],
      [-0.053, 0.213, 0.163, 0.004],
      [0.021, 0.199, 0.152, 0.003],
      [0.082, 0.196, 0.156],
      [0.129, 0.194, 0.151],
      [0.184, 0.191, 0.143],
      [0.236, 0.209, 0.152, -0.003],
      [0.28, 0.221, 0.159, -0.008],
      [0.35, 0.233, 0.161, -0.017],
      [0.409, 0.245, 0.157, -0.012],
      [0.458, 0.257, 0.134, -0.004],
      [0.483, 0.256, 0.126],
      [0.511, 0.23, 0.117],
      [0.53, 0.156, 0.104],
      [0.537, 0.079, 0.066],
    ],
    1.21,
    0.403,
    78,
  )
  contour(
    chest,
    linen,
    [
      [0.487, 0.148, 0.135],
      [0.525, 0.126, 0.126],
      [0.55, 0.102, 0.108],
      [0.564, 0.082, 0.078],
    ],
    0.64,
    0.528,
  )
  // The curved binding shades the edge of the undershirt at the throat.
  for (const [dz, dy, color] of [
    [0, 0, 0xb69d88],
    [-0.002, -0.005, 0xeee4d0],
    [-0.0025, -0.009, 0xdad0ba],
  ]) {
    cord(
      chest,
      color,
      0.0029,
      ...Array.from({ length: 15 }, (_, k) => {
        const a = (k - 7) / 7
        return new V(0.084 * a, 0.516 + 0.018 * a * a + dy, -0.106 + 0.043 * a * a + dz)
      }),
    )
  }
  // The collar rolls out over the front placket.
  contour(
    chest,
    0xe3d9c9,
    [
      [0.506, 0.119, 0.102],
      [0.518, 0.097, 0.097],
      [0.527, 0.077, 0.083],
      [0.531, 0.068, 0.066],
    ],
    0.18,
  )
  for (const s of [-1, 1]) {
    const lapel = new T.BufferGeometry()
    const positions: number[] = [],
      colors: number[] = [],
      uv: number[] = [],
      idx: number[] = []
    const left = new T.CatmullRomCurve3([
      at(0.06, -0.092, 0.56),
      at(0.059, -0.124, 0.516),
      at(0.055, -0.149, 0.457),
      at(0.078, -0.187, 0.36),
    ])
    const right = new T.CatmullRomCurve3([
      at(0.103, -0.101, 0.551),
      at(0.141, -0.128, 0.514),
      at(0.148, -0.166, 0.444),
      at(0.079, -0.185, 0.36),
    ])
    for (let j = 0; j <= 16; j++)
      for (let i = 0; i <= 8; i++) {
        const v = j / 16,
          u = i / 8,
          p = left.getPoint(v).lerp(right.getPoint(v), u)
        const curve = Math.sin(Math.PI * u)
        positions.push(p.x * s, p.y + 0.006 * curve, p.z - 0.012 * curve - 0.007)
        const lum = 0.58 + 0.46 * curve + 0.12 * Math.sin(v * 6) + 0.2 * u
        colors.push(lum, lum, lum)
        uv.push(0.13 + p.x * 1.4, 0.09 + p.y * 1.45)
        const k = j * 9 + i
        if (i && j) idx.push(k - 10, k - 9, k, k - 10, k, k - 1)
      }
    lapel.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    lapel.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    lapel.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    lapel.setIndex(idx)
    lapel.computeVertexNormals()
    shape(chest, lapel, linen)
    cord(
      chest,
      thread,
      0.0021,
      ...left.getPoints(14).map((p) => new V(p.x * s, p.y, p.z - 0.008)),
      at(0.078 * s, -0.16, 0.227),
      at(0.078 * s, -0.145, 0.156),
      at(0.081 * s, -0.148, 0.018),
      at(0.088 * s, -0.148, -0.122),
    )
    if (s === -1)
      for (let j = 0; j < 6; j++) {
        const y = -0.063 + j * 0.078,
          x = [0.095, 0.094, 0.09, 0.09, 0.102, 0.106][j],
          z = [-0.147, -0.142, -0.137, -0.133, -0.14, -0.171][j]
        oval(chest, 0xbab29e, -x, y, z, 0.013, 0.013, 0.005)
        oval(chest, 0x665445, -x, y, z - 0.002, 0.006, 0.006, 0.003)
      }
  }
  cord(
    chest,
    0x23465c,
    0.0025,
    at(-0.221, 0.058, 0.445),
    at(-0.142, 0.123, 0.401),
    at(0, 0.147, 0.392),
    at(0.142, 0.123, 0.401),
    at(0.221, 0.058, 0.445),
  )
  const limbs = [-1, 1].map((s, i) => {
    const leg = group(hips, s * 0.096, 0, 0),
      knee = group(leg, 0, -0.433),
      ankle = group(knee, 0, -0.433)
    const arm = group(chest, s * 0.236, 0.458),
      elbow = group(arm, 0, -0.303),
      hand = group(elbow, 0, -0.269)
    for (const [j, name] of [
      [leg, 'Thigh'],
      [knee, 'Shin'],
      [ankle, 'Foot'],
      [arm, 'Shoulder'],
      [elbow, 'Forearm'],
      [hand, 'Wrist'],
    ] as const)
      j.name = (s < 0 ? 'Left ' : 'Right ') + name
    contour(
      leg,
      denim,
      [
        [-0.477, 0.046, 0.047],
        [-0.449, 0.061, 0.067],
        [-0.431, 0.066, 0.074],
        [-0.403, 0.07, 0.076],
        [-0.383, 0.065, 0.068],
        [-0.339, 0.071, 0.081],
        [-0.27, 0.073, 0.085],
        [-0.194, 0.081, 0.094],
        [-0.133, 0.089, 0.102],
        [-0.071, 0.09, 0.112, 0.008],
        [0.003, 0.088, 0.105],
        [0.058, 0.064, 0.077],
      ],
      0.91,
    )
    contour(
      knee,
      denim,
      [
        [-0.373, 0.056, 0.054],
        [-0.353, 0.064, 0.065],
        [-0.334, 0.061, 0.064],
        [-0.327, 0.066, 0.059],
        [-0.299, 0.056, 0.061],
        [-0.245, 0.054, 0.061],
        [-0.136, 0.067, 0.078, 0.011],
        [-0.092, 0.069, 0.078, 0.01],
        [-0.061, 0.065, 0.069],
        [-0.021, 0.064, 0.071],
        [0.022, 0.063, 0.066],
        [0.044, 0.052, 0.05],
      ],
      0.92,
    )
    cord(
      leg,
      0x596473,
      0.0017,
      at(s * 0.085, 0.005, -0.11),
      at(s * 0.077, 0.004, -0.236),
      at(s * 0.068, 0.004, -0.402),
    )
    contour(
      knee,
      denim,
      [
        [-0.375, 0.062, 0.06],
        [-0.337, 0.063, 0.066],
      ],
      0.18,
    )
    contour(ankle, rubber, [
      [-0.083, 0.055, 0.124, -0.048],
      [-0.071, 0.061, 0.137, -0.052],
      [-0.05, 0.062, 0.136, -0.052],
    ])
    contour(ankle, 0xece7d6, [
      [-0.055, 0.061, 0.135, -0.053],
      [-0.025, 0.063, 0.129, -0.05],
      [0, 0.057, 0.102, -0.03],
      [0.03, 0.054, 0.073],
      [0.086, 0.056, 0.059],
    ])
    box(ankle, 0xad4d32, 0, 0.007, 0.064, 0.076, 0.03, 0.014)
    for (let k = 0; k < 5; k++)
      link(
        ankle,
        0xc1b5a7,
        at(-0.033, -0.132 + k * 0.017, 0.004 + k * 0.008),
        at(0.033, -0.132 + k * 0.017, 0.004 + k * 0.008),
        0.004,
      )
    contour(
      arm,
      linen,
      [
        [-0.28, 0.064, 0.062],
        [-0.254, 0.065, 0.061],
        [-0.219, 0.068, 0.072],
        [-0.165, 0.064, 0.064],
        [-0.089, 0.071, 0.076],
        [-0.051, 0.077, 0.083],
        [0.005, 0.074, 0.067],
        [0.034, 0.063, 0.061],
        [0.051, 0.045, 0.044],
        [0.057, 0.024, 0.024],
        [0.058, 0.002, 0.002],
      ],
      1.05,
    )
    contour(
      arm,
      linen,
      [
        [-0.274, 0.072, 0.072],
        [-0.262, 0.078, 0.077],
        [-0.235, 0.078, 0.077],
        [-0.228, 0.067, 0.069],
      ],
      0.55,
    )
    const limb = contour(
      elbow,
      trimMaterial,
      [
        [-0.285, 0.027, 0.029],
        [-0.267, 0.031, 0.033],
        [-0.246, 0.033, 0.034],
        [-0.218, 0.036, 0.037],
        [-0.177, 0.042, 0.044],
        [-0.14, 0.049, 0.051],
        [-0.105, 0.054, 0.056],
        [-0.073, 0.057, 0.057],
        [-0.026, 0.051, 0.054],
        [0.006, 0.054, 0.057],
        [0.035, 0.055, 0.058],
        [0.064, 0.031, 0.038],
      ],
      0,
      0,
      48,
    )
    const tint = limb.geometry.attributes.color
    const foreColor = new T.Color(0xcd8967)
    for (let k = 0; k < tint.count; k++) {
      const a = ((k % 49) * tau) / 48,
        h = Math.floor(k / 49) / 11
      const veins = 0.12 * Math.max(0, Math.sin(a * 9 + h * 3.4)) ** 5 * Math.sin(Math.PI * h)
      const light =
        (0.84 + 0.079 * Math.cos(a * 2) + 0.067 * Math.sin(a * 4 + h) - veins) *
        (h > 0.86 ? 0.78 : 1)
      tint.setXYZ(
        k,
        foreColor.r * light,
        foreColor.g * (light + veins * 0.5),
        foreColor.b * (light + veins * 0.75),
      )
    }
    if (i === 0) {
      cyl(elbow, leather, 0, -0.211, 0, 0.085, 0.029)
      for (const h of [-0.224, -0.199]) cyl(elbow, 0xb48969, 0, h, 0, 0.0853, 0.0013)
      const watch = group(elbow, 0, -0.21, 0)
      watch.rotation.y = -1.73
      cyl(watch, metal, -0.041, 0, 0, 0.049, 0.012).rotation.z = Math.PI / 2
      cyl(watch, 0x14262c, -0.048, 0, 0, 0.042, 0.004).rotation.z = Math.PI / 2
      cyl(watch, metal, -0.041, 0, 0.024, 0.006, 0.006).rotation.x = 1.57
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12
        box(
          watch,
          0xe6dab3,
          -0.0502,
          0.0177 * Math.cos(a),
          0.0177 * Math.sin(a),
          0.001,
          j % 3 ? 0.0021 : 0.004,
          0.0014,
        ).rotation.x = a
      }
      for (const [a, h, color] of [
        [0.94, 0.014, 0xffebca],
        [-1.3, 0.01, 0xffe4ab],
        [2.18, 0.016, 0xf1854d],
      ])
        link(
          watch,
          color,
          new V(-0.051, 0, 0),
          new V(-0.051, h * Math.cos(a), h * Math.sin(a)),
          0.0015,
        )
      combine(watch)
    }
    oval(elbow, skin, 0, 0, 0, 0.105, 0.105, 0.11)
    const curl = handModel(hand, s)
    // A fine scatter of forearm hair follows the taper of the radius.
    const hairs: number[] = []
    const seed = random(929 + i)
    const xyz = limb.geometry.attributes.position
    for (let n = 0; n < 770; n++) {
      const j = Math.floor(seed() * 47),
        ring = 1 + Math.floor(seed() * 7)
      const a = ring * 49 + j
      const point = (di: number) => new V().fromBufferAttribute(xyz, a + di)
      const u = seed(),
        v = seed(),
        base = point(0)
          .lerp(point(1), u)
          .lerp(point(49).lerp(point(50), u), v)
      const normal = new V(base.x, 0, base.z).normalize()
      base.addScaledVector(normal, 0.00039)
      for (const p of [
        base,
        base.clone().add(new V(0.00026, 0, 0.00032)),
        base
          .clone()
          .add(new V(0.002 * normal.z, -0.002 - seed() * 0.004, -0.0017 * normal.x))
          .addScaledVector(normal, 0.00098),
      ])
        hairs.push(p.x, p.y, p.z)
    }
    const fuzz = new T.BufferGeometry()
    fuzz.setAttribute('position', new T.Float32BufferAttribute(hairs, 3))
    fuzz.computeVertexNormals()
    shape(elbow, fuzz, 0x885441)

    combine(ankle)
    combine(elbow)
    for (const o of arm.children) if (o instanceof T.Mesh) o.scale.set(1.2, 0.92, 1.23)
    for (const o of leg.children) if (o instanceof T.Mesh) o.scale.set(1.09, 1, 1.05)
    return { leg, knee, ankle, arm, elbow, hand, curl }
  })
  combine(chest)
  combine(hips)
  const shadow = shade(root, 0, 0.023, 0, 0.86, 0.54, 0.64)
  let load = 0,
    roll = 0
  function animate(
    t: number,
    g: Gait,
    vy: number,
    seat: number,
    bike: boolean,
    side: number,
    close = false,
    orbit = 0,
  ) {
    const run = g.run,
      air = g.air * (1 - seat),
      phase = g.phase * tau
    const moving = g.weight * (1 - seat) * (1 - air),
      impact = Math.sin(g.landing * Math.PI)
    const cycle = Math.cos(2 * phase)
    const crossing = Math.sin(Math.PI * seat)
    const breath = Math.sin(t * 1.61 + 0.29 * Math.sin(t * 1.36)) * (1 - moving)
    const duck = bike ? 0.037 : 0.103
    chest.scale.set(1 + 0.006 * breath, 1 + 0.004 * breath, 1 + 0.009 * breath)
    chest.position.set(0.006 * breath, 0.004 * breath, -0.032 * crossing)
    const y =
      0.91 +
      Math.sin(t * 2.35) * 0.003 -
      (0.019 + 0.022 * run) * cycle * moving -
      0.039 * run * moving -
      0.104 * impact -
      0.064 * air
    hips.position.set(
      0.021 * Math.sin(phase) * moving + 0.009 * Math.sin(t * 1.79) * (1 - moving),
      mix(y, bike ? 0.866 : 0.421, seat) - crossing * duck,
      0,
    )
    hips.rotation.set(0, -Math.sin(phase) * moving * 0.099, 0.028 * Math.sin(phase) * moving)
    chest.rotation.set(
      -0.033 - 0.197 * run * moving - 0.162 * impact - 0.142 * air - (bike ? 0.43 : -0.134) * seat,
      0.199 * Math.sin(phase) * moving +
        Math.sin(t * 0.86) * 0.038 +
        side * Math.sin(Math.PI * seat) * 0.54,
      -0.047 * Math.sin(phase) * moving - g.turn * 0.16,
    )
    chest.rotation.x -= crossing * (bike ? 0.12 : 0.36) + 0.011 * breath
    chest.rotation.z += crossing * side * 0.22
    chest.rotation.y += g.turn * 0.15 * (1 - seat)
    hips.rotation.x = -0.033 * run * moving
    head.rotation.set(
      0.029 + 0.129 * run * moving,
      (close ? 0.032 : 0.094) * Math.sin(t * 0.79) * (1 - moving) -
        0.167 * Math.sin(phase) * moving +
        g.turn * 0.42,
      0.032 * Math.sin(t),
    )
    head.rotation.x += 0.165 * crossing + 0.024 * cycle * moving
    head.rotation.y -= side * crossing * 0.41
    for (const o of chest.children) if (o instanceof T.Mesh) o.visible = true
    neck.visible = true
    for (const limb of limbs)
      for (const o of limb.arm.children) if (o instanceof T.Mesh) o.visible = true
    if (close && orbit !== 0) {
      head.rotation.y += clamp(orbit, -1.1, 1.1) * 0.173
      head.rotation.x -= 0.006
      head.rotation.z -= 0.094
    }
    blink(t, close, clamp(orbit - head.rotation.y, -1, 1), run)
    head.rotation.x += clamp(vy, -4, 4) * 0.016
    head.rotation.z += 0.022 * Math.sin(t * 1.9)
    limbs.forEach(({ leg, knee, ankle, arm, elbow, hand, curl }, i) => {
      const s = i ? 1 : -1,
        pose = legPose(g.phase + i * 0.5, run, y, moving),
        swing = Math.cos(phase) * s * moving
      const thigh = mix(pose.hip, i ? 0.901 : 0.023, air)
      leg.rotation.set(
        mix(thigh, bike ? 1.07 : 1.295, seat),
        0,
        s * (0.025 + 0.05 * (1 - moving) + (bike ? 0.31 : 0.029) * seat),
      )
      knee.rotation.x = mix(mix(pose.knee, i ? -0.84 : -1.32, air), bike ? -1.666 : -1.02, seat)
      ankle.rotation.x = mix(mix(pose.foot, -0.48, air), -0.26, seat)
      arm.rotation.set(
        mix(
          -0.122 + swing * (0.414 + 0.327 * run) - 0.378 * run + 0.26 * air,
          bike ? 0.93 : 1.09,
          seat,
        ),
        0,
        s * (0.133 + 0.036 * Math.sin(t * 1.52) + 0.711 * air + 0.085 * moving),
      )
      elbow.rotation.set(0, 0, 0)
      hand.rotation.set(0, 0, 0)
      elbow.rotation.x = mix(0.242 + 0.922 * run - 0.122 * swing + 0.41 * air, 0.742, seat)
      curl(0.18 + 0.27 * moving + 0.14 * run + 0.66 * seat + 0.028 * breath - air * 0.14)
      hand.rotation.x = 0.096 + swing * 0.19
      const swingOut = s === side
      if (side) {
        leg.rotation.x += crossing * (swingOut ? (bike ? 0.55 : -0.24) : 0.45)
        leg.rotation.z += s * crossing * (swingOut ? (bike ? 1.17 : 0.52) : 0.17)
        knee.rotation.x -= crossing * (swingOut ? 0.41 : 0.69)
        arm.rotation.z += s * (swingOut ? 0.74 : 0.41) * crossing
        arm.rotation.x += crossing * (swingOut ? 0.15 : 0.69)
        elbow.rotation.x += crossing * (swingOut ? 0.08 : 0.51)
      }
      if (!seat) {
        arm.rotation.y = -s * (0.13 + 0.12 * run) * moving
        elbow.rotation.z = -s * 0.26 * moving * run
        hand.rotation.z += s * 0.064 * Math.sin(phase + 0.24) * moving
        hand.rotation.y += s * (0.077 * breath + 0.17 * run * moving)
        ankle.rotation.z = -leg.rotation.z * 0.66
      } else ankle.rotation.z = 0
    })
    shadow.visible = seat < 0.2 && air < 0.16
  }
  function solveArm(i: number, grip: V) {
    const down = at(0, 0, -1),
      { arm, elbow } = limbs[i],
      s = i ? 1 : -1
    const d = grip.clone().sub(arm.position)
    const length = clamp(d.length(), 0.05, 0.571)
    d.normalize()
    const along = (length * length + 0.303 ** 2 - 0.269 ** 2) / (2 * length)
    const bend = new V(s * 0.32, -1, 0.24)
    bend.addScaledVector(d, -bend.dot(d)).normalize()
    const joint = d
      .clone()
      .multiplyScalar(along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, 0.303 ** 2 - along ** 2)))
    arm.quaternion.setFromUnitVectors(down, joint.clone().normalize())
    const fore = new T.Quaternion().setFromUnitVectors(
      down,
      grip.sub(arm.position).sub(joint).normalize(),
    )
    elbow.quaternion.copy(arm.quaternion).invert().multiply(fore)
    return fore
  }
  // Two-link solve in the chest space. Elbows stay slightly outboard at full lock.
  function drive(
    wheel: T.Group,
    steering: number,
    inside: boolean,
    speed: number,
    braking: boolean,
    t: number,
    dt: number,
  ) {
    const relax = 1 - Math.exp(-dt * 8.1)
    load += ((braking ? Math.min(1, Math.abs(speed) * 0.23) : 0) - load) * relax
    roll += (clamp(steering * speed * 0.28, -1, 1) - roll) * relax
    if (inside) for (const o of chest.children) if (o instanceof T.Mesh) o.visible = false
    neck.visible = head.visible = !inside
    if (inside)
      for (const limb of limbs)
        for (const o of limb.arm.children) if (o instanceof T.Mesh) o.visible = false
    head.rotation.y += steering * 0.39
    chest.rotation.z = -0.073 * roll
    chest.rotation.x =
      0.113 - 0.087 * load + 0.006 * Math.sin(t * 7) * Math.min(1, Math.abs(speed) * 0.07)
    head.rotation.z += roll * 0.045
    head.rotation.x += 0.062 * load
    chest.updateWorldMatrix(true, false)
    wheel.updateWorldMatrix(true, false)
    const frame = new T.Matrix4().copy(chest.matrixWorld).invert().multiply(wheel.matrixWorld)
    limbs.forEach(({ hand, curl }, i) => {
      const s = i ? 1 : -1
      const grip = new V(0.185 * s, 0.066, 0.089).applyMatrix4(frame)
      const fore = solveArm(i, grip)
      const world = new T.Quaternion()
        .setFromRotationMatrix(frame)
        .multiply(new T.Quaternion().setFromEuler(new T.Euler(1.655, 0, -s * 0.06)))
      hand.quaternion.copy(fore).invert().multiply(world)
      curl(0.937 + load * 0.04 + Math.abs(roll) * 0.018 + 0.014 * Math.sin(t * 2.1 + i))
    })
  }
  function reach(door: T.Group, side: number, seat: number, opening: number, approaching: boolean) {
    // Pick the inboard hand on approach and the outboard one once seated.
    const inside = seat > 0.55
    const strength = clamp(opening, 0, 1) * (1 - clamp((inside ? 1 - seat : seat) * 3, 0, 1))
    if (strength <= 0) return
    const i = inside ? Number(side > 0) : Number(side < 0)
    const { arm, elbow, hand, curl } = limbs[i]
    chest.rotation.x -= strength * (inside ? 0.036 : 0.135)
    chest.rotation.y -= side * strength * (inside ? -0.16 : 0.18)
    head.rotation.x -= strength * 0.22
    head.rotation.y += strength * (inside ? -side : side) * 0.3
    const point = inside ? new V(-side * 0.166, -0.069, 0.697) : new V(side * 0.054, 0.015, 1.212)
    const target = chest.worldToLocal(door.localToWorld(point))
    const a = arm.quaternion.clone(),
      b = elbow.quaternion.clone()
    const dir = target.clone().sub(arm.position).normalize()
    solveArm(i, target.addScaledVector(dir, -0.1))
    arm.quaternion.slerp(a, 1 - strength)
    elbow.quaternion.slerp(b, 1 - strength)
    hand.rotation.x += strength * (approaching ? -0.15 : 0.15)
    hand.rotation.y = side * strength * (inside ? -0.81 : 0.59)
    curl(0.18 + 0.61 * strength)
  }
  return { root, animate, limbs, hips, head, chest, drive, reach }
}
