import { Gait, smooth } from './gait'
import R from '@dimforge/rapier3d-compat'
import { at, dt, V, offset, angle, heading, spin, clamp } from './math'
import { Car } from './vehicle'
import { Physics } from './physics'
export const home = at(-10.9, 0, 0.05)
export class Player {
  body: R.RigidBody
  shape: R.Collider
  ctrl: R.KinematicCharacterController
  pos = home.clone()
  prev = home.clone()
  yaw = 0
  vy = 0
  ground = false
  pace = 0
  velocity = new V()
  gait = new Gait()
  seatBlend = 0
  exiting?: { car: Car; side: number; t: number }
  car?: Car
  boarding?: { car: Car; start: V; side: number; t: number; door: V }
  constructor(public phy: Physics) {
    const w = phy.world
    this.body = w.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(home.x, home.y, home.z),
    )
    this.shape = w.createCollider(
      R.ColliderDesc.capsule(0.54, 0.31).setTranslation(0, 0.855, 0),
      this.body,
    )
    this.ctrl = w.createCharacterController(0.014)
    this.ctrl.enableAutostep(0.25, 0.22, false)
    this.ctrl.enableSnapToGround(0.28)
    this.ctrl.setMaxSlopeClimbAngle(0.78)
  }
  place(p: V) {
    if (this.exiting) {
      this.exiting.car.door = 0
      this.exiting = undefined
      this.seatBlend = 0
    }
    this.velocity.set(0, 0, 0)
    this.pos.copy(p)
    this.prev.copy(p)
    this.body.setTranslation(p, true)
    this.body.setNextKinematicTranslation(p)
    this.vy = 0
  }
  mount(c: Car) {
    if (this.boarding || this.exiting || Math.abs(c.speed) > 0.85) return false
    const sides = [-1, 1]
      .map((side) => ({
        side,
        door: this.phy.stand(
          offset(c.feet(), c.yaw, side * (c.kind === 'bike' ? 0.89 : 1.53), 0.12),
          this.body,
        ),
      }))
      .filter((s) => s.door)
      .sort((a, b) => this.pos.distanceTo(a.door!) - this.pos.distanceTo(b.door!))
    for (const { side, door } of sides) {
      const u = at(0, 0, 0.9),
        start = this.pos.clone().add(u),
        end = door!.clone().add(u)
      if (this.phy.sight(start, end, this.body, 0.22) < start.distanceTo(end) - 0.05) continue
      this.velocity.set(0, 0, 0)
      this.boarding = { car: c, start: this.pos.clone(), door: door!, t: 0, side }
      return true
    }
    return false
  }
  leave() {
    const p = this.car?.exit()
    if (!p || !this.car || Math.abs(this.car.speed) > 1) return false
    const local = p.clone().sub(this.car.pos).applyQuaternion(spin(-this.car.yaw))
    const car = this.car
    this.yaw = this.car.yaw
    this.car = undefined
    this.shape.setEnabled(true)
    this.place(p)
    this.exiting = { car, t: 0, side: local.x > 0 ? 1 : -1 }
    this.seatBlend = 1
    return true
  }
  walk(x: number, z: number, look: number, fast: boolean, jump: boolean) {
    if (this.car) return
    const oldYaw = this.yaw
    if (this.exiting) {
      const event = this.exiting
      event.t += dt
      this.seatBlend = 1 - smooth((event.t - 0.083) / 0.505)
      event.car.door = event.side * smooth(event.t / 0.16) * (1 - smooth((event.t - 0.46) / 0.21))
      if (event.t >= 0.67) {
        this.exiting = undefined
        event.car.door = 0
      } else {
        this.prev.copy(this.pos)
        this.gait.tick(0, true, 0)
        return
      }
    }
    this.prev.copy(this.pos)
    const b = this.boarding
    if (b) {
      b.t += dt
      const c = b.car,
        duration = b.start.distanceTo(b.door) / 4.18,
        s = clamp((b.t - duration) / 0.858, 0, 1)
      this.pos.lerpVectors(b.start, b.door, Math.min(1, b.t / Math.max(0.01, duration)))
      const direction = heading(b.door.clone().sub(b.start))
      this.yaw =
        direction + angle(c.yaw - direction) * smooth(s * 2) + b.side * Math.sin(Math.PI * s) * 0.76
      c.door = smooth((s - 0.025) / 0.233) * (1 - smooth((s - 0.74) / 0.26)) * b.side
      this.seatBlend = smooth((s - 0.19) / 0.69)
      if (s > 0) {
        this.shape.setEnabled(false)
        this.pos.lerp(
          offset(c.feet(), c.yaw, c.kind === 'bike' ? 0 : -0.37, 0.08),
          smooth((s - 0.28) / 0.61),
        )
      }
      if (s === 1) {
        this.car = c
        this.boarding = undefined
        c.door = 0
      }
    } else {
      const intent = at(x, z)
        .normalize()
        .applyQuaternion(spin(look))
        .multiplyScalar(fast ? 5.8 : 1.9)
      const rate = this.ground ? (x || z ? 14 : 21) : 4
      this.velocity.lerp(intent, 1 - Math.exp(-rate * dt))
      if (this.velocity.lengthSq() < 0.0002) this.velocity.set(0, 0, 0)
      const d = this.velocity.clone().multiplyScalar(dt)
      if (jump && this.ground) this.vy = 4.8
      this.vy -= dt * 13
      d.y = this.vy * dt
      this.ctrl.computeColliderMovement(this.shape, d)
      this.pos.add(this.ctrl.computedMovement())
      this.ground = this.ctrl.computedGrounded()
      if (this.ground) this.vy = -0.5
      if (x || z) this.yaw += angle(heading(intent) - this.yaw) * 0.2
    }
    this.pace = Math.min(6, Math.hypot(this.pos.x - this.prev.x, this.pos.z - this.prev.z) / dt)
    this.gait.tick(
      this.pace * dt * (1 - this.seatBlend),
      !!b || this.ground,
      angle(this.yaw - oldYaw),
    )
    this.body.setNextKinematicTranslation(this.pos)
  }
}
