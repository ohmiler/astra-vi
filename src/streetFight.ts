import { Bout, Boxer, type Command, type StreetRules } from './boxing'
import { StreetBrain } from './streetBrain'
import { angle, at, clamp, dt, ease, facing, heading, spin, V } from './math'
import { smooth } from './gait'
import { shade } from './art'
import { resetStance, streetPose } from './fightPose'
import type { person } from './citizens'
import type { createRae } from './character'
import type { Sound } from './audio'
import type { Traffic } from './traffic'
import type { Player } from './player'
import type { View } from './render'
import type { Input } from './input'
import type { Save } from './save'

type Actor = ReturnType<typeof person>
type Reaction = {
  actor: Actor
  anchor: V
  yaw: number
  time: number
  delay: number
  stride: number
  speed: number
  retreat: number
  watch: boolean
  recovering: boolean
  path: V[]
  blocked: number
}
type Encounter = {
  bout: Bout
  target: Actor
  brain: StreetBrain
  elapsed: number
  unseen: number
  previous: V
  direction: number
  release: number
  auto: boolean
  opening?: Command['move']
}
const aliases = [
  'Kai',
  'Remy',
  'Jules',
  'Alex',
  'Robin',
  'Lou',
  'Drew',
  'Toni',
  'Sam',
  'Riley',
  'Taylor',
  'Casey',
  'Morgan',
  'Sky',
  'Blake',
  'Cam',
  'Jesse',
  'Ari',
  'Devin',
  'Jamie',
  'River',
  'Ellis',
  'Ash',
  'Dakota',
  'Jay',
  'Eli',
  'Chris',
  'Lee',
  'Jordan',
  'Rowan',
  'Avery',
  'Fin',
  'Fran',
  'Sage',
  'Kit',
  'Terry',
  'Max',
  'Harper',
]
const fromYaw = (yaw: number, goal: number) => yaw + clamp(angle(goal - yaw), -0.158, 0.158)

export class StreetFight implements StreetRules {
  current?: Encounter
  reactions = new Map<Actor, Reaction>()
  private people: Actor[]
  private feet: ReturnType<typeof shade>[] = []
  private rest = 0
  private health = 100
  private energy = 100
  private serial = 0
  private cooldown = new Map<Actor, number>()

  constructor(
    private player: Player,
    private traffic: Traffic,
    private audio: Sound,
    private settings: Save['settings'],
    staff: Actor,
    visitor: Actor,
  ) {
    this.people = [
      ...traffic.walkers.map((w) => w.actor),
      ...traffic.locals.map((w) => w.actor),
      ...traffic.guests,
      staff,
      visitor,
    ]
  }
  get active() {
    return !!this.current
  }
  get name() {
    return aliases[this.people.indexOf(this.current!.target)]
  }
  private visible(a: V, b: V) {
    if (Math.abs(a.y - b.y) > 0.54) return false
    const start = a.clone().add(at(0, 0, 1.14)),
      end = b.clone().add(at(0, 0, 1.14))
    return (
      this.player.phy.sight(start, end, this.player.body, 0.098) >= start.distanceTo(end) - 0.02
    )
  }
  private pick(look: number) {
    const p = this.player.pos,
      dir = facing(look)
    let best = Infinity,
      target: Actor | undefined
    for (const actor of this.people) {
      const root = actor.root
      if (!root.visible || this.cooldown.has(actor)) continue
      const offset = root.position.clone().sub(p)
      const d = offset.length()
      if (d > 5.3 || d < 0.05) continue
      const front = dir.dot(offset.normalize())
      if (front < -0.19 && d > 1.56) continue
      const score = d + 2.36 * (1 - front)
      if (score < best && this.visible(p, root.position)) {
        best = score
        target = actor
      }
    }
    return target
  }
  engage(view: View, opening: Command['move']) {
    const p = this.player
    if (this.active || this.health <= 0 || !p.ground || p.car || p.boarding || p.exiting)
      return false
    const target = this.pick(view.look)
    if (!target) return false
    view.portrait = false
    const index = this.people.indexOf(target)
    const position = target.root.position
    const seed = 251 + index * 821 + this.serial++ * 73
    const style = (index + 1) % 3
    const brain = new StreetBrain(style, seed)
    const bout = new Bout(style, seed, (c) => this.audio.ringside(c, this.settings.volume))
    bout.countdown = 0
    const { hero, rival } = bout
    hero.x = p.pos.x
    hero.z = p.pos.z
    hero.health = this.health
    hero.stamina = this.energy
    rival.x = position.x
    rival.z = position.z
    rival.health = brain.maxHealth
    const direction = heading(position.clone().sub(p.pos))
    view.beginStreet(p, position)
    if (!this.feet.length)
      for (let i = 0; i < 4; i++) this.feet.push(shade(view.scene, 0, 0, 0, 0.294, 0.467, 0.62))
    this.current = {
      bout,
      target,
      brain,
      elapsed: 0,
      unseen: 0,
      previous: position.clone(),
      direction: angle(direction - view.look) < 0 ? 1 : -1,
      release: 0,
      auto: !!opening,
      opening,
    }

    this.borrow(target)
    p.velocity.set(0, 0, 0)
    return true
  }
  disengage() {
    if (this.current && !this.current.bout.outcome && !this.current.release)
      this.current.release = 1
  }
  private release(hero: ReturnType<typeof createRae>) {
    const { target, bout } = this.current!
    const r = this.reactions.get(target)!
    const lost = bout.outcome === 'win'
    this.health = bout.hero.health || 24
    this.energy = bout.hero.stamina
    this.rest = 2.5
    this.cooldown.set(target, lost ? 14 : 4)
    r.recovering = true
    r.watch = false
    r.delay = 0
    r.time = 0
    r.retreat = lost ? 2.2 : 1.2
    r.speed = 0
    for (const contact of this.feet) contact.visible = false
    this.current = undefined
    resetStance(hero)
    resetStance(target)
    this.player.velocity.set(0, 0, 0)
    this.player.vy = -0.5
    this.player.pace = 0
  }
  private borrow(actor: Actor) {
    const existing = this.reactions.get(actor)
    if (existing) return existing
    const i = this.people.indexOf(actor)
    const reaction: Reaction = {
      actor,
      anchor: actor.root.position.clone(),
      yaw: actor.root.rotation.y,
      time: 0,
      delay: 0.12 + (i % 6) * 0.067,
      stride: 0,
      speed: 0,
      retreat: 1.5 + (i % 4) * 0.44,
      watch: i % 3 === 0,
      recovering: false,
      path: [],
      blocked: 0,
    }
    this.traffic.responding.set(actor, at())
    this.reactions.set(actor, reaction)
    return reaction
  }
  // The same walkable capsule is used for both fighters. Tiny moves cannot step
  // through a collider or off a rooftop. Preserve the free component on a slide.
  private move(from: V, x: number, z: number) {
    const step = (nx: number, nz: number) => {
      if (nx > 39.9 && nz > -149 && nz < 305) return
      const point = this.player.phy.stand(at(nx, nz, from.y), this.player.body)
      if (!point || Math.abs(point.y - from.y) > 0.27) return
      point.y -= 0.019
      return point
    }
    const dest = step(x, z)
    if (dest) return dest
    const dx = Math.abs(x - from.x),
      dz = Math.abs(z - from.z)
    return (
      (dx >= dz ? (step(x, from.z) ?? step(from.x, z)) : (step(from.x, z) ?? step(x, from.z))) ??
      from.clone()
    )
  }
  constrain(p: Boxer, oldX: number, oldZ: number) {
    const { bout, target } = this.current!
    const body = p === bout.hero ? this.player.pos : target.root.position
    const length = Math.hypot(p.x - oldX, p.z - oldZ)
    if (length < 0.000001) return
    const scale = Math.min(1, 0.091 / length)
    const next = this.move(body, oldX + (p.x - oldX) * scale, oldZ + (p.z - oldZ) * scale)
    p.x = next.x
    p.z = next.z
    body.copy(next)
  }
  canReach() {
    return this.visible(this.player.pos, this.current!.target.root.position)
  }
  decide() {
    const { bout, brain, unseen } = this.current!
    return brain.choose(bout, unseen === 0)
  }
  private motion(actor: Actor, old: V) {
    const p = actor.root.position
    this.traffic.responding
      .get(actor)!
      .subVectors(p, old)
      .multiplyScalar(1 / dt)
    const r = this.reactions.get(actor)!
    const last = r.path.at(-1) ?? r.anchor
    if (last.distanceTo(p) > 0.38) {
      // Skip loops if a fighter has circled back to a previous point.
      const oldStep = r.path.findIndex((point) => point.distanceToSquared(p) < 0.132)
      if (oldStep >= 0) r.path.length = oldStep + 1
      else r.path.push(p.clone())
    }
  }
  private respond(time: number) {
    const me = this.player.pos
    const current = this.current,
      foe = current?.target.root.position
    if (current && !current.release && !current.bout.outcome && current.elapsed % 9 === 1) {
      for (const actor of this.people) {
        const root = actor.root
        if (!root.visible || this.reactions.has(actor)) continue
        const p = root.position
        const near = p.distanceTo(me) < p.distanceTo(foe!) ? me : foe!
        if (p.distanceTo(near) < 7.4 && this.visible(p, near)) this.borrow(actor)
      }
    }
    for (const [actor, r] of this.reactions) {
      if (current?.target === actor) continue
      const { root } = actor,
        p = root.position,
        old = p.clone()
      const threat = foe && foe.distanceTo(p) < me.distanceTo(p) ? foe : me
      r.time += dt
      const d = p.distanceTo(threat)
      const alerted = r.time > r.delay
      const run =
        alerted &&
        ((r.time < r.retreat && (!r.watch || d < 2.87) && d < 6.95) || (current && d < 1.76))
      const safe = !current || current.release || current.bout.outcome || d > 8.5
      const returning = safe && r.time > r.retreat + 1.13
      const forward = threat.clone().sub(p)
      forward.y = 0
      let yaw = root.rotation.y,
        speed = 0
      let guard = 0
      if (returning) {
        while (r.path.length && p.distanceTo(r.path.at(-1)!) < 0.28) r.path.pop()
        const back = r.path.at(-1) ?? r.anchor
        const delta = back.clone().sub(p)
        if (
          (delta.length() < 0.088 && !r.path.length) ||
          (r.blocked > 2.1 && d > 10) ||
          me.distanceTo(p) > 90
        ) {
          const stationary = !this.traffic.walkers.some((w) => w.actor === actor && w.points.length)
          if (stationary) {
            p.copy(r.anchor)
            root.rotation.y = r.yaw
          }
          this.reactions.delete(actor)
          this.traffic.responding.delete(actor)
          resetStance(actor)
          continue
        }
        if (r.blocked > 0.64 && r.path.length) {
          r.path.pop()
          r.blocked = 0
        }
        speed = Math.min(1.67, delta.length() * 7)
        yaw = heading(delta)
      } else if (alerted) {
        const face = heading(forward)
        yaw = run ? face + Math.PI + (this.people.indexOf(actor) % 2 ? 1 : -1) * 0.35 : face
        speed = run ? (r.recovering ? 1.83 : 2.98) : 0
        const impact = current?.bout.freeze ?? 0
        guard =
          1 -
          smooth((r.time - r.delay - 0.32) / 0.75) +
          (r.watch ? 0.23 : 0) +
          (d < 4 ? Math.min(0.37, impact * 0.084) : 0)
      }
      root.rotation.y = fromYaw(root.rotation.y, yaw)
      const canMove = Math.abs(angle(yaw - root.rotation.y)) < 0.85
      r.speed = ease(r.speed, canMove ? speed : 0, 15, dt)
      if (r.speed > 0.023) {
        const stride = facing(root.rotation.y).multiplyScalar(r.speed * dt)
        if (!returning)
          for (const [near] of this.reactions) {
            if (near === actor) continue
            const away = p.clone().sub(near.root.position)
            const gap = away.length()
            if (gap > 0.01 && gap < 1.04) stride.addScaledVector(away, ((1.04 - gap) * 0.051) / gap)
          }
        const next = this.move(p, p.x + stride.x, p.z + stride.z)
        if (returning && p.distanceTo(next) < 0.0002) r.blocked += dt
        else r.blocked = 0
        p.copy(next)
      }
      if (!returning) this.motion(actor, old)
      else
        this.traffic.responding
          .get(actor)!
          .subVectors(p, old)
          .multiplyScalar(1 / dt)
      const pace = p.distanceTo(old) / dt
      r.stride += pace * dt * (pace > 2 ? 2.66 : 4.56)
      const look = clamp(angle(heading(forward) - root.rotation.y), -0.95, 0.95)
      actor.animate(
        time + r.delay * 7,
        r.stride,
        pace,
        false,
        false,
        alerted && !returning ? look : 0,
      )
      if (!returning && alerted && r.time > 1.4 && pace < 0.5) {
        const lift = 0.45 + 0.31 * Math.sin(2.78 * time + r.delay * 9)
        const arm = actor.limbs[r.watch ? 0 : 1]
        arm.arm.rotation.x += 0.45 * lift
        arm.elbow.rotation.x += 1.67 * lift
        actor.head.rotation.y += 0.23 * Math.cos(time * 2.2 + r.delay * 7)
      }
      if (guard > 0) {
        actor.chest.rotation.x -= 0.16 * guard
        actor.head.rotation.x -= 0.19 * guard
        for (const { arm, elbow, s } of actor.limbs) {
          const lift = guard * (s === 1 ? 1 : 0.76)
          arm.rotation.x += 0.88 * lift
          arm.rotation.z += s * 0.23 * lift
          elbow.rotation.x += 1.47 * lift
        }
      }
    }
  }
  tick(time: number, input: Input, view: View, model: ReturnType<typeof createRae>) {
    for (const [actor, seconds] of this.cooldown) {
      if (seconds <= dt) this.cooldown.delete(actor)
      else this.cooldown.set(actor, seconds - dt)
    }
    this.respond(time)
    const f = this.current
    if (!f) {
      this.rest -= dt
      if (this.rest <= 0) {
        this.health = Math.min(100, this.health + dt * 7)
        this.energy = Math.min(100, this.energy + dt * 25)
      }
      return false
    }
    const { bout: b, target, previous } = f,
      { hero, rival } = b
    const player = this.player,
      p = player.pos,
      q = target.root.position
    player.prev.copy(p)
    previous.copy(q)
    f.elapsed++
    const tap = input.pressed
    if (tap.has('KeyQ') || input.key('ShiftLeft')) this.disengage()
    f.unseen = this.canReach() ? 0 : f.unseen + 1
    if (b.distance > 6.3 || f.unseen > 43) this.disengage()
    if (f.release) {
      if (++f.release > 15) this.release(model)
    } else {
      const x = input.axis('KeyD', 'KeyA'),
        z = input.axis('KeyS', 'KeyW')
      const v = at(x, z).applyQuaternion(spin(view.look))
      let action: Command['move'] = tap.has('Space')
        ? 'dodge'
        : tap.has('KeyK')
          ? 'power'
          : tap.has('KeyJ')
            ? 'quick'
            : undefined
      if (x || z || input.key('KeyL') || action === 'dodge' || f.elapsed > 82) f.auto = false
      if (f.auto) {
        if (action) f.opening = action
        if (b.distance > 1.32) {
          v.subVectors(q, p).normalize()
          action = undefined
        } else {
          action = f.opening
          f.auto = false
        }
      }
      b.tick({ x: v.x, z: v.z, move: action, guard: input.key('KeyL') || tap.has('KeyL') }, this)
      if (b.outcome) {
        // Let the follow-through and recoil finish while both bodies settle in place.
        for (const p of [hero, rival]) {
          p.travel *= 0.82
          p.guard *= 0.86
          p.brace *= 0.85
          if (p.duration && ++p.age >= p.duration) p.act('idle')
        }
      }
      if (b.finishTicks >= 132) this.release(model)
    }
    const dir = heading(q.clone().sub(p))
    player.yaw = fromYaw(player.yaw, dir)
    target.root.rotation.y = fromYaw(target.root.rotation.y, dir + Math.PI)
    player.pace = player.prev.distanceTo(p) / dt
    player.gait.tick(player.pace * dt, true, 0)
    player.body.setNextKinematicTranslation(p)
    if (this.traffic.responding.has(target)) this.motion(target, previous)
    return true
  }
  animate(hero: ReturnType<typeof createRae>, time: number) {
    const f = this.current
    if (!f) return
    const { bout: b, target } = f
    const end = b.finishTicks
    const blend =
      smooth(f.elapsed / 15) * (1 - smooth(f.release / 15)) * (1 - smooth((end - 108) / 24))
    const down = smooth(end / 31) * (1 - smooth((end - 75) / 37))
    target.animate(time + 0.62, 0, 0)
    const relax = 1 - smooth((end - 18) / 44)
    streetPose(
      hero,
      b.hero,
      b.rival,
      time,
      blend * (b.outcome === 'win' ? relax : 1),
      b.outcome === 'loss' ? down : 0,
    )
    streetPose(
      target,
      b.rival,
      b.hero,
      time,
      blend * (b.outcome === 'loss' ? relax : 1),
      b.outcome === 'win' ? down : 0,
    )
    for (const [i, model] of [hero, target].entries()) {
      model.root.updateWorldMatrix(true, true)
      for (const [j, { ankle }] of model.limbs.entries()) {
        const shadow = this.feet[2 * i + j]
        const pos = shadow.position.set(0, 0, -0.047).applyMatrix4(ankle.matrixWorld)
        const ground = model.root.position.y
        shadow.visible = pos.y - ground < 0.178
        shadow.rotation.set(-Math.PI / 2, model.root.rotation.y, 0, 'YXZ')
        shadow.scale
          .set(0.294, 0.467, 1)
          .multiplyScalar(clamp(1 - (pos.y - ground - 0.086) * 5, 0.26, 1))
        pos.y = ground + 0.011
      }
    }
  }
}
