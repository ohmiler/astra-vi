import * as T from 'three'
import { group, shape, box, cyl, oval, link, shade } from './art'
import { at, clamp, ease } from './math'
import { legPose } from './gait'
import { citizenFace, dye } from './portrait'
import { handModel } from './hands'

// All characters of a body type share the same garment geometry. Shape variation
// stays on the joint transform so that a whole crowd can be instanced.
const pieces = new Map<string, T.BufferGeometry>()
function tailoring(parent: T.Group, kind: string, color: number, rings: number[][], folds = 0) {
  if (!pieces.has(kind)) {
    const g = new T.BufferGeometry(),
      v: number[] = [],
      idx: number[] = [],
      tint: number[] = []
    const n = kind === 'polo' ? 20 : 12
    for (let j = 0; j < rings.length; j++) {
      const [y, w, d, z = 0] = rings[j]
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI
        const wrinkle = folds * (Math.sin(a * 5 + j * 0.4) + 0.6 * Math.cos(a * 7 - j))
        const glow = 0.91 + 0.058 * wrinkle + 0.06 * Math.cos(2 * a) - 0.063 * Math.sin(j * 2)
        v.push(
          Math.sin(a) * (w + 0.003 * wrinkle),
          y + 0.0018 * wrinkle,
          z - Math.cos(a) * (d + 0.004 * wrinkle),
        )
        tint.push(glow, glow, glow)
        const b = n * j + i,
          c = n * j + ((i + 1) % n)
        if (j > 0) idx.push(b - n, b, c, b - n, c, c - n)
      }
    }
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    pieces.set(kind, g)
  }
  return shape(parent, pieces.get(kind)!, dye(color))
}
export function person(_hero = false, top = 0xf3efe4, pants = 0x25314a, tone = 0xb76d4c, id = 0) {
  const style = id % 6,
    lean = style === 1 || style === 3
  const root = new T.Group(),
    hips = group(root, 0, 0.926),
    torso = group(hips),
    head = group(torso, 0, 0.687, -0.022)
  const blink = citizenFace(head, tone, id)
  root.name = 'Pedestrian ' + id
  head.name = 'Face'
  const stature = [1, 0.949, 1.036, 0.988, 1.015, 0.971][style]
  const width = lean ? 0.89 : 0.964 + 0.026 * (id % 5)
  root.scale.set(width, stature, width)
  if (style === 4) {
    oval(head, 0x253548, 0, 92, 0, 183, 96, 221)
    oval(head, 0x293c4e, 0, 68, -104, 164, 13, 148).rotation.x = -0.06
  }
  if (id % 8 === 5) {
    for (const s of [-1, 1]) {
      oval(head, 0x16202d, s * 34, 1, -103, 56, 36, 9).rotation.y = s * 0.21
      link(head, 0x372c26, at(s * 59, -96, 4), at(s * 76, 3, 13), 5)
    }
    box(head, 0x362726, 0, 4, -108, 26, 4, 4)
  }
  tailoring(torso, 'neck', tone, [
    [0.456, 0.083, 0.075],
    [0.511, 0.074, 0.069],
    [0.566, 0.063, 0.065],
    [0.629, 0.058, 0.06],
    [0.68, 0.062, 0.067],
  ])
  tailoring(
    torso,
    'polo',
    top,
    [
      [-0.058, 0.231, 0.19],
      [-0.05, 0.232, 0.19],
      [-0.022, 0.225, 0.182],
      [0.003, 0.219, 0.169],
      [0.03, 0.202, 0.148],
      [0.055, 0.194, 0.145],
      [0.15, 0.164, 0.123],
      [0.257, 0.189, 0.134, -0.004],
      [0.347, 0.209, 0.145, -0.011],
      [0.432, 0.219, 0.124],
      [0.482, 0.207, 0.108],
      [0.522, 0.137, 0.083],
      [0.54, 0.074, 0.071],
      [0.538, 0.063, 0.066],
    ],
    1,
  )
  const piping = style === 3 ? 0xf9e2d0 : style === 2 ? 0xefe6b4 : 0x233341
  const polo = style === 0 || style === 4
  cyl(torso, polo ? top : piping, 0, 0.538, 0, 0.174, polo ? 0.047 : 0.014, 0.166)
  if (polo) {
    for (const s of [-1, 1])
      link(torso, top, at(s * 0.079, -0.05, 0.552), at(s * 0.051, -0.128, 0.439), 0.044)
    box(torso, top, 0, 0.442, -0.128, 0.035, 0.119, 0.016).rotation.x = 0.38
    for (let j = 0; j < 3; j++)
      oval(torso, 0xe4d1ac, 0, 0.483 - 0.033 * j, -0.12 - j * 0.015, 0.009, 0.01, 0.005)
  } else {
    box(torso, piping, -0.087, 0.38, -0.139, 0.068, 0.008, 0.012).rotation.y = -0.27
    box(torso, piping, -0.074, 0.366, -0.143, 0.041, 0.006, 0.011).rotation.y = -0.27
  }
  const shorts = style === 2 || style === 5
  if (style === 5 || id % 7 === 1) {
    oval(torso, 0x3b3c4a, 0, 0.265, 0.153, 0.326, 0.414, 0.19)
    oval(torso, 0x6b5041, 0, 0.218, 0.236, 0.244, 0.204, 0.07)
    for (const s of [-1, 1]) {
      link(torso, 0x383441, at(s * 0.134, 0.087, 0.476), at(s * 0.113, -0.103, 0.49), 0.042)
      link(torso, 0x383441, at(s * 0.113, -0.103, 0.49), at(s * 0.119, -0.149, 0.275), 0.038)
      link(torso, 0x383441, at(s * 0.119, -0.149, 0.275), at(s * 0.176, 0, 0.146), 0.036)
    }
  }
  oval(hips, pants, 0, -0.006, 0, 0.35, 0.233, 0.249)
  // The lower hem follows the belt even when the spine rotates independently.
  tailoring(
    hips,
    'shirttail',
    top,
    [
      [-0.068, 0.211, 0.185, -0.012],
      [-0.058, 0.215, 0.189, -0.012],
      [-0.006, 0.219, 0.186, -0.008],
      [0.03, 0.212, 0.173, -0.004],
      [0.063, 0.184, 0.134],
    ],
    0.72,
  )
  const limbs = [-1, 1].map((s) => {
    const arm = group(torso, 0.208 * s, 0.449, 0),
      elbow = group(arm, 0, -0.301)
    const hand = group(elbow, 0, -0.257)
    const leg = group(hips, s * 0.094),
      knee = group(leg, 0, -0.433),
      foot = group(knee, 0, -0.433)
    tailoring(
      arm,
      'sleeve',
      top,
      [
        [-0.228, 0.074, 0.077],
        [-0.201, 0.076, 0.08],
        [-0.17, 0.069, 0.074],
        [-0.084, 0.077, 0.081],
        [-0.025, 0.079, 0.082],
        [0.027, 0.064, 0.069],
        [0.049, 0.036, 0.034],
        [0.052, 0.002, 0.002],
      ],
      1,
    )
    cyl(arm, polo ? top : piping, 0, -0.222, 0, 0.161, 0.019, 0.168)
    tailoring(arm, 'bicep', tone, [
      [-0.337, 0.032, 0.029],
      [-0.303, 0.048, 0.047],
      [-0.252, 0.056, 0.059],
      [-0.182, 0.058, 0.057],
    ])
    tailoring(elbow, 'forearm', tone, [
      [-0.268, 0.028, 0.029],
      [-0.229, 0.032, 0.033],
      [-0.147, 0.039, 0.041],
      [-0.062, 0.052, 0.054],
      [-0.017, 0.049, 0.051],
      [0.032, 0.043, 0.044],
    ])
    if (s === -1 && id % 2 === 0) cyl(elbow, 0x302e33, 0, -0.205, 0, 0.076, 0.022)
    oval(elbow, tone, 0, 0, 0, 0.101, 0.102, 0.111)
    const curl = handModel(hand, s, false, tone)
    tailoring(
      leg,
      'trouser',
      pants,
      [
        [-0.472, 0.052, 0.052],
        [-0.422, 0.067, 0.067],
        [-0.36, 0.075, 0.076],
        [-0.298, 0.076, 0.087],
        [-0.221, 0.081, 0.09],
        [-0.146, 0.089, 0.096],
        [-0.068, 0.084, 0.094],
        [0.022, 0.068, 0.078],
        [0.055, 0.047, 0.043],
      ],
      0.68,
    )
    tailoring(
      knee,
      'calf',
      shorts ? tone : pants,
      [
        [-0.393, 0.052, 0.05],
        [-0.361, 0.057, 0.067],
        [-0.323, 0.055, 0.061],
        [-0.289, 0.052, 0.062],
        [-0.215, 0.055, 0.066, 0.006],
        [-0.127, 0.067, 0.074, 0.01],
        [-0.068, 0.061, 0.066, 0.006],
        [0, 0.065, 0.068],
        [0.035, 0.051, 0.056],
      ],
      shorts ? 0 : 0.55,
    )
    if (shorts) {
      cyl(knee, 0xf1eee5, 0, -0.334, 0, 0.132, 0.148, 0.151)
      cyl(knee, piping, 0, -0.272, 0, 0.133, 0.009, 0.153)
      cyl(leg, pants, 0, -0.419, 0, 0.157, 0.061, 0.177)
    }
    oval(knee, shorts ? tone : pants, 0, 0, 0, 0.134, 0.136, 0.143)
    tailoring(foot, 'trainer', 0xf1ead8, [
      [-0.082, 0.059, 0.126, -0.041],
      [-0.064, 0.061, 0.136, -0.044],
      [-0.038, 0.063, 0.133, -0.044],
      [-0.014, 0.061, 0.097, -0.02],
      [0.041, 0.055, 0.068],
      [0.062, 0.048, 0.051],
    ])
    box(foot, piping, 0, -0.03, 0.065, 0.078, 0.027, 0.009)
    return { arm, elbow, hand, curl, leg, knee, foot, ankle: foot, s }
  })
  const belt = group(torso)
  const trace = [
    at(0.22, 0.14, 0.593),
    at(0.147, -0.094, 0.505),
    at(0.084, -0.173, 0.373),
    at(-0.093, -0.158, 0.15),
    at(-0.203, -0.119, 0.054),
  ]
  if (id === 6)
    for (let j = 0; j < trace.length - 1; j++) {
      const a = trace[j],
        b = trace[j + 1],
        dir = b.clone().sub(a)
      const m = box(belt, 0x292932, 0, 0, 0, 0.052, dir.length() + 0.011, 0.008)
      m.position.copy(a).lerp(b, 0.5)
      m.quaternion.setFromUnitVectors(at(0, 0, -1), dir.normalize())
    }
  const shadow = shade(root, 0, 0.023, 0, 0.78, 0.49, 0.47)
  let blend = 0,
    gesture = 0
  function animate(
    t: number,
    stride: number,
    pace: number,
    air = false,
    ride = false,
    watch = 0,
    chat = false,
    passenger = false,
  ) {
    belt.visible = passenger
    belt.children.forEach((o) => (o.visible = passenger))
    shadow.visible = !passenger && !ride
    blink(t)
    const sway = Math.sin(t * 1.5 + id),
      run = clamp((pace - 1.85) / 1.1, 0, 1)
    const speech = chat && Math.sin(0.97 * t + id) > -0.16
    blend = ease(blend, clamp(pace / 0.94, 0, 1), 12, 0.0167)
    gesture = ease(gesture, speech ? 1 : 0, 6, 0.0167)
    hips.position.y = passenger
      ? 0.41
      : ride
        ? 0.85
        : 0.929 + 0.004 * sway - 0.022 * Math.cos(2 * stride) * blend
    hips.position.x = passenger ? 0 : 0.018 * Math.sin(stride) * blend + 0.009 * sway * (1 - blend)
    hips.rotation.y = -0.08 * Math.sin(stride) * blend
    head.rotation.y = ease(head.rotation.y, watch + 0.121 * Math.sin(t * 1.49 + id), 7, 0.0167)
    head.rotation.x = 0.024 * sway + 0.081 * gesture * Math.sin(t * 5 + id) + 0.08 * run
    head.rotation.z = 0.028 * Math.sin(0.7 * t + id)
    torso.rotation.x = passenger
      ? 0.107
      : ride
        ? -0.43
        : -(0.048 + 0.151 * run) * blend + 0.012 * sway
    torso.rotation.y = 0.171 * Math.sin(stride) * blend + 0.045 * sway * (1 - blend)
    torso.rotation.z = passenger ? 0.026 * sway : -0.041 * Math.sin(stride) * blend
    for (const { s, leg, knee, foot, arm, elbow, hand, curl } of limbs) {
      const phase = stride + (s > 0 ? Math.PI : 0),
        k = Math.cos(phase) * blend
      const pose = legPose(phase / (2 * Math.PI), run, hips.position.y, blend)
      leg.rotation.x = passenger ? 1.32 : ride ? 1.2 + 0.46 * k : air ? 0.57 : pose.hip
      knee.rotation.x = passenger
        ? -1.21
        : ride
          ? -1.38 + 0.53 * Math.sin(phase)
          : air
            ? -0.72
            : pose.knee
      leg.rotation.z = s * (ride ? 0.38 : 0.055)
      foot.rotation.x = ride || passenger ? -0.2 : pose.foot
      const lift = gesture * (s === 1 ? 1 : 0.27)
      arm.rotation.set(
        passenger ? 0.29 : ride ? 0.73 : -0.13 - (0.4 + 0.31 * run) * k - 0.24 * run + 0.31 * lift,
        -s * 0.34 * lift,
        s * (0.105 + 0.058 * blend + 0.124 * lift + 0.022 * sway),
      )
      elbow.rotation.set(
        passenger
          ? 0.89
          : ride
            ? 0.53
            : 0.22 + (0.18 + 0.63 * run) * blend + lift * (0.93 + 0.29 * Math.sin(3.73 * t)),
        0,
        -s * (0.23 * lift + (passenger ? 0.27 : 0)),
      )
      hand.rotation.set(
        0.04 + 0.15 * lift * Math.cos(t * 4),
        s * (0.08 + 0.55 * lift),
        -0.1 * s * lift,
      )
      curl(0.16 + 0.24 * run + 0.06 * sway + 0.2 * lift)
    }
  }
  return { root, animate, limbs, hips, head, chest: torso }
}
