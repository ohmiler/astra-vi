import { bake, bevel, piping } from './coachwork'
import { interior } from './cabin'
import * as T from 'three'
import { at } from './math'
import { group, box, oval, cyl, shape, link, label, glass, chrome, dark, shade, Paint } from './art'
import { Car, Kind, specs } from './vehicle'
// Oval cross-sections stitched around a longitudinal or vertical spine.
export function shell(
  g: T.Object3D,
  c: Paint,
  rings: number[][],
  vertical = false,
  hollow = false,
) {
  const pos: number[] = [],
    idx: number[] = [],
    n = 28
  rings.forEach(([z, w, lo, hi], j) => {
    for (let i = 0; i < n; i++) {
      const t = (i * 2 * Math.PI) / n,
        curve = (a: number) => Math.sign(a) * Math.pow(Math.abs(a), vertical ? 0.86 : 0.5)
      const x = w * curve(Math.cos(t)),
        y = (lo + hi + (hi - lo) * curve(Math.sin(t))) / 2
      pos.push(x, vertical ? z : y, vertical ? y : z)
      if (j && !(hollow && j >= 5 && j <= 6 && (i < n / 2 || i > n - 3 || i < n / 2 + 2))) {
        const k = j * n + i,
          l = j * n + ((i + 1) % n)
        idx.push(k - n, l - n, l, k - n, l, k)
      }
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(vertical ? idx.reverse() : idx)
  geo.computeVertexNormals()
  return shape(g, geo, c)
}
export { person } from './citizens'
export function automobile(kind: Kind, color: string) {
  const c = specs[kind],
    root = new T.Group(),
    g = group(root, 0, -c.height, 0)
  const paint = new T.MeshPhysicalMaterial({
    color,
    metalness: 0.34,
    roughness: 0.24,
    clearcoat: 1,
    clearcoatRoughness: 0.115,
    side: T.DoubleSide,
  })
  const rim = chrome.clone()
  const tail = new T.MeshStandardMaterial({
    color: 0xd51b14,
    emissive: 0xff2014,
    emissiveIntensity: 0.23,
  })
  const lamp = new T.MeshStandardMaterial({ color: 0xeaffff, emissive: 0xffefd3 })
  const wheels: T.Group[] = [],
    doors: T.Group[] = []
  shell(
    g,
    paint,
    [
      [-2.24, 0.01, 0.38, 0.57],
      [-2.2, 0.74, 0.27, 0.64],
      [-1.96, 0.952, 0.22, 0.774],
      [-1.37, 0.995, 0.22, 0.837],
      [-0.79, 0.962, 0.267, 0.816],
      [0.2, 0.952, 0.262, 0.835],
      [1.26, 1.015, 0.237, 0.939],
      [1.83, 0.979, 0.242, 0.959],
      [2.145, 0.91, 0.327, 0.9],
      [2.18, 0.016, 0.39, 0.85],
    ],
    false,
    true,
  )
  const cabin = glass.clone()
  cabin.roughness = 0.115
  cabin.color.setHex(0x253540)
  cabin.envMapIntensity = 1.82
  cabin.metalness = 0.66
  cabin.side = T.FrontSide
  cabin.transparent = true
  cabin.opacity = 0.43
  cabin.depthWrite = false
  if (kind !== 'suv') {
    shell(g, cabin, [
      [-1.06, 0.81, 0.738, 0.797],
      [-0.37, 0.724, 0.761, 1.242],
      [-0.235, 0.688, 0.792, 1.294],
      [0.51, 0.698, 0.808, 1.274],
      [0.97, 0.774, 0.81, 1.104],
      [1.54, 0.824, 0.817, 0.914],
    ])
    shell(g, paint, [
      [-0.35, 0.684, 1.225, 1.25],
      [-0.17, 0.711, 1.26, 1.321],
      [0.54, 0.717, 1.243, 1.313],
      [0.73, 0.704, 1.185, 1.25],
      [0.82, 0.68, 1.171, 1.19],
    ])
  }
  const carbon = 0x191a22
  bevel(g, carbon, 0, 0.324, 2.088, 1.775, 0.228, 0.245, 0.099)
  bevel(g, paint, 0, 0.491, 2.108, 1.804, 0.272, 0.212, 0.089)
  bevel(g, carbon, 0, 0.721, 2.118, 1.785, 0.213, 0.176, 0.084)
  bevel(g, 0x392127, 0, 0.707, 2.194, 1.672, 0.118, 0.042, 0.021)
  bevel(g, carbon, 0, 0.51, 2.209, 0.646, 0.222, 0.04, 0.018)
  label(
    g,
    kind === 'suv' ? 'MB   819' : kind === 'supercar' ? 'VS   407' : 'SB   618',
    0,
    0.512,
    2.238,
    0.466,
    0.139,
    '#fff6d9',
    '#132a44',
  )
  bevel(g, chrome, 0, 0.758, 2.21, 0.101, 0.047, 0.026, 0.011)
  bevel(g, carbon, 0, 0.351, -2.178, 1.62, 0.226, 0.118, 0.05)
  bevel(g, carbon, 0, 0.232, -2.133, 1.936, 0.061, 0.214, 0.029)
  for (let j = -2; j <= 2; j++)
    bevel(g, carbon, j * 0.173, 0.244, 2.103, 0.031, 0.117, 0.319, 0.011)
  if (kind !== 'suv') {
    piping(
      g,
      paint,
      0.034,
      at(-0.866, 1.88, 0.945),
      at(-0.598, 2.026, 0.981),
      at(0, 2.062, 0.982),
      at(0.598, 2.026, 0.981),
      at(0.866, 1.88, 0.945),
    )
    bevel(g, paint, 0, 0.962, 1.986, 1.56, 0.053, 0.158, 0.025)
    bevel(g, tail, 0, 1.218, 0.767, 0.49, 0.022, 0.018, 0.008)
    for (let j = 0; j < 5; j++)
      box(g, 0x2a3642, 0, 1.147 - j * 0.048, 0.902 + j * 0.148, 1.23, 0.009, 0.019)
  }
  for (const s of [-1, 1]) {
    for (const h of [0.682, 0.757]) {
      piping(
        g,
        tail,
        0.013,
        at(s * 0.214, 2.222, h),
        at(s * 0.71, 2.222, h),
        at(s * 0.827, 2.19, h + 0.014),
        at(s * 0.913, 2.056, h + 0.022),
      )
    }
    for (let k = 0; k < 3; k++) {
      bevel(g, tail, s * (0.558 + 0.091 * k), 0.721, 2.22, 0.049, 0.058, 0.018, 0.007).rotation.z =
        -s * 0.35
    }
    bevel(g, tail, s * 0.735, 0.446, 2.207, 0.219, 0.024, 0.028, 0.011)
    bevel(g, carbon, s * 0.667, 0.337, 2.187, 0.399, 0.185, 0.101, 0.046)
    piping(
      g,
      chrome,
      0.008,
      at(s * 0.17, 2.215, 0.819),
      at(s * 0.738, 2.185, 0.819),
      at(s * 0.908, 2.023, 0.82),
    )
    for (let k = 0; k < 3; k++)
      box(g, carbon, s * 0.712, 0.456 + k * 0.05, -2.157, 0.294, 0.019, 0.082).rotation.y =
        -s * 0.32
    box(g, lamp, s * 0.64, 0.604, -2.139, 0.415, 0.067, 0.08).rotation.y = -s * 0.295
    for (const x of [0.58, 0.736]) {
      cyl(g, chrome, s * x, 0.334, 2.192, 0.129, 0.173).rotation.x = 1.571
      cyl(g, 0x0a0a10, s * x, 0.334, 2.201, 0.103, 0.173).rotation.x = 1.571
    }
    if (kind !== 'suv') link(g, paint, at(s * 0.828, -1, 0.79), at(s * 0.673, -0.26, 1.274), 0.047)
    if (kind !== 'suv') link(g, paint, at(s * 0.823, 1.49, 0.89), at(s * 0.67, 0.526, 1.267), 0.111)
    if (kind !== 'suv') box(g, dark, s * 0.731, 1.056, 0.429, 0.04, 0.46, 0.058)
    box(g, dark, s * 0.948, 0.248, 0, 0.095, 0.072, 1.88)
    piping(
      g,
      dark,
      0.007,
      at(s * 0.943, -0.82, 0.757),
      at(s * 0.945, -0.68, 0.317),
      at(s * 0.952, 0.25, 0.293),
      at(s * 0.969, 0.625, 0.338),
      at(s * 0.948, 0.72, 0.809),
    )
    piping(
      g,
      paint,
      0.017,
      at(s * 0.934, -0.96, 0.77),
      at(s * 0.942, 0.21, 0.814),
      at(s * 0.98, 1.19, 0.855),
      at(s * 0.927, 1.86, 0.853),
    )
    const door = group(g, s * 0.925, 0.72, -0.766)
    doors.push(door)
    door.name = s < 0 ? 'Driver door' : 'Passenger door'
    bevel(door, paint, 0, -0.15, 0.71, 0.063, 0.454, 1.37, 0.027)
    box(door, chrome, s * 0.044, 0.015, 1.215, 0.023, 0.03, 0.153)
    oval(door, paint, s * 0.126, kind === 'suv' ? 0.464 : 0.16, 0.104, 0.229, 0.103, 0.149)
    oval(door, glass, s * 0.129, kind === 'suv' ? 0.463 : 0.159, 0.136, 0.212, 0.085, 0.121)
    const seat = group(g, s * 0.391, 0.502, 0.08)
    seat.name = s < 0 ? 'Driver' : 'Passenger'
    bevel(g, paint, s * 0.902, 0.544, 0.921, 0.131, 0.569, 0.609, 0.061)
    bevel(g, paint, s * 0.885, 0.767, -0.052, 0.122, 0.083, 1.506, 0.032)
  }
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? 1 : -1,
      z = (i < 2 ? -1 : 1) * c.axle
    const hub = group(g, s * (c.track + 0.031), c.radius, z),
      tire = group(hub)
    hub.name = 'Wheel' + i
    wheels.push(hub)
    const r = c.radius
    shape(tire, new T.TorusGeometry(0.864 * r, 0.137 * r, 8, 40), 0x19191e, s * 0.124).rotation.y =
      1.571
    for (const x of [-0.078, 0, 0.078])
      shape(tire, new T.TorusGeometry(r - 0.002, 0.006, 4, 36), 0x101116, x).rotation.y = 1.571
    for (const [rad, depth, col] of [
      [r, 0.31, 0x14141a],
      [r * 0.732, 0.322, chrome],
      [r * 0.666, 0.331, dark],
    ] as const)
      shape(tire, new T.CylinderGeometry(rad, rad, depth, 32), col).rotation.z = Math.PI / 2
    for (let j = 0; j < 9; j++) {
      const bar = group(tire, s * 0.172)
      bar.rotation.x = (j * Math.PI * 2) / 9
      box(bar, rim, 0, r * 0.32, 0, 0.038, r * 0.632, 0.031)
    }
    cyl(tire, chrome, s * 0.184, 0, 0, 0.113, 0.044).rotation.z = Math.PI / 2
    shape(hub, new T.TorusGeometry(0.531 * r, 0.064 * r, 6, 32), 0x48484c, s * 0.165).rotation.y =
      1.571
    box(hub, 0xbf3b16, s * 0.169, 0.014, 0.174, 0.02, 0.157, 0.056)
    shape(
      g,
      new T.TorusGeometry(r + 0.027, 0.024, 6, 26, Math.PI),
      paint,
      s * 0.984,
      r,
      z,
    ).rotation.y = (s * Math.PI) / 2
  }
  if (kind === 'suv') {
    for (const s of [-1, 1]) {
      bevel(g, paint, s * 0.902, 0.94, 0.244, 0.122, 0.39, 3.54, 0.053)
      bevel(g, paint, 0, 0.945, 0.25 + s * 1.66, 1.811, 0.37, 0.197, 0.039)
    }
    box(g, cabin, 0, 1.42, 0.32, 1.798, 0.673, 3.325)
    bevel(g, paint, 0, 1.786, 0.32, 1.876, 0.127, 3.47, 0.058)
    bevel(g, carbon, 0, 1.721, 2.024, 1.81, 0.053, 0.237, 0.022)
    bevel(g, tail, 0, 1.702, 2.123, 0.614, 0.037, 0.048, 0.013)
    bevel(g, carbon, 0, 1.13, 2.012, 1.559, 0.049, 0.058, 0.02)
    bevel(g, carbon, 0, 1.18, 2.022, 0.796, 0.022, 0.032, 0.009).rotation.z = 0.037
    bevel(g, chrome, 0, 0.956, 2.022, 1.575, 0.018, 0.043, 0.009)
    for (let k = 0; k < 8; k++) box(g, 0x26282c, 0, 1.23 + k * 0.059, 1.982, 1.63, 0.006, 0.009)
    for (const s of [-1, 1]) {
      bevel(g, paint, s * 0.848, 1.404, 1.984, 0.157, 0.677, 0.135, 0.058)
      bevel(g, carbon, s * 0.862, 1.437, 1.26, 0.105, 0.583, 0.119, 0.021)
      bevel(g, carbon, s * 0.899, 1.435, 0.243, 0.048, 0.599, 0.161, 0.019)
      bevel(g, chrome, s * 0.906, 1.153, 0.222, 0.027, 0.024, 3.217, 0.011)
      bevel(g, carbon, s * 0.998, 0.272, 0, 0.189, 0.098, 1.949, 0.038)
    }
    for (const s of [-1, 1]) {
      box(g, chrome, s * 0.726, 1.89, 0.32, 0.09, 0.092, 3.19)
      for (const z of [-1.33, 0.22, 1.93]) box(g, paint, s * 0.88, 1.454, z, 0.08, 0.63, 0.118)
      box(g, tail, s * 0.821, 1.04, 2.06, 0.151, 0.49, 0.11)
    }
  } else if (kind === 'supercar') {
    g.scale.x = 1.065
    g.scale.y = 0.902
    for (const s of [-1, 1]) {
      box(g, dark, s * 0.958, 0.59, 0.67, 0.14, 0.34, 0.52).rotation.y = s * 0.13
      box(g, dark, s * 0.5, 0.968, 1.69, 0.37, 0.04, 0.46)
      box(g, dark, s * 0.88, 0.316, -2.08, 0.42, 0.05, 0.32)
    }
  } else if (kind === 'bike') {
    g.clear()
    wheels.length = 0
    doors.length = 0
    for (const s of [-1, 1]) {
      const pivot = group(g, 0, c.radius, s * c.axle),
        t = group(pivot)
      wheels.push(pivot)
      shape(t, new T.TorusGeometry(0.237, 0.069, 10, 28), dark).rotation.y = Math.PI / 2
      cyl(t, chrome, 0, 0, 0, 0.249, 0.152).rotation.z = Math.PI / 2
      for (let i = 0; i < 8; i++) {
        const b = group(t)
        b.rotation.x = (i * Math.PI) / 4
        box(b, dark, 0, 0.134, 0, 0.035, 0.23, 0.033)
      }
      for (const f of [-1, 1])
        link(
          g,
          chrome,
          at(0.081 * f, s * c.axle, c.radius),
          at(0.081 * f, s < 0 ? -0.46 : 0.018, s < 0 ? 1.06 : 0.41),
          0.049,
        )
    }
    link(g, dark, at(0.115, 0, 0.38), at(0.115, 0.74, 0.31), 0.036)
    oval(g, paint, 0, 0.849, -0.21, 0.48, 0.38, 0.692)
    oval(g, dark, 0, 0.79, 0.304, 0.44, 0.127, 0.7)
    oval(g, paint, 0, 0.736, 0.582, 0.302, 0.177, 0.47)
    box(g, dark, 0, 0.509, 0, 0.394, 0.38, 0.54)
    for (let i = 0; i < 5; i++) box(g, chrome, 0, 0.388 + i * 0.056, -0.065, 0.418, 0.021, 0.32)
    link(g, dark, at(-0.425, -0.46, 1.06), at(0.425, -0.46, 1.06), 0.041)
    oval(g, lamp, 0, 0.903, -0.625, 0.25, 0.221, 0.154)
    box(g, tail, 0, 0.796, 0.761, 0.191, 0.052, 0.072)
  }
  const controls = kind === 'bike' ? undefined : interior(g, doors, kind)
  for (const wheel of wheels) bake(wheel.children[0] as T.Group)
  for (const door of doors) bake(door)
  const seats = g.children.filter((o) => o.name === 'Driver' || o.name === 'Passenger')
  bake(g, [...doors, ...wheels, ...seats, ...(controls ? [controls.mounted] : [])])
  const shadow = shade(g, 0, 0.023, 0, kind === 'bike' ? 1.57 : 3.2, kind === 'bike' ? 3.03 : 6.72)
  const scuff = box(
    g,
    0x654f48,
    kind === 'bike' ? 0.12 : 0.865,
    kind === 'bike' ? 0.73 : 0.428,
    kind === 'bike' ? 0.72 : 2.17,
    0.17,
    0.022,
    0.05,
  )
  scuff.rotation.z = 0.15
  scuff.visible = false
  return { root, paint, tail, lamp, scuff, rim, shadow, wheels, doors, controls, body: g, cabin }
}
export function syncCar(c: Car, model: ReturnType<typeof automobile>, alpha: number) {
  model.root.position.lerpVectors(c.prev, c.pos, alpha)
  model.root.quaternion.slerpQuaternions(c.oldRot, c.rot, alpha)
  model.wheels.forEach((o, i) => {
    o.position.y =
      (c.cfg.height +
        c.wheels[i].y -
        (c.controller?.wheelSuspensionLength(i) ?? c.probes[i] ?? 0.22)) /
      o.parent!.scale.y
    o.rotation.y = i < (c.kind === 'bike' ? 1 : 2) ? c.steer : 0
    o.children[0].rotation.x = c.roll
  })
  model.doors.forEach(
    (d, i) => (d.rotation.y = (i ? Math.max(c.door, 0) : Math.min(c.door, 0)) * 1.18),
  )
  if (c.kind === 'bike') model.root.rotateZ(c.lean)
  model.tail.emissiveIntensity = c.braking ? 1.65 : 0.24
}
