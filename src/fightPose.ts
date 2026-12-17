import * as T from 'three'
import { at, clamp, down, heading, V } from './math'
import { mix, smooth } from './gait'
import type { person } from './citizens'
import type { createRae } from './character'
import type { Boxer } from './boxing'
type Model = ReturnType<typeof createRae> | ReturnType<typeof person>

export function resetStance(model: Model) {
  model.hips.rotation.set(0, 0, 0)
  model.chest.position.set(0, 0, 0)
  model.hips.position.z = 0
  for (const { leg, knee, ankle } of model.limbs) {
    leg.rotation.set(0, 0, 0, 'XYZ')
    knee.rotation.set(0, 0, 0)
    ankle.rotation.set(0, 0, 0)
  }
}

// Start and finish in the underlying walk/idle pose. Blend joint rotations, never vertices.
export function streetPose(
  model: Model,
  p: Boxer,
  other: Boxer,
  t: number,
  stance: number,
  kneel: number,
) {
  const blend = smooth(stance)
  const joints =
    blend < 1
      ? [
          model.hips,
          model.chest,
          model.head,
          ...model.limbs.flatMap((l) => [l.leg, l.knee, l.ankle, l.arm, l.elbow, l.hand]),
        ]
      : []
  const base = joints.map((j) => j.quaternion.clone())
  const hip = model.hips.position.clone()
  pose(model, p, other, t, kneel, true)
  model.hips.position.lerp(hip, 1 - blend)
  joints.forEach((j, i) => j.quaternion.slerp(base[i], 1 - blend))
  for (const limb of model.limbs)
    limb.curl(mix(0.22, 0.92 - 0.69 * kneel, blend), blend * (1 - kneel))
}

// Reach to wrist targets in torso space, independent of the two rigs' arm lengths.
export function pose(
  model: Model,
  p: Boxer,
  other: Boxer,
  t: number,
  finish: number,
  street = false,
) {
  const { root, hips, chest, head, limbs } = model
  if (!street) {
    root.position.set(p.x, 0, p.z)
    root.rotation.set(0, heading(at(other.x - p.x, other.z - p.z)), 0, 'YXZ')
  }
  const a = p.age,
    punch = p.attacking
  const fade = 1 - finish
  const victor = street ? 0 : finish * Number(p.health > other.health),
    loss = street ? finish : finish * Number(p.health < other.health)
  const charge = punch
    ? smooth(a / (p.contact * 0.57)) * (1 - smooth((a / p.contact - 0.56) / 0.44)) * fade
    : 0
  const extension = punch
    ? smooth((a / p.contact - 0.53) / 0.47) *
      (1 - smooth((a - p.contact - 2) / (p.duration - p.contact - 4))) *
      fade
    : 0
  const hard = p.state === 'power'
  const collapse = street ? finish : 0
  const arc = hard ? Math.sin(extension * Math.PI) : 0
  const strain = 1 - clamp(p.stamina / 60, 0, 1)
  const recoil = p.impactHeavy ? 1 : 0.67
  const lean = charge * (hard ? 0.92 : 0.38)
  const hurt =
    p.state === 'hurt' || p.state === 'broken'
      ? smooth((a + 1) / 4) * (1 - smooth((a - 4) / (p.duration - 4))) * fade * recoil
      : 0
  const duck = p.state === 'dodge' ? Math.sin((Math.PI * a) / p.duration) * fade : 0
  const block = p.guard * fade
  const breath = Math.sin(t * (3.8 + 0.14 * p.level) + (p.level + 1) * 2.5)
  const slip = duck * (p.slipX * Math.cos(root.rotation.y) - p.slipZ * Math.sin(root.rotation.y))
  const flinch = hurt * p.impactSide
  const pitch = p.state === 'broken' ? -0.36 : 0.23
  const snap = hurt * (1 - smooth(a / 12))
  const pivot = p.hand * (extension * 0.175 - lean * 0.116)
  const turn = mix(-0.28, 0.52 * p.hand, extension) - p.hand * 0.41 * lean
  const sway =
    0.017 * breath +
    0.032 * p.travel * Math.sin(p.stride) +
    0.046 * slip +
    0.033 * flinch +
    0.046 * collapse
  const bend =
    (0.01 + 0.005 * strain) * breath +
    0.157 * duck +
    0.042 * lean +
    0.024 * block +
    0.15 * loss +
    0.273 * collapse +
    0.018 * strain +
    0.017 * p.travel * Math.cos(2 * p.stride) +
    0.02 * p.brace
  hips.position.set(
    sway,
    0.886 - bend + 0.035 * victor,
    0.048 * lean -
      (hard ? 0.073 : 0.046) * extension +
      0.052 * hurt +
      0.025 * p.brace +
      0.074 * collapse,
  )
  hips.rotation.set(0, pivot, 0)
  chest.position.set(0, 0, 0)
  chest.rotation.set(
    -0.134 -
      0.21 * duck +
      pitch * hurt -
      0.47 * loss +
      0.15 * victor -
      0.08 * extension +
      0.087 * p.brace -
      0.046 * strain,
    turn * fade + 0.246 * flinch - pivot + 0.068 * p.brace * p.impactSide,
    -0.085 * p.hand * lean + 0.112 * flinch - 0.237 * slip + 0.078 * duck - 0.115 * collapse,
  )
  head.rotation.set(
    -0.021 + 0.17 * snap - 0.18 * loss + 0.12 * victor - 0.103 * block - 0.071 * strain,
    -(chest.rotation.y + pivot) * 0.91 + 0.37 * snap * p.impactSide,
    -chest.rotation.z * 0.52 + 0.163 * snap * p.impactSide,
  )
  const inverse = hips.quaternion.clone().multiply(chest.quaternion).invert()
  for (const [i, limb] of limbs.entries()) {
    const s = i ? 1 : -1
    const { leg, knee, ankle, arm, elbow, hand } = limb
    const phase = (p.stride + Math.PI * i) % (Math.PI * 2)
    const step = p.travel * fade
    const plant = phase >= Math.PI ? phase / Math.PI - 1.5 : 0.5 - smooth(phase / Math.PI)
    const lift = Math.max(0, Math.sin(phase)) * 0.072 * step
    const height = hips.position.y - 0.084 - lift
    const sideways = s * 0.113 - sway - 0.232 * step * plant * p.slide + 0.042 * pivot
    const depth =
      s * (0.171 - 0.053 * finish) -
      hips.position.z +
      0.392 * step * plant * p.forward +
      (i ? 0.431 : -0.175) * collapse +
      (i ? 0.023 : -0.047) * extension -
      s * 0.089 * pivot
    const flex = Math.acos(clamp(Math.hypot(height, depth, sideways) / 0.866, 0, 1))
    leg.rotation.set(
      flex - Math.atan2(depth, Math.hypot(height, sideways)),
      0,
      Math.atan2(sideways, height),
      'ZXY',
    )
    knee.rotation.set(-2 * flex, 0, 0)
    ankle.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
    ankle.rotateY((i ? -0.46 : 0.073) - pivot * 0.72)
    if (i) ankle.rotateX(-0.89 * collapse)
    if (!i) ankle.rotateX((-0.17 * lift) / 0.072)
    const strike = p.hand === s ? extension : 0
    const wind = p.hand === s ? lean : 0
    const glove = new V(
      s * (0.164 - 0.056 * block + 0.141 * wind + 0.096 * hurt),
      0.423 + 0.162 * block + 0.024 * breath - 0.149 * wind - 0.149 * hurt,
      (i ? -0.235 : -0.318) + 0.044 * block + 0.191 * wind + 0.043 * hurt,
    )
    const reach = clamp(
      Math.hypot(p.x - other.x, p.z - other.z) - (street ? 0.293 : 0.385),
      0.48,
      0.742,
    )
    glove.y -= 0.056 * strain * (1 - block)
    glove.x += s * 0.027 * p.brace
    glove.z += p.brace * 0.062
    if (strike > 0) {
      glove.lerp(new V(s * 0.059, (hard ? 0.546 : 0.499) - 0.056 * other.guard, -reach), strike)
      glove.x += arc * 0.165 * s
      glove.y -= arc * 0.072
    }
    glove.lerp(new V(s * 0.34, 0.94, -0.108), victor)
    glove.lerp(new V(s * 0.274, -0.058, -0.198), finish - victor)
    if (collapse)
      glove.lerp(i ? new V(0.25, -0.343, -0.495) : new V(-0.149, 0.073, -0.316), collapse)
    glove.applyQuaternion(inverse)
    const dir = glove.sub(arm.position)
    const upper = -elbow.position.y,
      lower = -hand.position.y
    const length = clamp(dir.length(), 0.059, upper + lower - 0.001)
    dir.normalize()
    const along = (length * length + upper * upper - lower * lower) / (2 * length)
    const elbowOut = new V(s * (0.3 + 0.54 * wind), -1, 0.12)
    elbowOut.addScaledVector(dir, -elbowOut.dot(dir)).normalize()
    const joint = dir
      .clone()
      .multiplyScalar(along)
      .addScaledVector(elbowOut, Math.sqrt(Math.max(0, upper * upper - along * along)))
    const fore = dir.multiplyScalar(length).sub(joint).normalize()
    arm.quaternion.setFromUnitVectors(down, joint.normalize())
    elbow.quaternion
      .copy(arm.quaternion)
      .invert()
      .multiply(new T.Quaternion().setFromUnitVectors(down, fore))
    hand.rotation.set(
      0.055 - 0.109 * strike,
      s * (0.37 - (street ? 1.24 : 0.46) * strike),
      -0.077 * s * wind,
    )
  }
}
