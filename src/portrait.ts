import * as T from 'three'
import { random, clamp, V } from './math'
import { shape, oval, group, canvasTexture } from './art'

// Model in millimetres around the eye line. Each section gives half-width,
// anterior extent and posterior extent. Smooth interpolation keeps the jaw continuous.
const sections = [
  [-121, 1, 92, -89],
  [-119, 21, 101, -63],
  [-113, 37, 107, -29],
  [-106, 49, 108, -2],
  [-94, 60, 106, 19],
  [-80, 68, 101, 39],
  [-70, 69.2, 99, 50],
  [-53, 69.45, 97, 62],
  [-37, 71, 96, 73],
  [-20, 75.6, 96, 84],
  [-5, 75, 96, 92],
  [13, 74, 98, 103],
  [36, 75.7, 94, 108],
  [60, 76.3, 88, 106],
  [77, 73, 79, 101],
  [92, 64, 67, 91],
  [106, 46, 49, 72],
  [114, 25, 22, 47],
  [117, 1, -10, 12],
]
function profile(y: number, k: number) {
  let i = 0
  while (i < sections.length - 2 && sections[i + 1][0] < y) i++
  const b = sections[i],
    c = sections[i + 1],
    a = sections[Math.max(0, i - 1)],
    d = sections[Math.min(sections.length - 1, i + 2)]
  const h = c[0] - b[0],
    t = clamp((y - b[0]) / h, 0, 1)
  return (
    (1 + 2 * t) * (1 - t) ** 2 * b[k] +
    (t * (1 - t) ** 2 * h * (c[k] - a[k])) / (c[0] - a[0]) +
    t * t * (3 - 2 * t) * c[k] +
    (t * t * (t - 1) * h * (d[k] - b[k])) / (d[0] - b[0])
  )
}
const g = (x: number) => Math.exp(-x * x)
function mouth(x: number) {
  return -67.2 - 0.0028 * x * x + 1.21 * g((x - 7) / 4.7) - 0.52 * g(x / 4)
}
function brow(x: number) {
  return 6.66 + 0.156 * (x - 13) - 0.0066 * (x - 35) ** 2
}
function form(x: number, y: number) {
  const a = Math.abs(x),
    lip = mouth(a)
  const socket = g((a - 32) / 19) * g((y - 0.035 * (a - 32)) / 10.4)
  const cheek = g((a - 44) / 19) * g((y + 21 - 0.14 * (a - 39)) / 14)
  const ridge = g((a - 30) / 23) * g((y - brow(a) - 1) / 8)
  const wing = g((a - 13.7) / 5.95) * g((y + 40.2) / 6.5)
  const nasal =
    g((x + 0.38 * Math.sin(y * 0.16)) / (8.35 + 0.058 * Math.max(-y, 0))) *
    (14 * g((y + 18) / 29) +
      10 * g((y + 34) / 16) +
      10.6 * g((y + 37) / 7.7) +
      4.2 * g((y + 42) / 5))
  const oral =
    g((a / 26) ** 2) *
    (5.45 * g((y - lip - 3.4) / 5.5) + 7 * g((y - lip + 6.1) / 5.1) - 3.55 * g((y - lip) / 1.5))
  const notch = g((a - 21.6 + 0.49 * (y + 48)) / 2.96) * g((y + 55) / 17)
  const plane = -5.3 * g((a - 54) / 13) * g((y + 48 + 0.73 * (a - 49)) / 24)
  const fold = -2.25 * g((a - 5 - 0.14 * (y - 16)) / 2.55) * g((y - 16) / 10)
  const chin = 3.5 * g((a - 8) / 14) * g((y + 99) / 12) - 3.4 * g((y + 83) / 4.5) * g(a / 16)
  const philtrum = 1.64 * g((a - 5.3) / 2.8) * g((y + 54) / 6) - 1.7 * g(x / 3.6) * g((y + 54) / 6)
  return (
    7.75 * cheek -
    9.4 * socket +
    9.4 * ridge +
    nasal +
    14.5 * wing +
    oral -
    2.5 * notch -
    3.7 * g((a - 10) / 4.5) * g((y + 43) / 3.7) +
    plane +
    fold +
    chin +
    philtrum +
    2.3 * g((y + 8 - 0.011 * (a - 32) ** 2) / 2.6) * g((a - 32) / 16) -
    0.85 * g((y + 12 - 0.015 * (a - 30) ** 2) / 2.26) * g((a - 32) / 17)
  )
}
function surface(x: number, y: number) {
  const w = profile(y, 1),
    u = clamp(x / w, -1, 1)
  return (
    -profile(y, 2) +
    (1 - Math.sqrt(Math.max(0, 1 - u * u))) * (0.65 * profile(y, 2) + 0.23 * profile(y, 3)) -
    form(x, y)
  )
}
function line(y: number, a: number) {
  const side = clamp((a - 18) / 32, 0, 1) * clamp((-y - 60 + a * 0.68) / 28, 0, 1)
  const moustache =
    g((y + 54 + 0.0105 * a * a) / 6.79) * g((a / 31) ** 2) * (0.51 + 0.32 * g((a - 12) / 12))
  return Math.max(
    0.82 * g((y + 108 + 0.16 * a) / 17),
    side * (0.4 + 0.34 * g((a - 66) / 9) + 0.14 * g((y + 93) / 20)),
    0.69 * g((y + 83) / 4) * g(a / 12),
    moustache,
  )
}
const colors = new T.MeshStandardMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  roughness: 0.74,
})
class Surface {
  points: number[] = []
  rgb: number[] = []
  indices: number[] = []
  grid(w: number, h: number, sample: (u: number, v: number) => [V, T.Color]) {
    const first = this.points.length / 3
    for (let j = 0; j <= h; j++)
      for (let i = 0; i <= w; i++) {
        const [p, c] = sample(i / w, j / h)
        this.points.push(p.x, p.y, p.z)
        this.rgb.push(c.r, c.g, c.b)
        if (i && j) {
          const a = first + j * (w + 1) + i
          this.indices.push(a - w - 2, a - 1, a, a - w - 2, a, a - w - 1)
        }
      }
  }
  mesh(root: T.Group, mat: T.Material = colors) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    geo.setIndex(this.indices)
    geo.computeVertexNormals()
    return shape(root, geo, mat)
  }
}

function headPoint(theta: number, y: number) {
  const c = Math.cos(theta),
    x = profile(y, 1) * Math.sin(theta)
  const front = profile(y, 2),
    rear = profile(y, 3),
    mid = -0.35 * front + 0.23 * rear
  const z = c > 0 ? surface(x, y) + form(x, y) * (1 - clamp(c * 5, 0, 1)) : mid - (rear - mid) * c
  return new V(x, y, z)
}

// A reduced mesh keeps the facial details out of the chase-camera shadow pass.
export function sculptHead(parent: T.Group) {
  const pivot = group(parent),
    root = group(pivot),
    far = group(pivot),
    rand = random(183)
  pivot.scale.set(0.001097, 0.001036, 0.001041)
  const skin = new T.Color(0xd58d6f),
    beard = new T.Color(0x332422),
    rose = new T.Color(0xa7554a)
  const sample = (u: number, v: number): [V, T.Color] => {
    const theta = (u - 0.5) * Math.PI * 2,
      y = v * 238 - 121
    const p = headPoint(theta, y),
      x = p.x,
      a = Math.abs(x)
    const col = skin
      .clone()
      .multiplyScalar(0.935 + 0.103 * rand() + 0.027 * Math.sin(theta * 12 + y * 0.086))
    if (Math.cos(theta) > 0) {
      const lip = mouth(a),
        cheek = g((a - 46) / 17) * g((y + 24) / 19)
      col.lerp(
        rose,
        0.23 * cheek + 0.22 * g(x / 13) * g((y + 37) / 9) + 0.08 * g(a / 9) * g((y - 5) / 25),
      )
      col.lerp(rose, 0.86 * g((y - lip + 1) / 7.2) * g((a / 27.5) ** 2))
      col.lerp(beard, clamp(0.77 * line(y, a) * (0.86 + 0.28 * rand()), 0, 0.95))
      const furrow = 0.48 * g((a - 5.64 - 0.22 * (y - 14)) / 1.7) * g((y - 15) / 11)
      const browshade = 0.34 * g((a - 33) / 24) * g((y - brow(a) + 4) / 5.2)
      const crease =
        0.16 * g((a - 33) / 15) * g((y + 11.8 - 0.015 * (a - 30) ** 2) / 1.5) +
        0.31 * g((a - 21 + 0.49 * (y + 48)) / 2.3) * g((y + 55) / 15)
      const browFold =
        0.14 *
        (g((y - 27 + 0.0017 * a * a) / 1.3) + 0.58 * g((y - 36 + 0.0016 * a * a) / 1.1)) *
        g(a / 33)
      const ao =
        furrow +
        crease +
        browFold +
        browshade +
        0.211 * g((a - 56) / 13) * g((y + 42 + 0.74 * (a - 51)) / 21) +
        0.59 * g((a - 32) / 21) * g((y - 1) / 11) +
        0.23 * g((a - 12) / 6) * g((y + 21) / 17) +
        0.36 * g((y + 46) / 4.1) * g(a / 20) +
        0.27 * g((y + 83) / 4.1) * g(a / 17) +
        0.59 * g((a - 11) / 4) * g((y + 43) / 2.7) +
        0.24 * g((a - 29) / 4) * g((y + 71) / 6) +
        0.18 * g((y + 63) / 3) * g(a / 20) +
        0.14 * g((a - 64) / 12) * g((y - 12) / 24)
      col.multiplyScalar(clamp(1 - ao, 0.123, 1.15))
    } else col.multiplyScalar(0.81)
    return [p, col]
  }
  const face = new Surface()
  face.grid(222, 167, sample)
  const pores = new Uint8Array(256 * 256)
  for (let i = 0; i < pores.length; i++) pores[i] = rand() * 255
  const bump = new T.DataTexture(pores, 256, 256, T.RedFormat)
  bump.wrapS = bump.wrapT = T.RepeatWrapping
  bump.minFilter = T.LinearMipmapLinearFilter
  bump.magFilter = T.LinearFilter
  bump.generateMipmaps = true
  bump.needsUpdate = true
  const dermis = face.mesh(
    root,
    new T.MeshStandardMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      bumpMap: bump,
      bumpScale: 0.082,
      roughness: 0.59,
    }),
  )
  const texcoords = []
  for (let j = 0; j <= 167; j++)
    for (let i = 0; i <= 222; i++) texcoords.push((i * 4) / 222, (j * 2) / 167)
  dermis.geometry.setAttribute('uv', new T.Float32BufferAttribute(texcoords, 2))
  const base = new Surface()
  base.grid(44, 37, sample)
  base.mesh(far)
  const details = new Surface()
  const stroke = (
    x: number,
    y: number,
    r: number,
    dx: number,
    dy: number,
    ink: T.Color,
    depth = 1.04,
  ) => {
    const i = details.points.length / 3
    for (const [xx, yy] of [
      [x - r, y],
      [x + r, y],
      [x + dx, y + dy],
    ]) {
      details.points.push(xx, yy, surface(xx, yy) - depth)
      details.rgb.push(ink.r, ink.g, ink.b)
    }
    details.indices.push(i, i + 2, i + 1)
  }
  // The iris moves below the lids, which close along the tear line.
  const iris = canvasTexture(512, 256, (c) => {
    c.fillStyle = '#e6d4c5'
    c.fillRect(0, 0, 512, 256)
    c.translate(256, 128)
    for (const [r, col] of [
      [78, '#1b1718'],
      [70, '#65717a'],
      [52, '#4e525a'],
      [42, '#76645d'],
    ] as const) {
      c.fillStyle = col
      c.beginPath()
      c.arc(0, 0, r, 0, Math.PI * 2)
      c.fill()
    }
    for (let i = 0; i < 300; i++) {
      c.rotate(0.138)
      c.strokeStyle = rand() < 0.52 ? '#dbebf355' : '#1e100c78'
      c.lineWidth = rand() * 2.6
      c.beginPath()
      c.moveTo(29 + rand() * 12, 0)
      c.lineTo(51 + rand() * 20, rand() * 6 - 3)
      c.stroke()
    }
    c.fillStyle = '#100e10'
    c.beginPath()
    c.arc(0, 0, 32, 0, 7)
    c.fill()
    c.fillStyle = '#fffbf3'
    c.beginPath()
    c.arc(23, -19, 12, 0, 7)
    c.fill()
    c.fillStyle = '#fff7e1aa'
    c.beginPath()
    c.arc(-27, -14, 4, 0, 7)
    c.fill()
  })
  const eyes: T.Mesh[] = [],
    maps: T.Texture[] = [],
    brows: T.Group[] = []
  for (const s of [-1, 1]) {
    const socket = group(root)
    socket.scale.x = s
    const eye = new Surface(),
      closed: number[] = [],
      uv: number[] = []
    const slit = (u: number) => {
      const arch = Math.sin(u * Math.PI) ** 0.74,
        base = 2.87 * (u - 0.42) - 0.5
      const lo = base - arch * (3.49 + 0.38 * Math.sin(u * 6)),
        hi = base + arch * (3.56 + 0.29 * Math.cos(u * 4))
      return { lo, hi, arch, base, shut: base - 2.03 * arch }
    }
    eye.grid(56, 18, (u, v) => {
      const x = 16 + 31 * u,
        { lo, hi, arch, shut } = slit(u),
        y = lo + (hi - lo) * v
      const z = surface(x, y) - 1.4 - 4.25 * arch * Math.sin(Math.PI * v)
      closed.push(x, shut, surface(x, shut) - 1.4)
      uv.push(0.5 + (s * (x - 32)) / 41, 0.5 + (y - 0.53) / 20.5)
      const shade = (0.215 + 0.43 * arch) * (1 - 0.78 * v ** 3)
      return [new V(x, y, z), new T.Color(0xf4edec).multiplyScalar(shade)]
    })
    const map = iris.clone()
    maps.push(map)
    const cornea = eye.mesh(
      socket,
      new T.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.24, side: T.DoubleSide }),
    )
    cornea.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    const morph = (m: T.Mesh, positions: number[]) => {
      m.geometry.morphAttributes.position = [new T.Float32BufferAttribute(positions, 3)]
      m.updateMorphTargets()
      eyes.push(m)
    }
    morph(cornea, closed)
    const lid = new Surface(),
      p: number[] = []
    for (const upper of [false, true]) {
      lid.grid(56, 6, (u, v) => {
        const { lo, hi, shut, arch } = slit(u)
        const x = 16 + u * 31,
          y = upper ? hi : lo,
          edge = y + (upper ? 5.4 : -3.25) * arch
        const rim = (h: number) => {
          const level = h + (edge - h) * v
          return new V(
            x,
            level,
            surface(x, level) - 1.92 * (1 - v) - Math.sin(Math.PI * v) * 1.28 * arch + 0.26 * v,
          )
        }
        const q = rim(shut)
        p.push(q.x, q.y, q.z)
        const tone =
          v === 0
            ? new T.Color(upper ? 0x231615 : 0x704237)
            : skin
                .clone()
                .multiplyScalar(
                  upper ? 0.15 + 0.28 * Math.sin(v * Math.PI) : 0.31 + 0.21 * Math.sin(v * Math.PI),
                )
        return [rim(y), tone]
      })
    }
    morph(lid.mesh(socket), p)
    const browRoot = group(root)
    brows.push(browRoot)
    const browHair = new Surface()
    browHair.grid(43, 5, (u, v) => {
      const x = 10 + 46 * u,
        y = brow(x) + (v - 0.51) * (9.2 - 5.1 * u) * Math.sin(Math.PI * u) ** 0.33
      return [
        new V(s * x, y, surface(x, y) - 1.3),
        new T.Color(0x38241e).multiplyScalar(0.6 + rand()),
      ]
    })
    for (let n = 0; n < 440; n++) {
      const x = 10 + rand() * 45
      const y = brow(x) + (rand() - 0.48) * (8.45 - 0.085 * (x - 10))
      const dx = s * (0.6 + rand() * 3.6),
        dy = 4.6 * Math.cos(x * 0.049) + rand() * 2.3
      const ix = browHair.points.length / 3
      for (const [xx, yy] of [
        [s * x - 0.41, y],
        [s * x + 0.41, y + 0.57],
        [s * x + dx, y + dy],
      ]) {
        browHair.points.push(xx, yy, surface(xx, yy) - 1.81)
        const f = 0.41 + rand() * 1.38
        browHair.rgb.push(0.041 * f, 0.016 * f, 0.009 * f)
      }
      browHair.indices.push(ix, ix + 2, ix + 1)
    }
    browHair.mesh(browRoot)
    details.grid(24, 6, (u, v) => {
      const x = 5.5 + 10.55 * u,
        y = -43.12 + 2.05 * Math.sin(Math.PI * u) ** 0.69 * (v * 2 - 1) + 0.15 * (x - 10)
      return [new V(s * x, y, surface(x, y) - 1.16), new T.Color(0x472422)]
    })
    // Fine creases around the orbital rim, nose and corners of the mouth.
    for (const [x0, y0, x1, y1, sag] of [
      [45, -2, 57, -5, 1],
      [48, -4, 56, -10, -0.4],
      [19, -44, 33, -68, 2.5],
      [25, -71, 30, -77, 1],
      [7, 9, 11, 25, 0.4],
    ]) {
      details.grid(24, 1, (u, v) => {
        const x = s * (x0 + (x1 - x0) * u),
          y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * (sag + v * 0.68)
        return [new V(x, y, surface(x, y) - 0.29), new T.Color(0x8a5342)]
      })
    }
    oval(root, 0xc58064, s * 76, -12, 0, 25, 60, 31).rotation.z = -s * 0.251
    oval(root, 0x914933, s * 80, -9, -10, 14, 36, 15).rotation.z = -s * 0.23
    oval(far, 0xb6785e, s * 77, -10, 0, 26, 64, 31).rotation.z = -s * 0.25
    oval(far, 0x38211a, s * 32, 0, surface(32, 0) - 2, 29, 6, 6)
    oval(far, 0x3d241b, s * 34, 11, surface(34, 11) - 1, 42, 7, 8).rotation.z = s * 0.14
    for (let i = 0; i < 2; i++)
      details.grid(44, 8, (u, v) => {
        const a = u * Math.PI * 2,
          b = v * Math.PI * 2,
          z = 2 + Math.cos(b) * 3
        const w = i ? 6 : 11,
          h = i ? 13 : 24
        return [
          new V(
            s * (77 + Math.cos(a) * 5.4 + (w + 2.21 * Math.cos(b)) * Math.sin(a)),
            -11 + (h + 2.64 * Math.cos(b)) * Math.cos(a),
            -9 - z - 2.9 * Math.sin(b) + 4 * i,
          ),
          skin.clone().multiplyScalar(0.76 + 0.18 * Math.sin(b)),
        ]
      })
  }
  details.grid(54, 4, (u, v) => {
    const x = (u - 0.5) * 58,
      y = mouth(Math.abs(x)) + (v - 0.5) * 1.49 * Math.sin(u * Math.PI) ** 0.5
    return [new V(x, y, surface(x, y) - 1.86), new T.Color(0x3d1c1a)]
  })
  // Short dark growth follows the contours of the jaw. Fine changes of
  // direction keep the upper lip and chin distinct from cheek stubble.
  for (let n = 0; n < 16300; n++) {
    const x = rand() * 144 - 72,
      y = -18 - 101 * rand(),
      a = Math.abs(x)
    if (
      a > profile(y, 1) - 3 ||
      line(y, a) < 0.25 + rand() * 0.57 ||
      (Math.abs(y - mouth(a)) < 7 && a < 25)
    )
      continue
    const lip = y > -66 && a < 25,
      chin = y < -93
    stroke(
      x,
      y,
      0.119 + rand() * 0.157,
      x * (lip ? 0.073 : chin ? -0.034 : 0.017) + rand() - 0.5,
      -(lip ? 2.65 : 1.11) - 2.25 * rand(),
      beard.clone().multiplyScalar(0.34 + rand() * 1.14),
      0.71,
    )
  }
  for (let i = 0; i < 100; i++) {
    const x = rand() * 49 - 24.5,
      y = mouth(Math.abs(x)) - 2.4 - rand() * 4
    stroke(x, y, 0.15, 0.09 * x, -1.7, rose.clone().multiplyScalar(0.89 + rand() * 0.62), 0.42)
  }
  // A tapered join from the clipped temples down to the stubble.
  for (const s of [-1, 1])
    for (let k = 0; k < 1450; k++) {
      const y = -9 - rand() * 71,
        a = s * (1.16 + (rand() + rand() - 1) * (0.12 - 0.007 * y))
      const p = headPoint(a, y),
        f = 1 - (y + 55) / 60
      const n = details.points.length / 3
      const ink = beard.clone().multiplyScalar(0.63 + rand() * 1.12 + f * 0.42)
      for (const v of [
        p.clone(),
        p.clone().add(new V(0.14 * s, 0.05, 0.31)),
        p.clone().add(new V(0, -0.97 - rand() * 1.8, -0.14)),
      ]) {
        details.points.push(v.x + 0.5 * s, v.y, v.z - 0.55)
        details.rgb.push(ink.r, ink.g, ink.b)
      }
      details.indices.push(n, n + 1, n + 2)
    }
  const punches = details.mesh(root)
  // Compress the lower lip and chin slightly on each breath.
  for (const m of [dermis, punches]) {
    const pos = m.geometry.attributes.position,
      rest = []
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i)
      const weight = clamp((-y - 64) / 12, 0, 1) * clamp((-z - 28) / 64, 0, 1) * g(x / 45)
      rest.push(x + 0.16 * weight, y - 1.32 * weight, z + 0.59 * weight)
    }
    m.geometry.morphAttributes.position = [new T.Float32BufferAttribute(rest, 3)]
    m.updateMorphTargets()
  }
  // A close fade following the temples, then short, lifted locks on the crown.
  const hair = new Surface(),
    brown = new T.Color(0x462b1d)
  const tau = Math.PI * 2
  function edge(a: number) {
    const c = Math.cos(a),
      b = Math.acos(c)
    return (
      -15 +
      48 * c +
      27 * clamp((c - 0.37) / 0.34, 0, 1) +
      13 * g((b - 0.69) / 0.255) +
      3.2 * Math.sin(a * 2.8) -
      4.1 * g((a + 0.076) / 0.22) -
      22 * g((b - 1.298) / 0.114) +
      23 * g((b - 1.588) / 0.232) +
      Math.sin(a * 17) +
      0.57 * Math.sin(a * 45)
    )
  }
  function cap(theta: number, h: number, lift: number) {
    const y = Math.min(h, 117),
      top = clamp((h - 43) / 72, 0, 1)
    const p = headPoint(theta, y),
      r = 1.5 + lift + top ** 3 * 3
    p.x += Math.sin(theta) * r * (1 - top * 0.65)
    p.z -= Math.cos(theta) * r
    p.y += top * r * 0.76
    return p
  }
  const undercoat = (u: number, v: number): [V, T.Color] => {
    const a = (u - 0.5) * tau,
      bottom = edge(a)
    const h = bottom + (117 - bottom) * Math.sin(v * 1.571)
    const fade = (1 - clamp((h - bottom) / 33, 0, 1)) * clamp((1 - Math.cos(a)) * 1.34, 0, 1)
    return [
      cap(a, h, 0.45),
      brown
        .clone()
        .multiplyScalar(0.42 + 0.39 * rand())
        .lerp(skin, (0.093 + 0.21 * rand()) * fade),
    ]
  }
  hair.grid(184, 52, undercoat)
  const farHair = new Surface()
  farHair.grid(66, 18, undercoat)
  // Sweep tapered locks along the head. The sides grow backwards at the temple.
  const tuft = (p: V, q: V, end: V, w: number, tone: number, thin: boolean, normal: V) => {
    const across = end.clone().sub(p).cross(normal).normalize()
    const glint = rand() * 0.59 + 0.44
    const locks = (u: number, v: number): [V, T.Color] => {
      const k = 1 - v
      const pt = p
        .clone()
        .multiplyScalar(k * k)
        .addScaledVector(q, 2 * k * v)
        .addScaledVector(end, v * v)
      const width = w * Math.pow(k, 0.62) * (0.33 + 0.9 * Math.sin(v * 2.7))
      pt.addScaledVector(across, width * (u - 0.5)).addScaledVector(
        normal,
        width * (u === 0.5 ? 0.18 : 0),
      )
      const l =
        tone *
        (0.35 + v * 0.49 + glint * Math.sin(Math.PI * v) * 0.61) *
        (u === 0.5 ? 1.3 : u < 0.5 ? 0.81 : 0.64)
      return [pt, brown.clone().multiplyScalar(l)]
    }
    hair.grid(thin ? 1 : 2, thin ? 4 : 6, locks)
    if (!thin) farHair.grid(1, 3, locks)
  }
  for (let i = 0; i < 4500; i++) {
    const a = (rand() - 0.5) * tau,
      h = edge(a) - rand() * 2 + rand() ** 1.55 * (116 - edge(a))
    const forward = clamp((Math.cos(a) - 0.44) * 2, 0, 1)
    const top = clamp((h - 53) / 48, 0, 1)
    const thick = i % 7 === 0 && h > 82
    const length = 4 + rand() * 6 + (thick ? 1 : 0.8) * ((16 + rand() * 13) * forward + top * 9.5)
    const w = thick ? 4 + rand() * 8 : 0.24 + rand() * 0.93
    const p = cap(a, h, rand() * 1.4 - 0.5)
    const n = new V(Math.sin(a), top * 1.6, -Math.cos(a)).normalize()
    const d = new V(
      -Math.sin(a) * 0.44 + 0.21 * Math.sin(a * 8) - 0.53 + 0.44 * (rand() - 0.5),
      0.38 + rand() * 0.36 - top * 0.65,
      0.69 + rand() * 0.44,
    )
    if (Math.cos(a) < -0.25) d.set(-Math.sin(a) * 0.26 + (rand() - 0.5) * 0.22, -0.95, 0.16)
    d.addScaledVector(n, -n.dot(d)).normalize()
    const high = 0.75 + top * 3.2 + forward * 2.4
    const q = p
      .clone()
      .addScaledVector(n, high * (0.62 + rand() * 0.75))
      .addScaledVector(d, 0.38 * length)
    const end = p
      .clone()
      .addScaledVector(n, high * rand() - 0.0034 * length * length)
      .addScaledVector(d, length)
    tuft(p, q, end, w, (thick ? 0.46 : 0.54) + rand() * (thick ? 0.98 : 1.44), !thick, n)
  }
  // Fan each lock into thinner filaments. Neighbouring locks follow the
  // same parting but have independent tips and warm/cool highlights.
  for (let tier = 0; tier < 4; tier++) {
    const count = 39 - tier * 4
    for (let i = 0; i < count; i++) {
      const a = ((i + rand() * 0.7) / count - 0.5) * (1.95 + tier * 0.1)
      const h = Math.min(108, edge(a) + tier * 11.6 + rand() * 5 - 2.6)
      const n = new V(Math.sin(a), 0.52 + 0.31 * tier, -Math.cos(a)).normalize()
      const flow = Math.tanh((a - 0.44) * 6)
      const dir =
        (-15 + 12 * flow - a * 7 + Math.sin(a * 7) * 3.1) * clamp((a + 0.88) * 2.3, 0, 1) - a * 9
      const length = (0.72 + rand() * 0.34) * (0.48 + 0.52 * clamp((1.1 - Math.abs(a)) * 3.1, 0, 1))
      const lift = (17 + rand() * 8 - tier * 2.35) * length
      const p = cap(a, h, 0.66)
      const q = p.clone().add(new V(dir * 0.47 * length, lift * 0.79, -5 + tier * 3.2))
      const e = p.clone().add(new V(dir * length, lift, 16 * length + rand() * 7 + tier * 1.31))
      const shade = 0.61 + rand() * 0.81
      const width = 4 + rand() * 7
      tuft(p, q, e, width, shade, false, n)
      for (let j = 0; j < 9; j++) {
        const k = (rand() - 0.5) * width,
          off = new V(k, rand() * 3 - 1.9, Math.sin(a) * k)
        const tip = e
          .clone()
          .addScaledVector(off, 0.48)
          .add(new V(rand() * 6 - 3, rand() * 4 - 1, rand() * 5 - 1))
        tuft(
          p.clone().add(off),
          q
            .clone()
            .add(off)
            .addScaledVector(n, 1.3 + rand() * 2),
          tip,
          0.22 + rand() * 0.66,
          shade * (0.56 + rand() * 1.26),
          true,
          n,
        )
      }
    }
  }
  // Keep the fade at the temple dense enough in grazing light. Fine strands
  // follow the skull tangent instead of projecting away from the sideburns.
  for (const side of [-1, 1])
    for (let i = 0; i < 1680; i++) {
      const a = 0.95 + rand() * 0.94,
        theta = a * side,
        low = edge(theta)
      const t = Math.sqrt(rand()),
        h = low + t * (89 - low)
      const p = cap(theta, h, 0.92 + rand() * 1.14)
      const q = cap(theta + side * 0.073, h + 2, 2.37)
      const tip = cap(theta + side * (0.093 + rand() * 0.097), h + 3 + rand() * 3, 0.73)
      tuft(
        p,
        q,
        tip,
        0.29 + 0.91 * rand(),
        0.44 + rand() * 0.93,
        true,
        new V(Math.sin(theta), 0.21, -Math.cos(theta)).normalize(),
      )
    }
  hair.mesh(
    root,
    new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.54 }),
  )
  farHair.mesh(far)
  root.name = 'Fine face'
  far.name = 'Street face'
  return (t: number, near = true, attention = 0, effort = 0) => {
    root.visible = near
    far.visible = !near
    if (!near) return
    const jaw = 0.37 + 0.34 * Math.sin(t * 1.6) + 0.23 * effort
    punches.morphTargetInfluences![0] = dermis.morphTargetInfluences![0] = jaw
    const shift = Math.sin(t * 1.17) + Math.sin(t * 0.88)
    const glance = clamp(0.057 * Math.tanh(shift * 5) + attention, -1, 1)
    for (let i = 0; i < 2; i++) {
      maps[i].offset.set(glance * 0.17, 0.009 * Math.sin(t * 1.42) - 0.012)
      brows[i].position.y = 0.62 * Math.sin(t * 1.3) + 0.62 * Math.sin(0.93 * t + i) - effort * 0.98
      brows[i].rotation.z = 0.008 * Math.sin(1.75 * t + i)
    }
    const blink = Math.max(
      0,
      1 - Math.abs(((t + 1.39) % 4.67) - 0.094) / 0.094,
      1 - Math.abs(((t + 0.17) % 6.79) - 0.087) / 0.087,
    )
    for (const eye of eyes) eye.morphTargetInfluences![0] = Math.sin(blink * Math.PI * 0.5)
  }
}

// Crowd faces share the silhouette and feature curves, but reuse a compact
// vertex-coloured mesh for each age / beard profile. No canvas per citizen.
const streets = new Map<string, T.BufferGeometry>()
function shared(name: string, make: (s: Surface) => void) {
  if (!streets.has(name)) {
    const s = new Surface()
    make(s)
    streets.set(name, s.mesh(new T.Group()).geometry)
  }
  return streets.get(name)!
}
const dyes = new Map<number, T.MeshStandardMaterial>()
export function dye(color: number) {
  if (!dyes.has(color))
    dyes.set(
      color,
      new T.MeshStandardMaterial({
        color,
        vertexColors: true,
        roughness: 0.77,
        side: T.DoubleSide,
      }),
    )
  return dyes.get(color)!
}
export function citizenFace(head: T.Group, tone: number, id: number) {
  const style = id % 6,
    lean = style === 1 || style === 3,
    beard = style === 0 || style === 4
  const tint = [0x312222, 0x44271d, 0x241c1c, 0x623c24, 0x423636, 0x251e22][style]
  head.scale.set(0.001 * (lean ? 0.94 : 1.02), 0.001 * (1 + 0.024 * (id % 3)), 0.001)
  const white = new T.Color(0xffffff),
    neutral = new T.Color(0xb66858)
  const skin = shared(lean ? 'fine' : beard ? 'bearded' : 'regular', (s) => {
    // Concentrate angular samples at the front, including the orbital hollow.
    s.grid(50, 46, (u, v) => {
      const b = u * 2 - 1,
        a = b * (1.25 + 1.891593 * Math.abs(b)),
        y = v * 238 - 121
      const p = headPoint(a, y),
        x = Math.abs(p.x)
      const front = clamp(Math.cos(a) * 4, 0, 1)
      if (lean) {
        p.x *= 1 - 0.109 * g((y + 88) / 35)
        p.z += front * 4.2 * g((y + 37) / 16) * g(x / 20)
      }
      const eye = g((x - 32) / 19) * g((y - 2) / 10)
      const browShadow = 0.55 * g((y - brow(x)) / 5) * g((x - 30) / 22)
      const shade =
        1 -
        front *
          (0.63 * eye +
            browShadow +
            0.23 * g((x - 54) / 12) * g((y + 42) / 16) +
            0.41 * g((y + 45) / 5) * g(x / 16))
      const c = white
        .clone()
        .lerp(
          neutral,
          front *
            (0.85 * g((y - mouth(x)) / 7) * g(x / 22) + 0.22 * g((x - 44) / 18) * g((y + 26) / 16)),
        )
      return [
        p,
        c.multiplyScalar(Math.max(0.12, shade * (1 - (beard ? 0.63 : 0.08) * line(y, x) * front))),
      ]
    })
    for (const side of [-1, 1]) {
      for (const [x, y, z, w, h] of [
        [76, -12, 0, 12, 29],
        [79, -10, -6, 8, 18],
      ]) {
        s.grid(10, 8, (u, v) => {
          const a = u * 6.283,
            b = (v - 0.5) * Math.PI
          return [
            new V(
              side * (x + w * Math.cos(a) * Math.cos(b) + 4 * Math.sin(b)),
              y + h * Math.sin(b),
              z + w * Math.sin(a) * Math.cos(b),
            ),
            white.clone().lerp(neutral, z ? 0.63 : 0.21),
          ]
        })
      }
      s.grid(12, 3, (u, v) => {
        const x = 11 + 44 * u,
          y = brow(x) + 2 + (v - 0.5) * (lean ? 5.2 : 8.1) * Math.sin(Math.PI * u) ** 0.55
        return [new V(x * side, y, surface(x, y) - 1.52), new T.Color(0x463333)]
      })
      s.grid(8, 2, (u, v) => {
        const x = 6 + 10 * u,
          y = -43 + Math.sin(Math.PI * u) * (v - 0.5) * 3
        return [new V(x * side, y, surface(x, y) - (lean ? -1 : 2)), new T.Color(0x542c2b)]
      })
    }
    s.grid(26, 4, (u, v) => {
      const x = (u - 0.5) * 52,
        y = mouth(Math.abs(x)) + (v - 0.46) * 6 * Math.sin(Math.PI * u)
      return [
        new V(x, y, surface(x, y) - 1.3),
        new T.Color(lean ? 0xbf514c : 0xaf6156).multiplyScalar(0.32 + Math.abs(v - 0.5)),
      ]
    })
  })
  shape(head, skin, dye(tone))
  const eyelids = group(head)
  const eyes = shared('eyes', (s) => {
    for (const side of [-1, 1]) {
      s.grid(17, 6, (u, v) => {
        const x = 16 + 31 * u,
          y = (v - 0.5) * 8.54 * Math.sin(Math.PI * u) ** 0.76 + 1.54 * (u - 0.5)
        const d = Math.hypot(x - 32, y)
        const c = d < 3 ? 0x160e0d : d < 6.1 ? 0x553831 : 0xe4d8cd
        return [
          new V(
            side * x,
            y,
            surface(x, y) - 1.96 - 2.37 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v),
          ),
          new T.Color(c).multiplyScalar(1 - 0.57 * v ** 3),
        ]
      })
    }
  })
  shape(eyelids, eyes, colors)
  const hair = shared('style' + style, (s) => {
    const rng = random(63 + style)
    const waves = style === 2 || style === 5,
      cropped = style === 4 || style === 0
    const base = (a: number, h: number) => {
      const c = Math.cos(a),
        side = Math.sin(a)
      const line = -7 + 49 * c + 20 * clamp((c - 0.42) * 3, 0, 1) + 8 * Math.sin(3 * a) * g(a / 1.3)
      const y = line + (116.95 - line) * h
      const root = headPoint(a, y)
      const lift = (waves ? 14 : cropped ? 4 : 7) * (1 - 0.39 * h) + 0.84 * Math.cos(17 * a + h * 6)
      return root.add(new V(side * lift * (1 - h), lift * h, -c * lift * (1 - h)))
    }
    s.grid(43, 16, (u, v) => {
      const a = (u - 0.5) * 6.283
      return [base(a, v), white.clone().multiplyScalar(0.53 + rng() * 0.54)]
    })
    for (let i = 0; i < (cropped ? 48 : 135); i++) {
      const a = rng() * 6.283 - 3.14159,
        h = rng() * 0.96
      const p = base(a, h),
        end = base(a + 0.22, h + (1 - h) * 0.32)
      const n = new V(Math.sin(a), h, -Math.cos(a)).normalize()
      s.grid(2, 3, (u, v) => {
        const r = p
          .clone()
          .lerp(end, v)
          .addScaledVector(n, (waves ? 9 : 4) * Math.sin(v * Math.PI) + (u === 0.5 ? 1.8 : 0))
        r.addScaledVector(new V(Math.cos(a), 0, Math.sin(a)), (u - 0.5) * 15 * (1 - v))
        return [r, white.clone().multiplyScalar(0.54 + rng() * 0.85)]
      })
    }
  })
  shape(head, hair, dye(tint))
  if (style === 1 || style === 3) {
    oval(head, tint, 0, 42, 95, 143, 132, 93)
    if (style === 1) oval(head, tint, 0, 92, 106, 107, 92, 95)
    else oval(head, tint, 0, -9, 104, 96, 185, 68).rotation.x = -0.36
  }
  return (t: number) => {
    const phase = (t + id * 0.715) % (3.16 + 0.39 * (id % 4))
    eyelids.scale.y = 1 - 0.98 * Math.max(0, 1 - Math.abs(phase - 0.09) / 0.091)
  }
}
