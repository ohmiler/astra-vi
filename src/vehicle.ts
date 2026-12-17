import R from '@dimforge/rapier3d-compat'
import { at, dt, Y, V, Q, spin, facing, heading, down, clamp, offset, ease } from './math'
import { Physics } from './physics'
import coupe from './tuning/coupe'
import suv from './tuning/suv'
import supercar from './tuning/super'
import bike from './tuning/bike'
export const specs = { coupe, bike, suv, supercar }
export type Kind = keyof typeof specs
export class Car {
  body: R.RigidBody
  controller?: R.DynamicRayCastVehicleController
  probes = [0.22, 0.22]
  lean = 0
  pos = new V()
  prev = new V()
  rot = new Q()
  oldRot = new Q()
  safe = new V()
  safeYaw = 0
  wheels: V[] = []
  contacts = 0
  speed = 0
  steer = 0
  yaw = 0
  roll = 0
  reverseDelay = 0
  braking = false
  hits = 0
  cfg
  door = 0
  constructor(
    public phy: Physics,
    public kind: Kind,
    p: V,
    a = 0,
  ) {
    const w = phy.world,
      c = (this.cfg = specs[kind])
    this.body = w.createRigidBody(
      R.RigidBodyDesc.dynamic().setCcdEnabled(true).setAngularDamping(2.75).setLinearDamping(0.035),
    )
    if (kind === 'bike') {
      this.body.setEnabledRotations(false, true, false, true)
      w.createCollider(R.ColliderDesc.roundCuboid(0.19, 0.19, 0.849, 0.08).setMass(c.mass), this.body)
      this.wheels = [at(0, -c.axle), at(0, c.axle)]
      this.reset(p, a)
      return
    }
    w.createCollider(
      R.ColliderDesc.roundCuboid(0.87, 0.22, 2.04, 0.07)
        .setTranslation(0, -0.04, 0)
        .setMass(c.mass)
        .setFriction(0.32),
      this.body,
    )
    w.createCollider(
      R.ColliderDesc.cuboid(0.72, 0.26, 1.03)
        .setTranslation(0, kind === 'suv' ? 0.69 : 0.45, 0.13)
        .setDensity(0.1),
      this.body,
    )
    const v = (this.controller = w.createVehicleController(this.body))
    v.indexUpAxis = 1
    v.setIndexForwardAxis = 2
    for (let i = 0; i < 4; i++) {
      const s = at((i % 2 ? 1 : -1) * c.track, (i < 2 ? -1 : 1) * c.axle, c.radius + 0.22 - c.height)
      this.wheels.push(s)
      v.addWheel(s, down, at(1), 0.29, c.radius)
      v.setWheelSuspensionStiffness(i, 35)
      v.setWheelSuspensionCompression(i, 4.7)
      v.setWheelSuspensionRelaxation(i, 5)
      v.setWheelMaxSuspensionTravel(i, 0.22)
      v.setWheelMaxSuspensionForce(i, 21000)
    }
    this.reset(p, a)
  }
  reset(p: V, a: number) {
    this.pos.copy(p)
    this.pos.y += this.cfg.height + 0.015
    this.prev.copy(this.pos)
    this.safe.copy(p)
    this.safeYaw = this.yaw = a
    this.rot.copy(spin(a))
    this.oldRot.copy(this.rot)
    this.body.setTranslation(this.pos, true)
    this.body.setRotation(this.rot, true)
    this.body.setLinvel(at(), true)
    this.body.setAngvel(at(), true)
    this.speed = this.steer = this.reverseDelay = this.lean = 0
  }
  drive(axis: number, gas: number, hand = false, wet = 0, park = false) {
    const c = this.cfg,
      s = this.speed,
      abs = Math.abs(s),
      v = this.controller
    this.steer = ease(this.steer, (axis * c.turn) / (1 + 0.007 * s * s), 9, dt)
    if (gas < 0 && s < 0.4) this.reverseDelay += dt
    else this.reverseDelay = 0
    this.braking = (gas < 0 && this.reverseDelay < 0.24) || (gas > 0 && s < -0.4) || hand || park
    const power = this.braking ? 0 : gas > 0 && s < c.max ? c.power : gas < 0 && s > -8 ? -3.7 : 0
    if (!v) {
      // Two independent spring probes. Yaw stays upright, only the rider and frame bank.
      const vel = new V().copy(this.body.linvel()),
        forward = facing(this.yaw),
        lateral = at(1).applyAxisAngle(Y, this.yaw)
      this.contacts = 0
      this.wheels.forEach((p, i) => {
        const q = p.clone().applyAxisAngle(Y, this.yaw).add(this.pos)
        const h = q.y - this.phy.ground(q, this.body, 1)
        this.probes[i] = clamp(h - c.radius, 0.105, 0.36)
        if (h < 0.69) {
          this.contacts++
          this.body.applyImpulse(
            at(0, 0, (Math.max(0, 9.81 + 145 * (c.height - h) - 15 * vel.y) * c.mass * dt) / 2),
            true,
          )
        }
      })
      if (this.contacts) {
        const drive =
          this.braking || !gas
            ? clamp(-s / dt, -(this.braking ? c.stop : 1.5), this.braking ? c.stop : 1.5)
            : gas < 0
              ? s > -1.6
                ? -2
                : 0
              : power
        this.body.applyImpulse(
          forward
            .multiplyScalar(drive)
            .addScaledVector(lateral, -vel.dot(lateral) * (hand ? 5 : 14))
            .multiplyScalar(c.mass * dt),
          true,
        )
        this.body.setAngvel(at(0, 0, this.steer * clamp(s * 0.34, -1, 3.2)), true)
      }
      this.lean = ease(this.lean, clamp(this.steer * s * 0.164, -0.58, 0.58), 8, dt)
      return
    }
    for (let i = 0; i < 4; i++) {
      const rear = i >= 2
      v.setWheelSteering(i, rear ? 0 : this.steer)
      v.setWheelEngineForce(i, (c.mass * power) / 4)
      v.setWheelBrake(
        i,
        (((hand && rear) || park
          ? 17
          : this.braking && !hand
            ? c.stop
            : gas === 0
              ? abs < 0.3
                ? 4
                : 0.85
              : 0) *
          c.mass *
          dt) /
          4,
      )
      v.setWheelFrictionSlip(i, (rear && hand ? 1.1 : 4.5) * (1 - 0.13 * wet))
      v.setWheelSideFrictionStiffness(i, rear && hand ? 0.24 : 1)
    }
    v.updateVehicle(dt, R.QueryFilterFlags.EXCLUDE_SENSORS)
  }
  read() {
    this.prev.copy(this.pos)
    this.oldRot.copy(this.rot)
    this.pos.copy(this.body.translation())
    this.rot.copy(this.body.rotation())
    const f = facing(0).applyQuaternion(this.rot),
      v = new V().copy(this.body.linvel())
    this.yaw = heading(f)
    if (Math.abs(v.dot(f) - this.speed) > 2.4) this.hits++
    this.speed = v.dot(f)
    this.roll -= (this.speed * dt) / this.cfg.radius
    if (this.controller)
      this.contacts = this.wheels.filter((_, i) => this.controller!.wheelIsInContact(i)).length
  }
  feet() {
    return this.pos.clone().sub(at(0, 0, this.cfg.height))
  }
  exit() {
    for (const [x, z] of [
      [-1.62, 0.15],
      [1.62, 0.15],
      [0, 2.85],
    ]) {
      const p = this.phy.stand(offset(this.feet(), this.yaw, x, z))
      if (p) return p
    }
  }
}
