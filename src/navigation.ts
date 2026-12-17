import * as T from 'three'
import { V, at, heading } from './math'
import { Activities, spots } from './jobs'
import { route, nearest, marina, roof, district, plots, roads } from './roads'
import { box, group, cyl, link, label, dark } from './art'

export const icons: [V, string, string][] = [
  [spots.Last, 'L', 'Last Light'],
  [spots.Garage, 'G', 'Garage'],
  [spots.Workshop, 'G', 'Garage'],
  [spots.Sprint, 'S', 'Breakwater Sprint'],
  [spots.After, 'A', 'After Hours'],
  [spots.Ride, 'R', 'Harbor Ride'],
  [marina, 'M', 'Marina'],
  [roof, '★', 'Rooftop'],
]
export class Navigation {
  pin?: V
  routes: V[][] = []
  refresh = 0
  markers: T.Group[] = []
  stripe = new T.Group()
  constructor(
    scene: T.Scene,
    public jobs: Activities,
  ) {
    const blue = new T.MeshBasicMaterial({ color: 0x00abff, toneMapped: false }),
      white = new T.MeshBasicMaterial({ color: 0xffffff })
    scene.add(this.stripe)
    for (let i = 0; i < 20; i++)
      box(this.stripe, i % 2 ? white : blue, (i - 9.5) * 0.74, 0, 0, 0.74, 0.025, 0.64)
    for (const side of [-1, 1]) {
      box(this.stripe, blue, side * 7, 1.52, 0, 0.133, 3, 0.156)
      box(this.stripe, white, side * 7, 2.9, 0, 0.15, 0.21, 0.17)
    }
    for (let i = 0; i < 2; i++) {
      const m = group(scene)
      this.markers.push(m)
      const ring = new T.Mesh(new T.RingGeometry(5.46, 5.84, 48), blue)
      ring.rotation.x = -Math.PI / 2
      m.add(ring)
      const cone = new T.Mesh(new T.ConeGeometry(0.73, 1.2, 4), blue)
      cone.rotation.x = Math.PI
      cone.position.y = 3.1
      m.add(cone)
    }
    for (const [x, z] of [
      [-8.9, -94],
      [-54, -210],
    ]) {
      const g = group(scene, x, 0, z)
      cyl(g, dark, 0, 3, z === -94 ? 0 : -2, 0.21, 6)
      link(g, dark, at(0, 0, 4), at(5, 0, 6.5), 0.26)
      box(g, dark, 5, 6.5, 0, 1, 0.74, 0.77)
      label(g, 'UNIT  02', 0, 2, 0.4, 2.17, 0.6, '#aa342b')
    }
  }
  update(p: V, time: number) {
    const targets = this.jobs.targets(),
      gate = this.jobs.gate
    this.stripe.visible = !!gate
    if (gate) {
      this.stripe.position.copy(gate.p)
      this.stripe.position.y += 0.15
      this.stripe.rotation.y = heading(gate.n)
    }
    const dest = this.pin ? [this.pin] : targets
    if (this.pin && this.pin.distanceTo(p) < 7) this.pin = undefined
    if (time > this.refresh) {
      this.refresh = time + 0.26
      this.routes = dest.map((t) => route(p, t))
    }
    this.markers.forEach((m, i) => {
      const q = targets[i] ?? (!i ? this.pin : undefined)
      m.visible = !!q
      if (q) {
        m.position.copy(q)
        m.position.y += 0.09
        m.children[0].visible = !gate
        m.children[1].position.y = 3.4 + Math.sin(time * 3) * 0.22
      }
    })
  }
  draw(canvas: HTMLCanvasElement, p: V, yaw: number, full = false) {
    const ctx = canvas.getContext('2d')!,
      s = canvas.width,
      k = full ? 1 : s / 245,
      center = full ? at(-451, -158) : p,
      h = canvas.height
    ctx.clearRect(0, 0, s, h)
    ctx.fillStyle = '#15516bed'
    ctx.fillRect(0, 0, s, h)
    ctx.save()
    ctx.translate(s / 2, h / 2)
    ctx.scale(k, k)
    ctx.translate(-center.x, -center.z)
    ctx.fillStyle = '#20283bf7'
    for (const [x, x2, z, z2] of plots) ctx.fillRect(x, z, x2 - x, z2 - z)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    function line(path: V[], ink: string, w: number) {
      ctx.strokeStyle = ink
      ctx.lineWidth = w
      ctx.beginPath()
      path.forEach((o) => ctx.lineTo(o.x, o.z))
      ctx.stroke()
    }
    for (const r of roads) line([r.a, r.b], r.raised ? '#97aaba' : '#626f85', r.w * 0.59)
    this.routes.forEach((r) => line(r, '#00abff', full ? 6 : 3.4))
    if (full)
      for (const [x, z] of [
        [-103, 146],
        [-480, -530],
        [-777, 55],
        [-167, -258],
      ]) {
        const v = at(x, z)
        ctx.font = 'bold italic 29px Georgia'
        ctx.fillStyle = 'white'
        ctx.fillText(district(v), x - 55, z)
      }
    ctx.textAlign = 'center'
    const dot = (v: V, text: string, fill: string) => {
      const r = full ? 15 : 7.7
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.arc(v.x, v.z, r, 0, 7)
      ctx.fill()
      ctx.fillStyle = '#131b2b'
      ctx.font = 'bold ' + r * 1.38 + 'px Arial'
      ctx.fillText(text, v.x, v.z + r * 0.44)
    }
    for (const [v, txt] of icons) dot(v, txt, txt === 'L' ? '#ffd261' : '#76f1dc')
    if (this.pin) dot(this.pin, '+', '#00abff')
    ctx.translate(p.x, p.z)
    ctx.rotate(-yaw)
    ctx.scale((full ? 1.4 : 1) / k, (full ? 1.4 : 1) / k)
    ctx.fillStyle = 'white'
    ctx.strokeStyle = '#0c1929'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(0, -24)
    ctx.lineTo(16, 17)
    ctx.lineTo(0, 10)
    ctx.lineTo(-16, 17)
    ctx.closePath()
    ctx.stroke()
    ctx.fill()
    ctx.restore()
    ctx.font = 'bold 29px Arial'
    ctx.textAlign = 'center'
    ctx.fillStyle = 'white'
    ctx.fillText('N', s / 2, 39)
    if (full)
      canvas.onclick = (e) => {
        const rect = canvas.getBoundingClientRect(),
          q = at(
            ((e.clientX - rect.left) * s) / rect.width - s / 2 + center.x,
            ((e.clientY - rect.top) * h) / rect.height - h / 2 + center.z,
          )
        const place = icons
          .filter((i) => i[0].distanceTo(q) < 22)
          .sort((a, b) => a[0].distanceTo(q) - b[0].distanceTo(q))[0]
        this.pin = place ? place[0] : nearest(q).point
        this.routes = [route(p, this.pin)]
        this.draw(canvas, p, yaw, true)
      }
  }
}
