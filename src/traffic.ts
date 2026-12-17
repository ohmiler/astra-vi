import {
  speedStep,
  lastConflict,
  amberStop,
  blocksExit,
  crossingGap,
  canMerge,
  inner,
  outer,
  shiftLane,
  stoppingSpeed,
  type Merge,
  type Occupant,
} from './flow'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import { group, box, cyl, glass, dark, shade, label, chrome, link, oval } from './art'
import { angle, at, clamp, dt, facing, heading, offset, random, spin, V } from './math'
import { LanePath } from './lane'
import { links, roads, route, controlled, phase, signal, node } from './roads'
import { Physics } from './physics'
import { Car } from './vehicle'
import { Activities } from './jobs'
import { bake, bevel } from './coachwork'
import { person, shell } from './actors'
const rng = random(874)
function trafficModel(bus: boolean, police: boolean, profile = 0) {
  const g = new T.Group(),
    root = new T.Group()
  const c = police
    ? 0x172436
    : [0xf2bd7f, 0x88acbf, 0xf2dad5, 0x359a96, 0xb83b54, 0xbebfc7][Math.floor(rng() * 6)]
  if (bus) {
    bevel(g, 0xffebd6, 0, 1.74, 0, 2.47, 2.83, 9.32, 0.152)
    bevel(g, 0xe9ded0, 0, 3.219, -0.6, 1.93, 0.208, 5.2, 0.092)
    bevel(g, dark, 0, 0.462, 0, 2.531, 0.241, 9.48, 0.104)
    for (const s of [-1, 1]) {
      box(g, dark, 0, 0.961, s * 4.73, 0.844, 0.326, 0.035)
      for (let j = 0; j < 5; j++)
        box(g, 0x758995, 0, 0.847 + j * 0.057, s * 4.764, 0.764, 0.023, 0.016)
      box(g, chrome, s * 1.257, 1.348, 0, 0.048, 0.099, 9.296)
      box(g, dark, s * 1.256, 1.584, -3.1, 0.056, 2.241, 1.27)
      box(g, glass, s * 1.272, 1.742, -3.1, 0.039, 1.854, 1.126)
      if (s < 0) box(g, chrome, s * 1.307, 1.742, -3.1, 0.042, 1.89, 0.033)
      box(g, 0x131620, s * 1.355, 2.245, -4.173, 0.196, 0.49, 0.142)
    }
    box(g, 0x28bcb5, 0, 0.94, 0, 2.51, 0.73, 9.4)
    // Recessed entry with risers, rail and a lit sill behind the sliding panels.
    box(g, 0x141e24, 1.288, 1.585, -3.1, 0.024, 2.265, 1.223)
    for (let i = 0; i < 3; i++) {
      box(g, 0xd7a565, 1.308, 0.527 + i * 0.157, -3.1, 0.021, 0.028, 1.086 - i * 0.092)
    }
    for (const s of [-1, 1]) {
      box(g, 0xeab061, 1.31, 1.616, -3.1 + s * 0.467, 0.025, 1.629, 0.025)
      box(g, 0x567a82, 1.303, 1.839, -3.1 + s * 0.337, 0.019, 1.135, 0.163)
    }
    box(g, 0xffebb4, 1.299, 2.581, -3.1, 0.04, 0.074, 0.989)
    box(g, 0x17292e, 1.277, 1.08, 0.597, 0.047, 0.285, 2.716)
    if (typeof document !== 'undefined')
      label(g, '08   LUMA', 1.306, 1.078, 0.56, 2.286, 0.246, '#142434', '#ffca65', Math.PI / 2)
    box(g, glass, 0, 2.137, 0, 2.49, 1.302, 9.36)
    for (let i = 0; i < 7; i++) box(g, 0x192b35, 0, 2.134, -4.29 + i * 1.44, 2.54, 1.34, 0.091)
    if (typeof document !== 'undefined')
      label(g, '08   LUMA', 0, 2.807, 4.711, 1.92, 0.35, '#142434', '#ffca65')
  } else {
    const paint = new T.MeshStandardMaterial({
      color: c,
      metalness: 0.3,
      roughness: 0.26,
      side: T.DoubleSide,
    })
    shell(g, paint, [
      [-2.14, 0.12, 0.43, 0.61],
      [-2.058, 0.818, 0.288, 0.776],
      [-1.739, 0.944, 0.216, 0.834],
      [-0.766, 0.96, 0.238, 0.896],
      [0.705, 0.95, 0.244, 0.927],
      [1.77, 0.961, 0.241, 0.946],
      [2.079, 0.854, 0.312, 0.92],
      [2.103, 0.085, 0.455, 0.802],
    ])
    shell(g, glass, [
      [-1.24, 0.838, 0.763, 0.81],
      [-0.409, 0.727, 0.788, 1.377],
      [-0.217, 0.699, 0.804, 1.427],
      [0.736, 0.694, 0.848, 1.405],
      [1.46, 0.812, 0.812, 0.914],
    ])
    bevel(g, paint, 0, 1.404, 0.201, 1.401, 0.088, 1.123, 0.041)
    for (const s of [-1, 1]) {
      link(g, paint, at(s * 0.824, -1.164, 0.819), at(s * 0.673, -0.36, 1.4), 0.058)
      link(g, paint, at(s * 0.852, 1.462, 0.899), at(s * 0.669, 0.684, 1.409), 0.127)
      link(g, dark, at(s * 0.804, 0.193, 0.897), at(s * 0.707, 0.19, 1.42), 0.068)
      bevel(g, paint, s * 0.929, 0.987, -0.679, 0.276, 0.131, 0.165, 0.059)
      bevel(g, dark, 0, 0.389, s * 2.022, 1.68, 0.131, 0.22, 0.056)
      box(g, dark, 0, 0.685, s * 2.09, 0.81, 0.23, 0.03)
      box(g, 0xe4dcce, 0, 0.642, s * 2.11, 0.41, 0.124, 0.023)
    }
    if (!police && profile % 3 === 1) {
      // Long-roof wagon with a rear hatch, roof rails and high brake light.
      bevel(g, glass, 0, 1.144, 1.105, 1.464, 0.529, 1.184, 0.107)
      bevel(g, paint, 0, 1.397, 1.034, 1.43, 0.087, 1.253, 0.043)
      for (const s of [-1, 1]) {
        link(g, paint, at(s * 0.718, 1.61, 0.915), at(s * 0.673, 1.56, 1.398), 0.111)
        box(g, chrome, s * 0.548, 1.465, 0.597, 0.038, 0.033, 1.92)
      }
      box(g, 0xba3528, 0, 1.342, 1.702, 0.481, 0.029, 0.024)
    } else if (!police && profile % 3 === 2) {
      bevel(g, paint, 0, 0.975, 1.817, 1.693, 0.056, 0.298, 0.024)
      for (const s of [-1, 1]) box(g, dark, s * 0.533, 0.93, 1.795, 0.057, 0.107, 0.101)
    }
    for (const s of [-1, 1]) {
      box(g, chrome, s * 0.95, 0.717, 0.298, 0.019, 0.032, 0.157)
      box(g, dark, s * 0.95, 0.506, 0.369, 0.01, 0.388, 0.014)
      box(g, dark, s * 0.95, 0.492, -0.79, 0.012, 0.371, 0.012)
      for (let j = 0; j < 4; j++)
        box(g, 0x514e54, 0, 0.606 + 0.044 * j, s * 2.11, 0.661, 0.014, 0.016)
    }
    if (police) box(g, 0xeae8db, 0, 0.723, 0, 1.899, 0.452, 2.41)
  }
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      cyl(
        g,
        0x161721,
        s * (bus ? 1.069 : 0.825),
        0.347,
        t * (bus ? 3.1 : 1.339),
        0.699,
        0.286,
      ).rotation.z = Math.PI / 2
      cyl(
        g,
        chrome,
        s * (bus ? 1.219 : 0.976),
        0.347,
        t * (bus ? 3.1 : 1.339),
        0.36,
        0.047,
      ).rotation.z = Math.PI / 2
      box(
        g,
        t > 0 ? 0xfe4232 : 0xfff1cf,
        s * 0.65,
        0.753,
        t * (bus ? 4.71 : 2.09),
        0.46,
        0.131,
        0.062,
      )
    }
  bake(g)
  root.add(g)
  if (typeof document !== 'undefined')
    shade(root, 0, 0.024, 0, bus ? 3.77 : 2.85, bus ? 11.12 : 5.95, 0.73)
  return root
}
export class Driver {
  body: R.RigidBody
  root: T.Group
  pos = new V()
  yaw = 0
  speed = 0
  jam = 0
  lane = inner
  merge?: Merge
  announce = 0
  cooldown = 0
  stopClock = 0
  served = false
  waitingSince = Infinity
  outerRoad = false
  lastYaw = 0
  lastPos = new V()
  lastTilt = 0
  lastRoll = 0
  acceleration = 0
  hold = 0
  brakeTimer = 0
  tilt = 0
  roll = 0
  steer = 0
  busDoors: T.Group[] = []
  queueTime = 0
  path!: LanePath
  travel = 0
  private amber?: boolean
  committed = false
  tangent = new V()
  speedLimit = 9.5 + rng() * 3
  desired = 0
  checkLane = 0
  nextLook = 0
  brake = new T.MeshBasicMaterial({ color: 0xc82721, toneMapped: false })
  indicators: T.Mesh[] = []
  spinAngle = 0
  wheels: T.Group[] = []
  headlights = new T.MeshBasicMaterial({ color: 0xf3dec3, toneMapped: false })
  active = false
  a!: V
  b!: V
  next!: V
  flashes: T.Mesh[] = []
  zone?: T.Mesh
  retired = false
  constructor(
    scene: T.Scene,
    public phy: Physics,
    public bus = false,
    public patrol = false,
    profile = 0,
  ) {
    this.root = trafficModel(bus, patrol, profile)
    if (bus) {
      for (const s of [-1, 1]) {
        const door = group(this.root, 1.352, 1.651, -3.1 + s * 0.284)
        box(door, dark, 0, 0, 0, 0.054, 2.054, 0.569)
        box(door, glass, 0.023, 0.107, 0, 0.041, 1.676, 0.496)
        box(door, chrome, 0.043, 0, -s * 0.256, 0.015, 1.776, 0.028)
        box(door, 0xffb439, 0.049, -0.769, 0, 0.01, 0.036, 0.498)
        bake(door)
        this.busDoors.push(door)
      }
    }
    scene.add(this.root)
    const amber = new T.MeshBasicMaterial({ color: 0xffad1c, toneMapped: false })
    for (const s of [-1, 1]) {
      const z = bus ? 4.74 : 2.125
      box(this.root, this.brake, s * (bus ? 0.84 : 0.56), 0.786, z, bus ? 0.49 : 0.48, 0.098, 0.036)
      for (const t of [-1, 1])
        this.indicators.push(
          box(this.root, amber, s * (bus ? 1.13 : 0.836), 0.775, t * z, 0.132, 0.123, 0.044),
        )
    }
    this.body = phy.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
    phy.world.createCollider(
      R.ColliderDesc.cuboid(bus ? 1.21 : 0.884, bus ? 1.382 : 0.586, bus ? 4.6 : 2).setTranslation(
        0,
        bus ? 1.62 : 0.781,
        0,
      ),
      this.body,
    )
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        const tire = group(this.root, s * (bus ? 1.255 : 0.973), 0.352, t * (bus ? 3.1 : 1.339))
        const spokes = group(tire)
        for (let i = 0; i < 5; i++) {
          const hub = group(spokes)
          hub.rotation.x = i * Math.PI * 0.4
          box(hub, 0x454653, 0, 0.093, 0, 0.041, 0.124, 0.053)
        }
        bake(spokes)
        this.wheels.push(tire)
      }
      box(
        this.root,
        this.headlights,
        s * (bus ? 0.834 : 0.621),
        0.763,
        bus ? -4.747 : -2.117,
        0.449,
        0.086,
        0.045,
      )
    }
    if (patrol) {
      for (const s of [-1, 1])
        this.flashes.push(
          box(
            this.root,
            new T.MeshBasicMaterial({ color: s > 0 ? 0xff2551 : 0x009dff }),
            s * 0.32,
            1.545,
            0,
            0.625,
            0.15,
            0.335,
          ),
        )
      const ring = new T.Mesh(
        new T.RingGeometry(7.7, 8, 40),
        new T.MeshBasicMaterial({ color: 0xff8133, transparent: true, opacity: 0.6 }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.14
      this.root.add(ring)
      this.zone = ring
    }
    this.off()
  }
  off() {
    this.active = false
    this.body.setEnabled(false)
    this.root.visible = false
  }
  choose(target?: V) {
    const opts = links
      .get(this.b)!
      .filter((p) => p !== this.a && !roads.some((r) => r.id.startsWith('Spiral') && r.b === p))
    if (target && this.patrol && !this.retired) {
      const path = route(this.b, target)
      const q = path.find((p) => p !== this.b && opts.includes(p))
      if (q) return q
    }
    if (this.bus && this.b.x === 0 && this.b.z === -120)
      return links.get(this.b)!.find((v) => v.x === -78)!
    const straight = opts.find(
      (p) =>
        Math.abs(angle(heading(p.clone().sub(this.b)) - heading(this.b.clone().sub(this.a)))) <
        0.24,
    )
    return straight && (this.bus || rng() < 0.68)
      ? straight
      : (opts[Math.floor(rng() * opts.length)] ?? this.a)
  }
  place(a: V, b: V, t: number, target?: V) {
    this.active = true
    this.retired = false
    this.a = a
    this.b = b
    this.next = this.choose(target)
    this.yaw = heading(b.clone().sub(a))
    this.lane = this.bus ? 4.95 : inner
    this.merge = undefined
    this.checkLane = this.cooldown = this.announce = this.stopClock = 0
    this.served = false
    this.waitingSince = Infinity
    this.outerRoad = this.wide()
    this.path = new LanePath(offset(a, this.yaw, this.lane, 0), a, b, this.next, this.lane)
    this.travel = clamp(a.distanceTo(b) * t, 0, this.path.straight)
    this.amber = undefined
    this.committed = false
    this.nextLook = 0
    this.path.sample(this.travel, this.pos, this.tangent)
    this.yaw = heading(this.tangent)
    this.lastPos.copy(this.pos)
    this.lastYaw = this.yaw
    this.lastTilt =
      this.lastRoll =
      this.tilt =
      this.roll =
      this.acceleration =
      this.steer =
      this.hold =
      this.brakeTimer =
      this.queueTime =
        0
    this.speed = 3
    this.jam = 0
    this.body.setEnabled(true)
    this.body.setTranslation(this.pos, true)
    this.body.setRotation(spin(this.yaw), true)
    this.root.visible = true
    this.root.position.copy(this.pos)
    this.root.rotation.y = this.yaw
  }
  private clearedBy(other: Driver) {
    const last = lastConflict(this.path, other.path)
    return last === -Infinity || other.travel > last + (other.bus ? 5.12 : 2.56)
  }
  private wide() {
    const r = roads.find(
      (q) => (q.a === this.a && q.b === this.b) || (q.a === this.b && q.b === this.a),
    )
    return !!r && !r.raised && r.w >= 16 && r.len > 59
  }
  private considerMerge(time: number, others: Driver[], cars: Car[], player: V, people: V[]) {
    const remaining = this.path.straight - this.travel
    if (remaining < 24) this.announce = 0
    if (
      this.bus ||
      this.patrol ||
      this.merge ||
      !this.outerRoad ||
      this.cooldown > time ||
      remaining < 24 ||
      this.travel < 5
    )
      return
    const dir = this.path.line
    const candidates: Occupant[] = []
    let blocked = false
    const check = (pos: V, speed: number, length: number, radius: number, vehicle = true) => {
      const x = pos.x - this.pos.x,
        z = pos.z - this.pos.z
      if (Math.abs(pos.y - this.pos.y) > 2.25 || x * x + z * z > 2100) return
      const along = x * dir.x + z * dir.z,
        lateral = -x * dir.z + z * dir.x
      if (
        vehicle &&
        Math.abs(lateral) < radius + 1.1 &&
        along > 13 &&
        along < Math.min(32, remaining - 2) &&
        speed < 1.2
      )
        blocked = true
      candidates.push({ pos, speed, length, radius })
    }
    for (const c of cars) check(c.pos, Math.abs(c.speed), 2.35, 1.08)
    for (const d of others)
      if (d !== this && d.active) {
        check(d.pos, d.speed, d.bus ? 4.8 : 2.18, d.bus ? 1.28 : 1)
        if (d.merge) {
          const destination = offset(d.pos, heading(dir), d.merge.to - d.merge.from, 0)
          check(destination, d.speed, 2.2, 1, false)
        }
      }
    check(player, 0, 0.47, 0.48, false)
    for (const p of people) check(p, 0, 0.42, 0.44, false)
    const target = this.lane === inner ? outer : inner
    const changeBack = this.lane === outer && (remaining < 43 || !blocked)
    if (
      (!blocked && !changeBack) ||
      !canMerge(this.pos, dir, target - this.lane, this.speed, candidates)
    ) {
      this.announce = 0
      return
    }
    if (!this.announce) {
      this.announce = time + 0.48
      return
    }
    if (time < this.announce) return
    const gap = target - this.lane
    this.merge = {
      from: this.lane,
      to: target,
      start: this.travel,
      span: Math.max(13, Math.min(21, this.speed * 1.91)),
    }
    this.lane = target
    this.path = new LanePath(
      offset(this.path.start, heading(dir), gap, 0),
      this.a,
      this.b,
      this.next,
      this.lane,
    )
    this.cooldown = time + 4.6
    this.announce = 0
  }
  step(
    time: number,
    others: Driver[],
    cars: Car[],
    player: V,
    people: V[],
    flash: boolean,
    rain = 0,
    walking: V[] = [],
  ) {
    if (!this.active) return
    this.lastPos.copy(this.pos)
    this.lastTilt = this.tilt
    this.lastRoll = this.roll
    const chase = this.patrol && !this.retired
    if (time >= this.checkLane || this.announce) {
      this.considerMerge(time, others, cars, player, people)
      this.checkLane = time + 0.17
    }
    const path = this.path
    const remaining = path.straight - this.travel
    const turning = Math.abs(path.turn) > 0.44
    const near = player.distanceToSquared(this.pos) < 95 * 95
    const atBusStop =
      this.bus && !this.served && this.a.x === 0 && this.a.z === -48 && this.b.z === -120
    if (near || time >= this.nextLook || remaining < 16 || atBusStop) {
      this.nextLook = time + 0.152
      const front = facing(this.yaw),
        half = this.bus ? 4.72 : 2.12
      let goal = (chase ? 17 : this.bus ? 8.4 : this.speedLimit) * (1 - rain * 0.17)
      if (this.merge || this.announce) goal = Math.min(goal, 8.6)
      // Solve v² = vLead² + 2 a (gap - headway) for the maximum safe approach speed.
      const limit = (gap: number, lead = 0, braking = 3.55) => {
        goal = Math.min(goal, Math.sqrt(Math.max(0, lead * lead + 2 * braking * gap)))
      }
      if (atBusStop) {
        const stop = this.pos.z + 80
        if (stop < 0.4 && this.speed < 0.36) this.stopClock += dt
        if (this.stopClock < 3.32) limit(stop, 0, 2.1)
        else this.served = true
      }
      if (turning)
        limit(Math.max(0, remaining), this.bus ? 3.65 : Math.sign(path.turn) > 0 ? 6.4 : 4.85)
      if (!this.committed && links.get(this.b)!.length >= 3 && remaining < 44) {
        const stop = remaining + path.trim - 11.55 - half
        const lights = controlled(this.b)
        const state = phase(time, path.ns)
        if (state === 'amber') this.amber ??= amberStop(stop, this.speed, rain)
        else this.amber = undefined
        let wait = lights && (state === 'red' || (state === 'amber' && !!this.amber))
        if (lights) {
          if (state === 'red') this.waitingSince = Infinity
          else if (stop < 12) this.waitingSince = Math.min(this.waitingSince, time)
        } else {
          limit(Math.max(0, stop), 4.8)
          if (stop < 0.4 && this.speed < 0.11) {
            this.waitingSince = Math.min(this.waitingSince, time)
            this.queueTime += dt
          }
          if (this.queueTime < 0.39) wait = true
        }
        // Check the actual exit lane, including room for the tail of a long bus.
        // Adjacent traffic on a parallel lane should not lock the entire box.
        const exit = path.end
        const out = this.next.clone().sub(this.b).normalize()
        for (const c of cars)
          if (
            Math.abs(c.speed) < 1.3 &&
            blocksExit(exit, out, c.pos, 2 * half, c.kind === 'bike' ? 1.08 : 2.31)
          )
            wait = true
        for (const p of people) if (p.distanceTo(exit) < half + 1.45) wait = true
        for (const other of others) {
          if (other === this || !other.active) continue
          if (
            other.a === this.b &&
            other.b === this.next &&
            other.speed < 1.6 &&
            blocksExit(exit, out, other.pos, half * 2, other.bus ? 4.8 : 2.21)
          )
            wait = true
          if (other.b !== this.b || other.a === this.a || this.clearedBy(other)) continue
          if (other.committed) {
            wait = true
            continue
          }
          const otherStop =
            other.path.straight - other.travel + other.path.trim - 11.55 - (other.bus ? 4.72 : 2.12)
          if (!lights) {
            // First full stop wins. Keep a stable order for simultaneous arrivals,
            // including equal-time opposing left turns and a four-car standstill.
            const rank = (d: Driver) =>
              (d.path.turn > 0.5 ? 4 : 0) +
              (d.path.ns ? 0 : 2) +
              (d.a.x + d.a.z > d.b.x + d.b.z ? 1 : 0)
            if (
              otherStop < 1 &&
              (other.waitingSince < this.waitingSince ||
                (other.waitingSince === this.waitingSince && rank(other) < rank(this)))
            )
              wait = true
          } else if (
            path.turn > 0.5 &&
            other.path.ns === path.ns &&
            other.path.turn <= 0.5 &&
            otherStop < Math.min(20, other.speed * 2.15 + 3) &&
            (other.speed > 0.7 || otherStop < 3)
          )
            wait = true
        }
        if (wait) limit(stop)
        else if (stop <= 0.6) this.committed = true
      }
      const yieldTo = (p: V, radius: number, width: number, speed = 0) => {
        if (Math.abs(p.y - this.pos.y) > 2.4) return
        const dx = p.x - this.pos.x,
          dz = p.z - this.pos.z,
          d = dx * front.x + dz * front.z
        if (d <= 0.04 || d > 47 || Math.abs(dx * front.z - dz * front.x) > width) return
        goal = Math.min(
          goal,
          stoppingSpeed(
            d - half - radius,
            Math.max(0, speed),
            this.speed,
            rain,
            (this.speedLimit - 9.5) * 0.12,
          ),
        )
      }
      // Look beyond the tangent before a turn. A person on the exit
      // crosswalk can otherwise be hidden from the longitudinal check.
      if (turning && remaining < 19) {
        const p = new V(),
          dir = new V()
        const from = Math.max(0, remaining)
        for (let i = from; i < Math.min(24, path.length - this.travel); i += 1.1) {
          path.sample(this.travel + i, p, dir)
          if (
            people.some((v) => v.distanceToSquared(p) < (this.bus ? 4 : 2.64)) ||
            player.distanceToSquared(p) < 3.2
          ) {
            limit(i - half - 0.95, 0, 3.6)
            break
          }
        }
      }
      for (const car of cars) {
        const velocity = facing(car.yaw).multiplyScalar(car.speed)
        const crossing = crossingGap(
          this.pos,
          front,
          this.speed,
          half,
          car.pos,
          velocity,
          car.kind === 'bike' ? 1 : 2.36,
        )
        if (Number.isFinite(crossing)) limit(crossing - 1.18, 0, 3.6)
        yieldTo(
          car.pos,
          car.kind === 'bike' ? 1.06 : 2.32,
          this.bus ? 2.52 : 2.12,
          car.speed * Math.cos(car.yaw - this.yaw),
        )
      }
      for (const other of others) {
        if (other === this || !other.active) continue
        const alignment = Math.cos(other.yaw - this.yaw)
        if (
          this.committed &&
          other.b === this.b &&
          !other.committed &&
          other.a !== this.a &&
          other.pos.distanceTo(this.b) > 10
        )
          continue
        yieldTo(
          other.pos,
          other.bus ? 4.8 : 2.2,
          this.bus || other.bus ? 2.51 : 2.07,
          Math.max(0, alignment) * other.speed,
        )
      }
      for (let i = 0; i < people.length; i++) {
        const p = people[i]
        yieldTo(p, 0.43, this.bus ? 1.95 : 1.56)
        if (walking[i]) {
          const gap = crossingGap(this.pos, front, this.speed, half, p, walking[i], 0.5)
          if (Number.isFinite(gap)) limit(gap - 1.6, 0, 3.45)
        }
      }
      if (!cars.some((c) => c.pos.distanceToSquared(player) < 0.7))
        yieldTo(player, chase ? 1.45 : 2.14, this.bus ? 2.48 : 2.08)
      if (chase && player.distanceTo(this.pos) < 6) goal = 0
      this.desired = goal
    }
    // A stopped driver takes a fraction of a second to pull away after a green.
    if (atBusStop && this.stopClock > 0) this.hold = 0
    else if (this.desired < 0.11 && this.speed < 0.1)
      this.hold = 0.24 + (this.speedLimit - 9.5) * 0.074
    else this.hold = Math.max(0, this.hold - dt)
    if (this.desired < this.speed - 0.12 || this.desired < 0.25 || this.hold > 0)
      this.brakeTimer = 0.19
    else this.brakeTimer = Math.max(0, this.brakeTimer - dt)
    const braking = this.brakeTimer > 0
    if (this.bus) {
      const open = this.served
        ? 0
        : clamp(Math.min(this.stopClock, 3.29 - this.stopClock) / 0.61, 0, 1)
      this.busDoors.forEach(
        (door, i) =>
          (door.position.z = -3.1 + (i ? 1 : -1) * (0.284 + 0.539 * open * open * (3 - 2 * open))),
      )
    }
    this.brake.color.set(braking ? 0xff341e : 0x99151b)
    const indicator = this.merge
      ? this.merge.to - this.merge.from
      : this.announce
        ? this.lane === inner
          ? 1
          : -1
        : this.stopClock > 0 && !this.served
          ? this.stopClock < 2.65
            ? 1
            : -1
          : turning && remaining < 28
            ? -path.turn
            : 0
    this.indicators.forEach(
      (m, i) =>
        (m.visible = !!indicator && Math.floor(time * 2.8) % 2 === 0 && i < 2 === indicator < 0),
    )
    const next = speedStep(
      this.hold > 0 ? 0 : this.desired,
      this.speed,
      this.acceleration,
      chase ? 5 : this.bus ? 1.75 : 2.85,
      dt,
    )
    this.speed = next.speed
    this.acceleration = next.accel
    this.jam = this.speed < 0.1 ? this.jam + dt : 0
    this.travel += this.speed * dt
    this.spinAngle -= (this.speed * dt) / 0.35
    if (near)
      for (const wheel of this.wheels) {
        wheel.rotation.order = 'YXZ'
        wheel.rotation.x = this.spinAngle
        if (wheel.position.z > 0) wheel.rotation.y = 0
      }
    if (this.travel >= path.length) {
      this.travel -= path.length
      this.a = this.b
      this.b = this.next
      this.next = this.choose(player)
      this.outerRoad = this.wide()
      this.waitingSince = Infinity
      this.queueTime = 0
      this.stopClock = 0
      this.served = false
      this.announce = 0
      this.merge = undefined
      if (!this.outerRoad && !this.bus) this.lane = inner
      this.path = new LanePath(path.end, this.a, this.b, this.next, this.lane)
      this.amber = undefined
      this.committed = false
      this.nextLook = 0
    }
    this.path.sample(this.travel, this.pos, this.tangent)
    if (this.merge && shiftLane(this.merge, this.travel, this.pos, this.tangent))
      this.merge = undefined
    this.lastYaw = this.yaw
    this.yaw = heading(this.tangent)
    this.root.position.copy(this.pos)
    const roll = clamp(angle(this.yaw - this.lastYaw) * this.speed * 0.22, -0.045, 0.045)
    this.tilt +=
      (Math.asin(this.tangent.y) + clamp(this.acceleration * 0.004, -0.025, 0.019) - this.tilt) *
      0.14
    this.roll += (-roll - this.roll) * 0.118
    const yawRate = angle(this.yaw - this.lastYaw) / dt
    this.steer +=
      (clamp(
        Math.atan(((this.bus ? 6.2 : 2.68) * yawRate) / Math.max(0.7, this.speed)),
        -0.56,
        0.56,
      ) -
        this.steer) *
      0.18
    for (const wheel of this.wheels) if (wheel.position.z < 0) wheel.rotation.y = this.steer
    this.root.rotation.set(this.tilt, this.yaw, this.roll, 'YXZ')
    this.body.setNextKinematicTranslation(this.pos)
    this.body.setNextKinematicRotation(spin(this.yaw))
    if (this.zone) this.zone.visible = chase
    this.flashes.forEach((l, i) => (l.visible = chase && (flash || Math.floor(time * 9) % 2 === i)))
  }
}
// Submit pedestrian parts in batches while retaining the animated joint hierarchy.
class CrowdView {
  batches = new Map<
    T.BufferGeometry,
    { mesh: T.InstancedMesh; parts: { part: T.Mesh; actor: T.Group }[] }
  >()
  constructor(scene: T.Scene, actors: T.Group[]) {
    const geo = new Map<T.BufferGeometry, { part: T.Mesh; actor: T.Group }[]>()
    for (const actor of actors) {
      actor.removeFromParent()
      actor.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        if (!geo.has(o.geometry)) geo.set(o.geometry, [])
        geo.get(o.geometry)!.push({ part: o, actor })
      })
    }
    const material = new T.MeshStandardMaterial({
      roughness: 0.79,
      vertexColors: true,
      side: T.DoubleSide,
    })
    const uniform = material.clone()
    uniform.vertexColors = false
    for (const [g, parts] of geo) {
      const mat = parts[0].part.material as T.Material
      const mesh = new T.InstancedMesh(
        g,
        mat.transparent ? mat : g.hasAttribute('color') ? material : uniform,
        parts.length,
      )
      if (g.morphAttributes.position) mesh.setMorphAt(0, parts[0].part)
      mesh.frustumCulled = false
      mesh.castShadow = mesh.receiveShadow = !mat.transparent
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      scene.add(mesh)
      this.batches.set(g, { mesh, parts })
    }
  }
  render() {
    for (const { mesh, parts } of this.batches.values()) {
      let index = 0
      for (const { part, actor } of parts)
        if (
          actor.visible &&
          part.visible &&
          (!part.userData.range || part.userData.range === actor.userData.range)
        ) {
          mesh.setMatrixAt(index, part.matrixWorld)
          if (mesh.morphTexture) mesh.setMorphAt(index, part)
          mesh.setColorAt(index++, (part.material as T.MeshStandardMaterial).color)
        }
      mesh.visible = index > 0
      mesh.count = index
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      if (mesh.morphTexture) mesh.morphTexture.needsUpdate = true
    }
  }
}
export class Traffic {
  // Live positions and velocities supplied by the street encounter while an NPC reacts.
  responding = new Map<ReturnType<typeof person>, V>()
  crowd: CrowdView
  render(alpha = 1) {
    for (const d of this.drivers)
      if (d.active) {
        d.root.position.lerpVectors(d.lastPos, d.pos, alpha)
        d.root.rotation.set(
          d.lastTilt + (d.tilt - d.lastTilt) * alpha,
          d.lastYaw + angle(d.yaw - d.lastYaw) * alpha,
          d.lastRoll + (d.roll - d.lastRoll) * alpha,
          'YXZ',
        )
      }
    for (const w of this.walkers) if (w.actor.root.visible) w.actor.root.updateMatrixWorld()
    for (const w of this.locals) if (w.actor.root.visible) w.actor.root.updateMatrixWorld()
    this.crowd.render()
  }
  drivers: Driver[] = []
  walkers: {
    actor: ReturnType<typeof person>
    start: V
    d: V
    dist: number
    points: V[]
    index: number
    pause: number
    stride: number
    pace: number
  }[] = []
  breakables: T.Group[] = []
  chain: number[] = []
  timer = 0
  collision = 0
  locals: {
    actor: ReturnType<typeof person>
    point: V
    yaw: number
    from: number
    until: number
  }[] = []
  guests: ReturnType<typeof person>[] = []
  meetCars: T.Group[] = []
  train: T.Group
  cyclist: T.Group
  commuter = person(false, 0xe79742, 0x2e3447, 0xac6a4e, 3)
  boarded = false
  rider: ReturnType<typeof person>
  constructor(
    public scene: T.Scene,
    public phy: Physics,
  ) {
    for (let i = 0; i < 13; i++) this.drivers.push(new Driver(scene, phy, i === 0, i >= 10, i))
    const r = roads.find((r) => r.a.z === 36 && r.b.z === -48 && r.a.x === 0)!
    this.drivers[0].place(r.a, r.b, 0.69)
    // Begin with moving traffic in both directions and a west approach to Pearl.
    this.drivers[1].place(r.b, r.a, 0.26)
    this.drivers[2].place(node(-78, -48), r.b, 0.52)
    this.drivers[3].place(node(0, -120), r.b, 0.35)
    this.drivers[4].place(node(0, 112), r.a, 0.63)
    for (let i = 0; i < 16; i++) {
      const actor = person(
        false,
        [0x66bfa7, 0x275779, 0xef865b, 0xffefc7, 0xdf5285][i % 5],
        i % 3 ? 0x263046 : 0xbeb5a0,
        [0xc1815f, 0x8a553f, 0xe2a27c, 0xa76647, 0xbc8563][i % 5],
        i + 1,
      )
      scene.add(actor.root)
      let start = at(i % 2 ? 11.65 : -12.24, 20 - i * 7)
      if (i === 0) start = at(-55, -21)
      const points: V[] = []
      if (i === 1 || i === 3) {
        const s = i === 1 ? 1 : -1
        start = at(s * 10.98, -38.88)
        points.push(
          at(-s * 10.97, -38.88),
          at(-s * 10.97, -21),
          at(-s * 10.97, -38.88),
          start.clone(),
          at(s * 10.98, -35),
        )
      } else if (i === 2 || i === 4) {
        start = at(i === 2 ? -13.46 : -14.52, -31.22)
      } else if (i === 6) {
        start = at(-13.48, -4.8)
      } else if (i) {
        const z = i > 10 ? -60 : i === 8 ? 30 : 20
        start = at(i % 2 ? 11.45 + (i % 3) * 0.38 : -10.25 - (i % 4) * 0.46, z - (i % 6) * 7)
        points.push(at(start.x, z - 51), at(start.x, z))
      }
      actor.root.position.copy(start)
      actor.root.rotation.y = i === 2 ? 1.57 : i === 4 || i === 6 ? -1.57 : 0
      this.walkers.push({
        actor,
        start,
        d: at(0, -1),
        dist: 0,
        points,
        index: 0,
        pause: i === 3 ? 4 : (i % 3) * 0.45,
        stride: i * 0.342,
        pace: 0,
      })
    }
    // Rotate outfits independently of the body styles so each venue has its own crowd.
    const shirts = [
      0xd88663, 0x308c94, 0xe2d2ac, 0x485a79, 0x245f6e, 0xebb440, 0xc55853, 0x34957e, 0xb05277,
      0x578ab9, 0xf7cd95, 0x258790, 0x82704e, 0xd57947,
    ]
    const styles = [20, 21, 22, 23, 26, 27, 28, 29, 31, 32, 24, 25, 30, 33]
    // Patrons stay at their venue. They don't borrow a pedestrian already in view.
    for (const [x, z, y, from, until] of [
      [-117, -477, 8.72, 18, 4],
      [-120, -486, 8.72, 18, 4],
      [-215, -312, 0, 15, 23],
      [-225, -320, 0, 13, 22],
      [-609, -244, 0, 18, 3],
      [20, -18, 0, 5, 12],
      [-510, 57, 0, 6, 20],
    ]) {
      for (const side of [-1, 1]) {
        const actor = person(
          false,
          shirts[this.locals.length],
          [0x292a3c, 0x3a3a4a, 0x34485c, 0xb8a383][this.locals.length % 4],
          [0xc6855e, 0x904e35, 0xe1a67c, 0xb6795a, 0x9e6246][this.locals.length % 5],
          styles[this.locals.length],
        )
        this.locals.push({
          actor,
          point: at(x, z + side * 0.636, y),
          yaw: side === 1 ? 0.11 : Math.PI - 0.153,
          from,
          until,
        })
      }
    }
    const batch = [...this.walkers, ...this.locals]
    for (const { actor } of batch) {
      const head = actor.root.getObjectByName('Face')!
      head.traverse((o) => {
        if (o instanceof T.Mesh) o.userData.range = 1
      })
      const near = head.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
      const distant = oval(head, near.material.color.getHex(), 0, 0, -6, 157, 231, 197)
      distant.userData.range = 2
      oval(head, 0x2a1d1d, 0, 64, 11, 166, 129, 204).userData.range = 2
      actor.root.traverse((o) => {
        if (o instanceof T.Mesh && o.name.endsWith(' palm')) o.userData.range = 1
      })
    }
    this.crowd = new CrowdView(scene, [
      ...this.walkers.map((w) => w.actor.root),
      ...this.locals.map((w) => w.actor.root),
    ])
    for (let i = 0; i < 6; i++) {
      const obj = group(scene, i ? 6.72 : 6.73, 0, -61 - 7 * i)
      cyl(obj, 0xff8422, 0, 0.369, 0, 0.372, 0.736)
      cyl(obj, 0xffefcf, 0, 0.498, 0, 0.391, 0.136)
      box(obj, dark, 0, 0.073, 0, 0.58, 0.12, 0.58)
      this.breakables.push(obj)
    }
    for (let i = 0; i < 3; i++) {
      const car = trafficModel(false, false)
      scene.add(car)
      this.meetCars.push(car)
    }
    for (let i = 0; i < 6; i++) {
      const guest = person(false, [0xf8b86f, 0x47c3cf, 0xdfadde][i % 3], 0x304054, 0xcc8d66, 36 + i)
      scene.add(guest.root)
      this.guests.push(guest)
    }
    scene.add(this.commuter.root)
    this.train = group(scene, -810, 11, -331)
    for (let j = 0; j < 4; j++) {
      box(this.train, 0xebe8e2, j * 11, 0, 0, 10.75, 2.69, 3)
      box(this.train, glass, j * 11, 0.41, 0, 10.8, 1.119, 3.06)
    }
    this.cyclist = group(scene, 14, 0, -18)
    for (const s of [-1, 1]) shapeWheel(this.cyclist, s)
    link(this.cyclist, 0xfb6e47, at(0, -0.57, 0.34), at(0, 0.53, 0.34), 0.065)
    const rider = (this.rider = person(false, 0x1f6165, 0x283447, 0xb67558, 5))
    this.cyclist.add(rider.root)
    rider.animate(0, 0, 0, false, true)
  }
  update(
    dtSec: number,
    time: number,
    pos: V,
    cam: T.Camera,
    cars: Car[],
    current: Car | undefined,
    jobs: Activities,
    flash: boolean,
    relax: boolean,
    weather: number,
    hour: number,
    wet = weather,
  ) {
    let zone = false
    const visible = (v: V) => {
      const s = v.clone().project(cam)
      return s.z > 0 && s.z < 1 && Math.abs(s.x) < 1.17 && Math.abs(s.y) < 1.17
    }
    this.timer -= dtSec
    if (this.timer <= 0) {
      this.timer = 0.45
      const pool = roads.filter(
        (r) => r.len > 49 && r.len < 160 && !r.raised && r.a.distanceTo(pos) < 260,
      )
      this.drivers.forEach((d, i) => {
        const wanted = !d.patrol || i - 10 < jobs.heat
        if (!wanted && d.active) d.retired = true
        const distance = d.pos.distanceTo(pos)
        if (
          d.active &&
          !visible(d.pos) &&
          (distance > 244 ||
            (distance > 45 && d.jam > 18 && d.hold === 0) ||
            (d.retired && distance > 50))
        )
          d.off()
        if (!wanted || d.active || !pool.length) return
        for (let j = 0; j < 36; j++) {
          const r = pool[Math.floor(rng() * pool.length)],
            rev = rng() > 0.5,
            a = rev ? r.a : r.b,
            b = rev ? r.b : r.a
          const t = 0.22 + rng() * 0.53,
            v = a.clone().lerp(b, t)
          const dist = v.distanceTo(pos)
          if (
            ((d.patrol || (time > 1.1 && dist < 115)) && visible(v)) ||
            dist < 26 ||
            dist > (d.patrol ? 136 : 204) ||
            cars.some((c) => v.distanceTo(c.pos) < 10) ||
            this.walkers.some((w) => w.actor.root.position.distanceTo(v) < 6) ||
            this.drivers.some((c) => c.active && v.distanceTo(c.pos) < 15)
          )
            continue
          d.place(a, b, t, pos)
          break
        }
      })
      this.walkers.forEach((w, i) => {
        if (
          this.responding.has(w.actor) ||
          !i ||
          w.start.distanceTo(pos) < 172 ||
          visible(w.actor.root.position) ||
          !pool.length
        )
          return
        const r = pool[Math.floor(rng() * pool.length)]
        w.start = offset(r.a.clone().lerp(r.b, 0.45), r.yaw, i % 2 ? 10 : -10, 0)
        w.d = facing(r.yaw)
        w.dist = Math.min(16, r.len / 4)
        w.points = [
          w.start.clone().addScaledVector(w.d, w.dist),
          w.start.clone().addScaledVector(w.d, -w.dist),
        ]
        w.index = 0
        w.actor.root.position.copy(w.start)
        w.pace = 0
      })
    }
    this.locals.forEach(({ actor, point, from, until, yaw }, i) => {
      if (this.responding.has(actor)) return
      const active = from < until ? hour >= from && hour < until : hour >= from || hour < until
      actor.root.userData.range = point.distanceTo(pos) < 20 ? 1 : 2
      actor.root.visible = point.distanceTo(pos) < 75 && active
      if (!actor.root.visible) return
      actor.root.position.copy(point)
      actor.root.rotation.y = yaw + 0.093 * Math.cos(time * 0.79 + i)
      actor.animate(time + i, 0, 0, false, false, Math.sin(time * 0.71 + i) * 0.14, true)
    })
    const people = this.walkers.map((w) => w.actor.root.position)
    this.walkers.forEach((w, i) => {
      const { actor, start, points } = w
      if (this.responding.has(actor)) {
        w.pace = 0
        return
      }
      const p = actor.root.position
      const delta = p.distanceTo(pos)
      actor.root.userData.range = delta < 22 ? 1 : 2
      actor.root.visible = delta < 133
      if (delta > 151) return
      const chatting = !points.length
      const target = points[w.index]
      let look = 0,
        pace = 0
      w.pause -= dtSec
      if (target) {
        const crossing =
          Math.abs(target.x) > 10 &&
          Math.abs(target.x) < 12 &&
          Math.abs(target.z + 38.88) < 0.02 &&
          target.x * p.x < 0
        const wait =
          crossing &&
          Math.abs(p.x) > 10.3 &&
          (!signal(time, false) ||
            time % 20 > 13.6 ||
            this.drivers.some(
              (d) =>
                d.active && Math.abs(d.pos.x) < 8 && Math.abs(d.pos.z + 39) < d.speed * 1.5 + 4,
            ))
        const covered =
          weather > 0.43 &&
          start.x > 9 &&
          start.x < 13 &&
          !crossing &&
          w.points.length === 2 &&
          start.z > -112
        const goal = covered ? at(24.6, start.z < -40 ? -69 : -19) : target
        const dir = goal.clone().sub(p)
        const len = dir.length()
        let yaw = heading(dir)
        if (delta < 2.12 && Math.abs(p.y - pos.y) < 1.8) {
          look = clamp(angle(heading(pos.clone().sub(p)) - actor.root.rotation.y), -0.88, 0.88)
          yaw = heading(p.clone().sub(pos))
          pace = delta < 1.34 ? 1.44 : 0
        } else if (len < 0.12) {
          if (!covered) {
            w.index = (w.index + 1) % points.length
            w.pause = 0.36 + (i % 5) * 0.51
          }
        } else if (wait || w.pause > 0) {
          look = Math.sin(time * 3.9 + i) * 0.79
        } else {
          pace =
            (crossing ? 1.91 : covered ? 2.16 : hour < 11 && i % 3 === 0 ? 2.74 : 1.13) *
            (1 + (i % 4) * 0.083)
          if (
            people.some(
              (q) => q !== p && p.distanceToSquared(q) < 0.86 && dir.dot(q.clone().sub(p)) > 0,
            )
          )
            yaw += 0.89
        }
        const turn = angle(yaw - actor.root.rotation.y)
        actor.root.rotation.y += clamp(turn, -5 * dtSec, 5 * dtSec)
        if (Math.abs(turn) > 1.16) pace = 0
        w.pace += clamp(pace - w.pace, -6 * dtSec, 4 * dtSec)
        p.addScaledVector(facing(actor.root.rotation.y), w.pace * dtSec)
        w.stride +=
          (2 * Math.PI * w.pace * dtSec) / (1.36 + clamp((w.pace - 1.85) / 1.1, 0, 1) * 1.58)
      } else if (delta < 4) {
        look = clamp(angle(heading(pos.clone().sub(p)) - actor.root.rotation.y), -0.83, 0.83)
      }
      if (actor.root.visible)
        actor.animate(time + i * 1.57, w.stride, w.pace, false, false, look, chatting && i !== 0)
    })
    const walking = this.walkers.map(
      (w) => this.responding.get(w.actor) ?? facing(w.actor.root.rotation.y).multiplyScalar(w.pace),
    )
    for (const [actor, velocity] of this.responding) {
      if (people.includes(actor.root.position)) continue
      people.push(actor.root.position)
      walking.push(velocity)
    }
    for (const d of this.drivers) {
      if (!d.active) continue
      d.step(time, this.drivers, cars, pos, people, flash, Math.max(weather, wet * 0.4), walking)
      d.headlights.color.set(
        hour > 18.2 + (d.speedLimit - 9) * 0.16 || hour < 6.5 || weather > 0.4
          ? 0xfff5d7
          : 0xb9c7cb,
      )
      if (d.patrol && !d.retired && pos.distanceTo(d.pos) < 8) zone = true
    }
    // A waiting passenger walks up from the curb only after the bus doors part.
    const bus = this.drivers[0],
      commuter = this.commuter
    if (bus.active && bus.a.z === -48 && bus.b.z === -120 && bus.a.x === 0 && bus.b.x === 0) {
      const u = clamp((bus.stopClock - 0.45) / 1.94, 0, 1)
      if (bus.stopClock === 0) this.boarded = false
      if (u >= 1) this.boarded = true
      const stride = 2.85 * (u - 0.075 * Math.sin(u * 2 * Math.PI))
      const stepHeight = 0.143 * clamp((u - 0.66) * 9, 0, 1) + 0.153 * clamp((u - 0.83) * 10, 0, 1)
      commuter.root.position.set(8.97 - stride, stepHeight, -83.06)
      commuter.root.rotation.y = 1.57
      commuter.animate(
        time,
        stride * 4.6,
        u > 0 && u < 1 ? 1.45 : 0,
        false,
        false,
        u === 0 ? -0.72 : 0,
      )
    } else commuter.root.position.set(8.97, 0, -83.06)
    commuter.root.visible = !this.boarded && commuter.root.position.distanceToSquared(pos) < 95 * 95
    if (current)
      for (const prop of this.breakables)
        if (prop.visible && prop.position.distanceTo(pos) < 1.59 && Math.abs(current.speed) > 2) {
          prop.visible = false
          if (!jobs.active && !relax) {
            this.chain = this.chain.filter((t) => time - t < 8)
            this.chain.push(time)
            if (this.chain.length >= 3) {
              jobs.start('Heat')
              this.chain = []
            }
          }
        }
    if (
      !jobs.active &&
      !this.breakables.some((p) => p.visible && p.position.distanceTo(pos) < 25) &&
      pos.distanceTo(at(7, -80)) > 110
    )
      this.breakables.forEach((p) => (p.visible = true))
    this.meetCars.forEach((m, i) => {
      m.visible = !!jobs.meet && jobs.party > 0
      if (jobs.meet && m.visible)
        m.position.copy(jobs.meet).add(at(-9 + i * 8, 7 + Math.max(0, jobs.party - 113 + i) * 1.2))
    })
    this.guests.forEach(({ root, animate }, i) => {
      if (this.responding.has(this.guests[i])) return
      root.visible = !!jobs.meet && jobs.party > 0 && pos.distanceTo(jobs.meet) < 110
      if (!root.visible || !jobs.meet) return
      root.position
        .copy(jobs.meet)
        .add(
          at(
            -8 + Math.floor(i / 2) * 7 + (i % 2) * 1.12,
            4 + Math.max(0, jobs.party - 111 + i * 0.61),
          ),
        )
      root.rotation.y = i % 2 ? 1.2 : -1.29
      animate(time + i, time * 6, jobs.party > 111 ? 1.2 : 0)
    })
    this.train.position.x = -902 + ((time * 9) % 325)
    this.cyclist.position.z = 116 - ((time * 3.4 + 135) % 243)
    this.rider.animate(time, time * 5.94, 1.8, false, true)
    return zone
  }
}
function shapeWheel(g: T.Group, s: number) {
  const mesh = new T.Mesh(
    new T.TorusGeometry(0.32, 0.028, 6, 24),
    new T.MeshStandardMaterial({ color: dark }),
  )
  mesh.rotation.y = 1.57
  mesh.position.set(0, 0.34, s * 0.55)
  g.add(mesh)
  link(g, chrome, at(0, s * 0.55, 0.34), at(0, s < 0 ? -0.39 : 0.11, 0.84), 0.039)
}
