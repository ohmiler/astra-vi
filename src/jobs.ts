import { at, V, dt, heading } from './math'
import { marina, roof, nearest } from './roads'
import { Wallet, Sample } from './save'
import { Kind } from './vehicle'
export const spots = {
  Last: at(-13.1, -3),
  Motel: at(-14, 2.6),
  Garage: at(-55, -17),
  Workshop: at(-513, 61),
  Sprint: at(-485, 163),
  After: at(-622, 195),
  Ride: at(7, 78),
}
export type Job = 'Last' | 'Sprint' | 'After' | 'Ride' | 'Heat'
export const names = {
  Last: 'Last Light',
  After: 'After Hours',
  Sprint: 'Breakwater Sprint',
  Ride: 'Harbor Ride',
  Heat: 'Heat',
}
export type Gate = { p: V; n: V; w: number }
function gate(x: number, z: number, dx = 0, dz = -1, y = 0, w = 9): Gate {
  return { p: at(x, z, y), n: at(dx, dz).normalize(), w }
}
export const marks = {
  Last: [gate(0, -29), gate(0, -94), gate(-46, -213, -0.7, -0.8, 4)],
  Sprint: [
    gate(-488, 135),
    gate(-538, 98, -1, 0),
    gate(-620, 144, 0, 1),
    gate(-555, 194, 1, 0),
    gate(-488, 135),
  ],
  After: [gate(-620, 123), gate(-722, 98, -1, 0), gate(-740, 189, 0, 1)],
  Heat: [] as Gate[],
  Ride: [] as Gate[],
}
export function crossed(a: V, b: V, g: Gate) {
  const u = a.clone().sub(g.p).dot(g.n),
    v = b.clone().sub(g.p).dot(g.n)
  if (u >= 0 || v < 0) return false
  const point = a
    .clone()
    .lerp(b, -u / (v - u))
    .sub(g.p)
  return Math.abs(point.y) < 3 && Math.hypot(point.x, point.z) <= g.w
}
export function before(g: Gate) {
  const p = g.p.clone().addScaledVector(g.n, -13)
  return { p: nearest(p).point, yaw: heading(g.n) }
}
export class Activities {
  job?: Job
  phase = 'FreeRoam'
  index = 0
  time = 0
  park = 0
  attempt = ''
  left = 0
  heat = 0
  held = 0
  chase = 'Clear'
  cooldown = 0
  impacts = 0
  last?: Job
  meet?: V
  party = 0
  samples: Sample[] = []
  result = ''
  constructor(public wallet: Wallet) {}
  get active() {
    return !!this.job || this.chase === 'Cooldown'
  }
  get gate() {
    return this.job ? marks[this.job][this.index] : undefined
  }
  start(j: Job, hits = 0) {
    if (this.active) return false
    this.attempt = crypto.randomUUID()
    this.job = j
    this.phase = j === 'Last' || j === 'Sprint' ? 'Armed' : j === 'Ride' ? 'Pickup' : 'Rolling'
    this.left = { Last: 150, Sprint: 180, After: 90, Heat: 45, Ride: 180 }[j]
    this.index = this.time = this.park = this.held = 0
    this.impacts = hits
    this.samples = []
    this.result = ''
    if (j === 'After' || j === 'Heat') {
      this.heat = 1
      this.chase = 'Pursuit'
    }
    return true
  }
  end(msg: string, success = false, cash = 0, kind: Kind = 'coupe', venue = '', unlock = '') {
    const job = this.job
    if (!job) return
    if (success && cash)
      this.wallet.reward(
        this.attempt,
        cash,
        unlock,
        names[job] + venue + kind,
        this.time,
        job === 'Sprint' ? this.samples : undefined,
      )
    if (this.heat) {
      this.chase = success ? 'Cooldown' : 'Resolved'
      this.cooldown = success ? 4 : 0
      this.heat = 0
    }
    this.last = !success && msg !== 'Cancelled' && job !== 'Heat' ? job : undefined
    this.result = msg + (cash ? '   +$' + cash : '')
    this.job = undefined
    this.phase = 'Resolved'
    this.held = 0
  }
  update(
    prev: V,
    p: V,
    speed: number,
    kind: Kind | undefined,
    hits: number,
    zone = false,
    seconds = dt,
    yaw = 0,
  ) {
    this.party = Math.max(0, this.party - seconds)
    if (this.chase === 'Cooldown' && (this.cooldown -= seconds) <= 0) this.chase = 'Resolved'
    const j = this.job
    if (!j) {
      if (this.chase === 'Resolved') this.chase = 'Clear'
      return
    }
    if (this.phase === 'Pickup') {
      if (kind && kind !== 'bike' && p.distanceTo(spots.Ride) < 10 && Math.abs(speed) < 1)
        this.phase = 'Dropoff'
      return
    }
    if (this.phase !== 'Armed') {
      this.time += seconds
      this.left -= seconds
      if (this.heat) {
        this.heat = Math.min(3, 1 + Math.floor(this.time / (j === 'Heat' ? 13 : 19)))
        this.held = Math.min(
          1,
          Math.max(0, this.held + (zone && Math.abs(speed) < 1.4 ? seconds / 4 : -seconds / 3)),
        )
        if (this.held >= 1 - 1e-7) return this.end('Held')
      }
      if (this.left < 1e-7) return j === 'Heat' ? this.end('Clear', true) : this.end('Time expired')
      if (j === 'Sprint' && this.time >= this.samples.length * 0.1)
        this.samples.push([this.time, p.x, p.y, p.z, yaw])
    }
    if (!kind || (j === 'Ride' && kind === 'bike')) {
      this.park = 0
      return
    }
    if (this.gate && crossed(prev, p, this.gate)) {
      this.index++
      this.phase = j === 'Last' ? ['Armed', 'Rolling', 'ShotOne', 'ChoiceOpen'][this.index] : 'Rolling'
      if (!this.gate && j === 'After') return this.end('After Hours', true, 900, kind)
      if (!this.gate && j === 'Sprint')
        return this.end(
          'Breakwater · ' + this.time.toFixed(2) + ' s',
          true,
          hits === this.impacts ? 300 : 200,
          kind,
        )
    }
    if ((j === 'Last' && !this.gate) || j === 'Ride') {
      const venue =
        p.distanceTo(marina) < 6 ? 'Marina' : j === 'Last' && p.distanceTo(roof) < 6 ? 'Rooftop' : ''
      if (venue && Math.abs(speed) < 1) {
        this.phase = 'Parking'
        this.park += seconds
        if (this.park >= 1 - 1e-7) {
          if (j === 'Ride') return this.end('Harbor Ride', true, 150, kind)
          const onTop = venue === 'Rooftop'
          this.meet = onTop ? roof : marina
          this.party = 120
          this.end(
            venue + ' premiere',
            true,
            onTop ? 850 : 600,
            kind,
            venue,
            onTop ? 'Brushed' : 'Sea glass',
          )
        }
      } else {
        this.park = 0
        this.phase = j === 'Last' ? 'ChoiceOpen' : 'Dropoff'
      }
    }
  }
  targets() {
    if (this.gate) return [this.gate.p]
    if (this.job === 'Last') return [marina, roof]
    if (this.job === 'Ride') return [this.phase === 'Pickup' ? spots.Ride : marina]
    return [] as V[]
  }
  objective(th: boolean, driving: boolean) {
    if (!this.job) return ''
    const t = (a: string, b: string) => (th ? b : a)
    let line =
      this.job === 'Heat'
        ? t('Keep moving', 'ขับต่อไป')
        : this.job === 'Ride'
          ? t('Stop at Meridian Marina', 'จอดที่มารีนา')
          : t('Cross film mark', 'ผ่านจุดถ่ายทำ') + ' ' + (this.index + 1)
    if (this.job === 'Last')
      line = [
        t('Cross start heading north', 'ผ่านเส้นเริ่มไปทางเหนือ'),
        t('Pass the boulevard crew', 'ผ่านกองถ่ายริมทะเล'),
        t('Reach the bridge crew', 'ผ่านกองถ่ายที่สะพาน'),
        t('Park at Marina $600  /  Rooftop $850', 'จอดที่มารีนา $600 หรือดาดฟ้า $850'),
      ][this.index]
    if (this.job === 'Sprint')
      line = this.index
        ? this.index + '/5 · ' + this.time.toFixed(1) + ' s'
        : t('Cross the northbound stripe', 'ผ่านเส้นเริ่มไปทางเหนือ')
    if (this.phase === 'Pickup') line = t('Stop for the passenger', 'จอดรับผู้โดยสาร')
    if (this.phase === 'Parking')
      line = t('Hold still', 'จอดนิ่ง') + ' ' + Math.round(this.park * 100) + '%'
    if (!driving && !this.heat) line = t('F · Get in a vehicle', 'F · ขึ้นรถ')
    return (
      names[this.job] +
      '   ' +
      (this.phase === 'Armed' ? '' : Math.ceil(this.left) + ' s') +
      '<br>' +
      line
    )
  }
}
