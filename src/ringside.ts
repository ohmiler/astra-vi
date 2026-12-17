import * as T from 'three'
import { pose } from './fightPose'
import { at, clamp, ease, random, V } from './math'
import { smooth, Gait } from './gait'
import { person } from './citizens'
import { canvasTexture, cyl, group, box, shape, link, label, batch, shade } from './art'
import { roster, type Bout } from './boxing'
import type { createRae } from './character'
import type { View } from './render'

type Model = ReturnType<typeof createRae> | ReturnType<typeof person>

function equipment(model: Model, color: number) {
  const leather = new T.MeshStandardMaterial({ color, roughness: 0.36 })
  const gloves = model.limbs.map(({ hand }, i) => {
    const s = i ? 1 : -1
    const glove = group(hand)
    const shell = new T.SphereGeometry(0.5, 26, 18)
    shape(glove, shell, leather, s * 0.014, -0.076, 0.003, 0.139, 0.179, 0.166)
    shape(glove, shell, leather, s * 0.005, -0.116, 0.002, 0.156, 0.126, 0.157)
    shape(glove, shell, 0x202436, -s * 0.039, -0.073, 0.001, 0.081, 0.099, 0.109)
    shape(glove, shell, leather, -s * 0.049, -0.064, -0.045, 0.069, 0.127, 0.075).rotation.x = 0.46
    cyl(glove, 0x202235, 0, 0.018, 0, 0.126, 0.089, 0.13)
    for (const y of [-0.02, 0.057]) cyl(glove, 0xffedce, 0, y, 0, 0.129, 0.008, 0.133)
    cyl(glove, leather, 0, 0.021, 0, 0.13, 0.048, 0.136)
    for (let j = 0; j < 3; j++)
      box(glove, 0xffecd7, s * 0.065, 0.021, (j - 1) * 0.015, 0.004, 0.026, 0.007).rotation.x = 0.4
    return glove
  })
  return (active: boolean) =>
    gloves.forEach((g, i) => {
      g.visible = active
      for (const part of model.limbs[i].hand.children) if (part !== g) part.visible = !active
    })
}

function deck() {
  const map = canvasTexture(1536, 1152, (c) => {
    c.fillStyle = '#204155'
    c.fillRect(0, 0, 1536, 1152)
    c.translate(768, 576)
    for (const s of [-1, 1]) {
      c.fillStyle = s < 0 ? '#23b7b3' : '#da624b'
      c.fillRect(s * 677 - 90, -576, 180, 1152)
      c.fillRect(s * 563 - 9, -576, 18, 1152)
      for (let i = 0; i < 8; i++) {
        c.fillStyle = '#d1e6da66'
        c.fillRect(s * 493 - 16, i * 125 - 437, 32, 6)
      }
    }
    c.strokeStyle = '#e6dfc5'
    for (const r of [296, 308, 497]) {
      c.beginPath()
      c.lineWidth = r === 296 ? 8 : 3
      c.arc(0, 0, r, 0, Math.PI * 2)
      c.stroke()
    }
    c.textAlign = 'center'
    c.fillStyle = '#fbe0b3'
    c.font = 'italic 900 132px Arial'
    c.fillText('TIDE', 0, 59)
    c.font = 'bold 38px Arial'
    c.fillText('S O L A R A', 0, 139)
    c.save()
    c.beginPath()
    c.arc(0, -42, 149, 0, Math.PI * 2)
    c.clip()
    for (let i = 0; i < 7; i++) {
      c.fillStyle = i < 3 ? '#f8c16c' : '#f88358'
      c.fillRect(-165, -201 + i * 24, 330, 20 - i)
    }
    c.restore()
    const rng = random(888)
    for (let i = 0; i < 36000; i++) {
      c.fillStyle = i % 2 ? '#f9ddd610' : '#05182916'
      c.fillRect(rng() * 1536 - 768, rng() * 1152 - 576, rng() * 12, 1.8)
    }
    for (let i = -4; i <= 4; i++) {
      c.fillStyle = '#05182938'
      c.fillRect(i * 166, -576, 2, 1152)
      c.fillRect(-768, i * 166, 1536, 2)
    }
  })
  const g = new T.Group()
  const floor = shape(
    g,
    new T.PlaneGeometry(7.6, 5.7),
    new T.MeshStandardMaterial({ map, roughness: 0.88 }),
  )
  floor.rotation.x = -Math.PI / 2
  const frame = new T.Group()
  box(frame, 0x192639, 0, -0.13, 0, 7.6, 0.258, 5.7)
  for (const s of [-1, 1]) {
    const accent = s < 0 ? 0x14acaa : 0xe7553f
    for (const z of [-2.63, 2.63]) {
      cyl(frame, 0x162136, s * 3.61, 0.686, z, 0.11, 1.42)
      cyl(frame, accent, s * 3.61, 1.37, z, 0.174, 0.22)
      box(frame, accent, s * 3.5, 0.836, z, 0.208, 0.94, 0.239)
      for (const dy of [-0.369, 0.37])
        box(frame, 0xffe6be, s * 3.5, 0.836 + dy, z, 0.211, 0.019, 0.245)
    }
    for (const h of [0.39, 0.78, 1.17]) {
      link(frame, accent, at(s * 3.51, -2.63, h), at(s * 3.51, 2.63, h), 0.042)
      link(frame, h === 0.78 ? 0xe8c599 : 0xfff6e2, at(s * 3.49, -2.63, h), at(0, -2.63, h), 0.04)
    }
    for (let j = 0; j < 4; j++) {
      const x = s * (j + 0.5) * 0.82
      cyl(frame, 0x263e4a, x, 0.785, -2.63, 0.035, 0.826)
    }
    const x = s * 4.27
    cyl(frame, 0x313745, x, 1.48, -3.27, 0.061, 3.4)
    box(frame, 0x183141, x, 2.2, -3.27, 0.76, 1.93, 0.035)
    for (let j = 0; j < 4; j++)
      box(frame, accent, x, 1.6 + j * 0.12, -3.24, 0.61, 0.068, 0.017).rotation.z = 0.18
    label(g, 'TIDE', x, 2.53, -3.23, 0.71, 0.313, '', '#ffe3b2', 0, 'italic bold')
    label(g, 'SOLARA', x, 2.23, -3.23, 0.68, 0.154, '', '#fff5dd')
  }
  batch(frame, g)
  return g
}

export class Ringside {
  stage = deck()
  gear: ReturnType<typeof equipment>
  rivals = new Map<number, ReturnType<typeof person>>()
  gait = new Gait()
  crowd = [1, 3, 0, 5, 4, 2].map((id, j) => {
    const m = person(
      false,
      [0x32755d, 0xee8d64, 0xf3d6a5, 0x285684, 0xc34446, 0x267876][j],
      0x383d58,
      j % 2 ? 0xb87c55 : 0xe19e6e,
      id,
    )
    const x = [-3.17, -2.56, -1.77, 1.72, 2.49, 3.15][j]
    m.root.position.set(x, -0.26, -3.29 - 0.3 * (j % 2))
    m.root.rotation.y = Math.PI - 0.37 * Math.sign(x)
    return m
  })
  // Small grains of spray use a fixed pool and follow the simulation clock.
  private spray = new T.InstancedMesh(
    new T.SphereGeometry(1, 5, 4),
    new T.MeshBasicMaterial({ color: 0xffedcd, transparent: true, opacity: 0.78 }),
    18,
  )
  private fov = 58
  private pan = new V()
  private azimuth = 0
  private fill = new T.HemisphereLight(0xffece3, 0x96b8cc, 0.54)
  private kick = new T.PointLight(0xffbc7b, 10, 7.2, 1.5)
  private range = 3.72
  private hidden: T.Object3D[] = []
  constructor(
    private view: View,
    private hero: ReturnType<typeof createRae>,
  ) {
    this.kick.position.set(-1.78, 3.42, 1.24)
    this.spray.frustumCulled = false
    this.stage.add(this.kick, this.fill, this.spray)
    this.stage.position.set(23, 0.22, 7)
    this.stage.rotation.y = 0.19
    this.gear = equipment(hero, 0x099cae)
    for (const p of this.crowd) this.stage.add(p.root)
    for (const s of [-1, 1]) shade(this.stage, s * 1.9, 0.006, -2.47, 3, 0.23, 0.27)
  }
  enter(vehicles: T.Object3D[]) {
    const { view, hero, stage } = this
    this.fov = view.camera.fov
    view.portrait = false
    this.hidden = vehicles.filter((o) => o.visible && o.position.distanceTo(stage.position) < 7)
    for (const o of this.hidden) o.visible = false
    stage.add(hero.root)
    view.scene.add(stage)
    this.gear(true)
  }
  choose(i: number) {
    if (!this.rivals.has(i)) {
      const { top, pants, skin, id, name } = roster[i]
      const rival = person(false, top, pants, skin, id)
      rival.root.name = name
      equipment(rival, 0xdc3725)(true)
      this.stage.add(rival.root)
      this.rivals.set(i, rival)
    }
    this.rivals.forEach((m, k) => (m.root.visible = k === i))
    this.pan.set(0, 0.91, 0)
    this.azimuth = 0
    this.range = 4.47
  }
  leave() {
    const { view, hero } = this
    this.gear(false)
    for (const { leg, ankle } of hero.limbs) {
      leg.rotation.order = 'XYZ'
      ankle.rotation.set(0, 0, 0)
    }
    for (const o of this.hidden) o.visible = true
    view.scene.add(hero.root)
    view.scene.remove(this.stage)
    view.camera.fov = this.fov
  }
  render(b: Bout, t: number, delta: number, preview: boolean) {
    const { hero, view, stage } = this,
      { camera } = view
    const other = this.rivals.get(b.level)!
    const finish = smooth(b.finishTicks / 39)
    hero.root.scale.setScalar(1)
    hero.head.visible = true
    hero.animate(t, this.gait, 0, 0, false, 0, true)
    other.animate(t + 0.8, 0, 0)
    pose(hero, b.hero, b.rival, t, finish)
    pose(other, b.rival, b.hero, t, finish)
    const react = [b.hero, b.rival].find((p) => p.state === 'hurt' || p.state === 'broken')
    this.spray.visible = !!react && react.age < 13 && !b.outcome
    if (react && this.spray.visible) {
      const k = (react.age + 1) / 14
      const transform = new T.Object3D()
      this.spray.material.opacity = (1 - k) * 0.85
      for (let i = 0; i < this.spray.count; i++) {
        const r = 0.082 + 0.24 * k * (0.6 + 0.4 * Math.sin(i * 4.7))
        transform.position.set(
          react.x + react.direction * (0.156 - 0.18 * k),
          1.386 + r * Math.cos(i * 5.1) + 0.153 * k - 0.14 * k * k,
          react.z + r * Math.sin(i * 5.1),
        )
        transform.scale.setScalar(0.003 + (i % 5) * 0.00073)
        transform.updateMatrix()
        this.spray.setMatrixAt(i, transform.matrix)
      }
      this.spray.instanceMatrix.needsUpdate = true
    }
    this.crowd.forEach((p, i) => {
      const cheer = Math.max(finish, Math.sin(t * 2 + i) * 0.48, 0)
      p.animate(t, 0, 0, false, false, 0.29 * Math.sign(p.root.position.x), true)
      for (const arm of p.limbs) {
        arm.arm.rotation.x += cheer * (i % 2 ? 2.53 : 0.64)
        arm.elbow.rotation.x += 0.71 * (1 - cheer)
      }
    })
    const mx = (b.hero.x + b.rival.x) * 0.5,
      mz = (b.hero.z + b.rival.z) * 0.5
    const spreadX = Math.abs(b.hero.x - b.rival.x),
      spreadZ = Math.abs(b.hero.z - b.rival.z)
    const fov = 40,
      half = Math.tan((fov * Math.PI) / 360)
    const dist = Math.max(3.75, (spreadX + 1.16) / (1.76 * half * camera.aspect)) + spreadZ * 0.57
    const speed = view.calm ? 6 : 11
    this.range = ease(this.range, preview ? Math.max(dist, 4.47) : dist, speed, delta)
    this.pan.x = ease(this.pan.x, mx, speed, delta)
    this.pan.z = ease(this.pan.z, mz, speed, delta)
    this.pan.y = ease(this.pan.y, preview ? 0.755 : 0.9, speed, delta)
    const tilt =
      clamp((b.hero.z - b.rival.z) * 0.72, -0.86, 0.86) * clamp((b.rival.x - b.hero.x) * 3, -1, 1)
    this.azimuth = ease(this.azimuth, tilt, view.calm ? 4 : 8, delta)
    const drift = (view.calm ? 0 : 0.074 * Math.cos(t * 0.51)) + this.azimuth
    const height = 0.76 + spreadZ * 0.36 + (preview ? 0.18 : 0) + clamp(1 - spreadX, 0, 1) * 1.58
    const eye = at(Math.sin(drift) * this.range, Math.cos(drift) * this.range, height).add(this.pan)
    view.focus.copy(stage.localToWorld(this.pan.clone()))
    camera.position.copy(stage.localToWorld(eye))
    camera.lookAt(view.focus)
    camera.fov = fov
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    view.sun.target.position.copy(view.focus)
    view.keyLight.position.copy(stage.localToWorld(at(mx, mz + 1.04, 2.18)))
    view.keyLight.intensity = 3.44
    const night = clamp(1 - view.sun.intensity * 0.3, 0, 1)
    this.kick.intensity = 2.6 + night * 14
    this.fill.intensity = 0.23 + night * 0.56
    view.rim.position.copy(stage.localToWorld(at(mx, mz - 0.57, 1.84)))
    view.rim.intensity = 3.33
  }
}
