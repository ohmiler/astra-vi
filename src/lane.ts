import { CubicBezierCurve3 } from 'three'
import { V, angle, clamp, heading, offset } from './math'

// Following a lane in metres keeps speed independent of bend radius and node spacing.
export class LanePath {
  approach: V
  end: V
  line: V
  arc: CubicBezierCurve3
  straight: number
  length: number
  turn: number
  trim: number
  ns: boolean
  constructor(
    public start: V,
    a: V,
    b: V,
    next: V,
    lane: number,
  ) {
    const incoming = b.clone().sub(a),
      outgoing = next.clone().sub(b)
    const dir = heading(incoming),
      out = heading(outgoing)
    this.ns = Math.abs(incoming.z) > Math.abs(incoming.x)
    this.turn = angle(out - dir)
    const cut = (this.trim = Math.min(10, 0.43 * incoming.length(), 0.43 * outgoing.length()))
    const da = incoming.normalize(),
      db = outgoing.normalize()
    const p = (this.approach = offset(b, dir, lane, 0).addScaledVector(da, -cut))
    const q = (this.end = offset(b, out, lane, 0).addScaledVector(db, cut))
    const delta = p.clone().sub(start)
    this.straight = delta.length()
    this.line = this.straight > 0.001 ? delta.normalize() : da
    const u = Math.abs(this.turn)
    const handle =
      u < 0.015
        ? (cut * 2) / 3
        : Math.max(
            0.25,
            (4 / 3) * Math.tan(u / 4) * (cut / Math.tan(u / 2) + Math.sign(this.turn) * lane),
          )
    this.arc = new CubicBezierCurve3(
      p,
      p.clone().addScaledVector(da, handle),
      q.clone().addScaledVector(db, -handle),
      q,
    )
    this.arc.arcLengthDivisions = 32
    this.length = this.straight + this.arc.getLength()
  }
  sample(distance: number, p: V, tangent: V) {
    if (distance < this.straight) {
      p.copy(this.start).addScaledVector(this.line, distance)
      tangent.copy(this.line)
    } else {
      const t = clamp((distance - this.straight) / (this.length - this.straight), 0, 1)
      this.arc.getPointAt(t, p)
      this.arc.getTangentAt(t, tangent)
    }
  }
}
