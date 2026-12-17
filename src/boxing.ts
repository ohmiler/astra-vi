import { clamp, dt, ease, random } from './math'
import type { Wallet } from './save'

// Ring coordinates in metres. The fight clock always runs at 60 ticks per second.
export const roster = [
  { name: 'Nico Cruz', top: 0xdb4933, pants: 0x292b47, skin: 0xb66b4a, id: 2, purse: 100 },
  { name: 'Sol Vega', top: 0xf49d26, pants: 0x172f3e, skin: 0x905137, id: 12, purse: 200 },
  { name: 'Dante Reyes', top: 0x612445, pants: 0x1a1f2b, skin: 0xd19466, id: 24, purse: 350 },
]
export type Punch = 'quick' | 'power'
export type Command = { x?: number; z?: number; guard?: boolean; move?: Punch | 'dodge' }
type Move = 'idle' | 'guard' | 'dodge' | 'hurt' | 'broken' | Punch
// A street encounter uses the same frame data, but resolves steps against the city.
export interface StreetRules {
  decide(): Command
  constrain(p: Boxer, oldX: number, oldZ: number): void
  canReach(): boolean
}
export type Outcome = 'win' | 'loss' | 'draw'
type Contact = 'hit' | 'block' | 'parry' | 'break' | 'evade' | 'miss'
export type Cue = Contact | 'bell' | 'power' | 'swish'
export const roundTicks = 60 * 60
export class Boxer {
  health = 100
  stamina = 100
  hits = 0
  blocks = 0
  chain = 0
  best = 0
  combo = 0
  rest = 0
  state: Move = 'idle'
  age = 0
  duration = 0
  contact = 0
  hand = -1
  x: number
  z = 0
  dx = 0
  dz = 0
  stride = 0
  travel = 0
  guard = 0
  parry = 0
  rearm = 0
  recoil = 0
  impactSide = 1
  impactHeavy = false
  brace = 0
  slide = 0
  forward = 0
  direction = 0
  slipX = 0
  slipZ = 0
  notice: Contact | 'tired' | '' = ''
  noticeLeft = 0
  constructor(readonly level = -1) {
    this.x = level < 0 ? -1.04 : 1.04
    this.direction = level < 0 ? 1 : -1
  }
  get attacking() {
    return this.state === 'quick' || this.state === 'power'
  }
  get free() {
    return this.state === 'idle' || this.state === 'guard'
  }
  get winding() {
    return this.attacking && this.age < this.contact
  }
  get invulnerable() {
    return this.state === 'dodge' && this.age >= 2 && this.age < 18
  }
  label(text: Boxer['notice']) {
    this.notice = text
    this.noticeLeft = 36
  }
  act(move: Move, duration = 0) {
    this.state = move
    this.age = 0
    this.duration = duration
    this.contact = 0
  }
  spend(cost: number) {
    this.stamina = Math.max(0, this.stamina - cost)
    this.rest = 32
  }
  advance(cmd: Command, other: Boxer) {
    this.brace *= 0.82
    if (this.combo > 0 && --this.combo === 0) this.chain = 0
    if (this.noticeLeft && !--this.noticeLeft) this.notice = ''
    if (this.rearm) this.rearm--
    if (this.parry) this.parry--
    if (this.rest) this.rest--
    else if (this.free)
      this.stamina = Math.min(100, this.stamina + (this.state === 'guard' ? 0.045 : 0.44))
    if (++this.age >= this.duration && this.duration) this.act('idle')
    const x = cmd.x ?? 0,
      z = cmd.z ?? 0
    const mag = Math.max(1, Math.hypot(x, z))
    const vx = other.x - this.x,
      vz = other.z - this.z
    const d = Math.max(0.001, Math.hypot(vx, vz))
    if (this.free) {
      const action = cmd.move
      if (action) {
        const cost = action === 'quick' ? 13 : action === 'power' ? 29 : 19
        if (this.stamina >= cost) {
          this.spend(cost)
          if (action === 'dodge') {
            this.slipX = x || z ? x / mag : -vx / d
            this.slipZ = x || z ? z / mag : -vz / d
            this.act(action, 29)
          } else {
            const fast = action === 'quick'
            const wind = (fast ? 9 : 22) + (this.level < 0 ? 0 : 15 - 5 * this.level)
            this.hand = fast && this.hand > 0 ? -1 : 1
            this.act(action, wind + (fast ? 17 : 28))
            this.contact = wind
          }
        } else this.label('tired')
      }
      if (this.free) {
        if (cmd.guard && this.state !== 'guard' && !this.rearm) {
          this.parry = 8
          this.rearm = 36
        }
        this.state = cmd.guard ? 'guard' : 'idle'
      }
    }
    if (this.state !== 'guard') this.parry = 0
    this.guard = ease(this.guard, this.state === 'guard' ? 1 : 0, 25, dt)
    const pace = this.state === 'guard' ? 1.04 : this.free ? 2.45 : 0
    this.dx = ease(this.dx, (x / mag) * pace, 21, dt)
    this.dz = ease(this.dz, (z / mag) * pace, 21, dt)
    let forward = -this.recoil
    this.recoil *= 0.83
    if (this.winding) forward += clamp((d - 0.985) * 14, 0, this.state === 'quick' ? 2.18 : 1.84)
    const slip = this.state === 'dodge' ? Math.sin(Math.PI * Math.min(1, this.age / 22)) * 4.25 : 0
    this.x += dt * (this.dx + (vx / d) * forward + this.slipX * slip)
    this.z += dt * (this.dz + (vz / d) * forward + this.slipZ * slip)
  }
  clampPosition() {
    this.x = clamp(this.x, -2.85, 2.85)
    this.z = clamp(this.z, -1.85, 1.85)
  }
  strideTo(px: number, pz: number, other: Boxer) {
    const distance = Math.hypot(this.x - px, this.z - pz)
    const dx = other.x - this.x,
      dz = other.z - this.z
    const scale = 1 / Math.max(0.00001, Math.hypot(dx, dz) * Math.max(0.011, distance))
    this.slide = ease(this.slide, ((this.z - pz) * dx - (this.x - px) * dz) * scale, 15, dt)
    this.forward = ease(this.forward, ((this.x - px) * dx + (this.z - pz) * dz) * scale, 15, dt)
    this.stride += distance * 6.6
    this.travel = ease(this.travel, Math.min(1, distance * 53), 21, dt)
    this.direction = Math.sign(other.x - this.x) || this.direction
  }
}

function strike(a: Boxer, b: Boxer, power: boolean, distance: number): Contact {
  if (b.invulnerable) {
    b.label('evade')
    return 'evade'
  }
  if (distance > (power ? 1.145 : 1.09)) {
    a.label('miss')
    return 'miss'
  }
  b.impactSide = a.hand
  b.impactHeavy = power
  if (b.state === 'guard') {
    b.brace = power ? 1 : 0.59
    if (b.parry) {
      b.blocks++
      b.label('parry')
      b.stamina = Math.min(100, b.stamina + 9)
      a.duration += 12
      a.recoil = 1.44
      return 'parry'
    }
    const cost = power ? 31 : 15
    const shortage = Math.max(0, cost - b.stamina)
    b.spend(cost)
    b.recoil = power ? 2.55 : 1.06
    if (b.stamina > 0) {
      b.blocks++
      b.label('block')
      return 'block'
    }
    // An exhausted guard absorbs only part of the contact.
    b.health = Math.max(0, b.health - Math.ceil(((power ? 13 : 6) * shortage) / cost))
    b.act('broken', 52)
    b.label('break')
    b.chain = b.combo = 0
    return 'break'
  }
  a.chain++
  a.hits++
  a.best = Math.max(a.best, a.chain)
  a.combo = 63
  b.chain = b.combo = 0
  const damage = (power ? 19 : 9) + Math.min(4, (a.chain - 1) * 2)
  b.health = Math.max(0, b.health - damage)
  b.recoil = power ? 4.2 : 1.47
  b.act('hurt', power ? 26 : 13)
  b.label('hit')
  return 'hit'
}

export class Bout {
  hero = new Boxer()
  rival: Boxer
  remaining = roundTicks
  countdown = 90
  outcome?: Outcome
  finishTicks = 0
  freeze = 0
  award = 0
  private settled = false
  private think = 34
  private defend = 0
  private next = 0
  private plan: Command = {}
  private pending?: Command['move']
  private buffer = 0
  private rng: () => number
  constructor(
    readonly level: number,
    seed = 713,
    private sound: (what: Cue) => void = () => {},
  ) {
    this.rival = new Boxer(level)
    this.rng = random(seed)
  }
  get distance() {
    return Math.hypot(this.hero.x - this.rival.x, this.hero.z - this.rival.z)
  }
  private opponent(): Command {
    const a = this.rival,
      b = this.hero,
      l = this.level
    if (this.next > 0) this.next--
    if (this.defend > 0) {
      this.defend--
      return { guard: true }
    }
    if (!a.free) {
      this.think = 0
      return {}
    }
    if (--this.think > 0) return this.plan
    this.think = 16 - l * 4 + Math.floor(this.rng() * 7)
    const d = this.distance || 1
    const x = (b.x - a.x) / d,
      z = (b.z - a.z) / d
    const tired = a.stamina < 21
    const side = Math.sin(this.remaining / 38) > 0 ? 1 : -1
    const back = tired || (d < 1.17 && this.next > 20)
    const approach = back ? -0.49 : d > 1.12 ? 0.61 + l * 0.11 : 0
    const circle = d < 1.9 ? 0.22 * side : 0
    this.plan = { x: x * approach - z * circle, z: z * approach + x * circle }
    if (b.winding && b.age >= 4 && d < 1.66 && !tired && this.rng() < 0.32 + 0.24 * l) {
      if (l > 0 && this.rng() < 0.32 && a.stamina > 41) return { move: 'dodge' }
      this.defend = b.contact - b.age + 5
      return { guard: true }
    }
    if (d < 1.4 && !tired && this.next === 0) {
      const power = a.stamina >= 29 && (b.state === 'guard' || this.rng() < 0.43)
      this.next = (power ? 92 : 75) - l * 13 + Math.floor(this.rng() * 16)
      return { move: power ? 'power' : 'quick' }
    }
    if (d < 1.25 && !tired && this.rng() < 0.16 + 0.09 * l) {
      this.defend = 13
      return { guard: true }
    }
    return this.plan
  }
  tick(command: Command = {}, street?: StreetRules) {
    if (this.outcome) {
      this.finishTicks++
      return
    }
    if (this.countdown) {
      if (--this.countdown === 0) this.sound('bell')
      return
    }
    // Keep a single, short input buffer through recovery and contact pauses.
    if (command.move) {
      this.pending = command.move
      this.buffer = 11
    }
    if (this.freeze > 0) {
      this.freeze--
      return
    }
    const a = this.hero,
      b = this.rival
    const ax = a.x,
      az = a.z,
      bx = b.x,
      bz = b.z
    const rivalCmd = street ? street.decide() : this.opponent()
    const move = a.free || (a.duration && a.age + 1 >= a.duration) ? this.pending : undefined
    if (move || (this.pending && --this.buffer <= 0)) this.pending = undefined
    a.advance({ ...command, move }, b)
    b.advance(rivalCmd, a)
    // Resolve both bodies before testing either strike, including at a corner.
    for (let i = 0; i < 5; i++) {
      if (!street) {
        a.clampPosition()
        b.clampPosition()
      }
      const d = this.distance
      if (d >= 0.928) break
      const k = (0.928 - d) * 0.5
      const x = d ? (b.x - a.x) / d : a.direction,
        z = d ? (b.z - a.z) / d : 0
      a.x -= x * k
      b.x += x * k
      a.z -= z * k
      b.z += z * k
    }
    if (street) {
      street.constrain(a, ax, az)
      street.constrain(b, bx, bz)
    } else {
      a.clampPosition()
      b.clampPosition()
    }
    a.strideTo(ax, az, b)
    b.strideTo(bx, bz, a)
    // Capture both active frames up front, so simultaneous contacts can draw.
    const attacks = [a, b].map((p) => (p.attacking && p.age === p.contact ? p.state : null))
    for (const [i, p, target] of [
      [0, a, b],
      [1, b, a],
    ] as const) {
      if (!attacks[i]) continue
      const power = attacks[i] === 'power'
      const cue = strike(p, target, power, street && !street.canReach() ? Infinity : this.distance)
      this.sound(cue === 'hit' && power ? 'power' : cue)
      this.freeze = Math.max(
        this.freeze,
        cue === 'hit'
          ? power
            ? 6
            : 3
          : cue === 'parry'
            ? 5
            : cue === 'block' || cue === 'break'
              ? 2
              : 0,
      )
    }
    if ((a.state === 'dodge' && !a.age) || (b.state === 'dodge' && !b.age)) this.sound('swish')
    if (!street) this.remaining--
    if (!a.health || !b.health || !this.remaining) {
      this.outcome = a.health === b.health ? 'draw' : a.health > b.health ? 'win' : 'loss'
      if (!street) this.sound('bell')
    }
  }
  settle(wallet: Wallet) {
    if (!this.outcome || this.settled) return
    this.settled = true
    const key = 'Tide.' + this.level
    const records = wallet.data.records
    records[key + '.rounds'] = (records[key + '.rounds'] || 0) + 1
    if (this.outcome === 'win') {
      records[key + '.wins'] = (records[key + '.wins'] || 0) + 1
      if (wallet.reward(key, roster[this.level].purse)) this.award = roster[this.level].purse
    }
    wallet.store()
  }
}
