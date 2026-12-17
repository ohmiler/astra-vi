import * as T from 'three'
import { Car, Kind, specs } from './vehicle'
import { V, at, clamp } from './math'
import { View } from './render'
import { el, html } from './ui'
import { Wallet } from './save'
import { Activities } from './jobs'
import { Player } from './player'
import { automobile } from './actors'
import { Input } from './input'
import { icons } from './navigation'
import { roof, marina } from './roads'
export const vistas = [
  { name: 'South Stand', spot: at(15, 3), target: at(25, -19, 3.6) },
  { name: 'Arch View', spot: at(-67, -354), target: at(-64, -418, 28) },
  { name: 'Sail View', spot: at(-88, -489, 8.72), target: at(39, -540.9, 89) },
]
for (const [i, v] of vistas.entries()) icons.push([v.spot, '◉', 'Blue Hour ' + (i + 1)])
export const discoveries: [V, string][] = [
  [at(15, -20), 'Gannet Surf'],
  [marina, 'Yacht Club'],
  [roof, 'Skyline Club'],
  [at(-621, 197), 'Freight Studios'],
]
export class Photo {
  start = new V()
  old = new T.Quaternion()
  origin = new V()
  pitch = 0
  look = 0
  constructor(
    public view: View,
    public player: Player,
    public wallet: Wallet,
  ) {}
  begin() {
    const c = this.view.camera
    this.start.copy(c.position)
    this.old.copy(c.quaternion)
    this.origin.copy(this.start)
    const rot = new T.Euler().setFromQuaternion(c.quaternion, 'YXZ')
    this.pitch = rot.x
    this.look = rot.y
    html('overlay', '')
    el('hud').hidden = true
  }
  update(input: Input, t: number) {
    this.look -= input.dx * 0.004
    this.pitch = clamp(this.pitch - input.dy * 0.004, -1.46, 1.46)
    input.dx = input.dy = 0
    const { camera, scene, renderer } = this.view
    camera.rotation.set(this.pitch, this.look, 0, 'YXZ')
    const d = at(input.axis('KeyD', 'KeyA'), input.axis('KeyS', 'KeyW'), input.axis('KeyQ', 'KeyZ'))
      .applyQuaternion(camera.quaternion)
      .multiplyScalar(t * 3.6)
    const target = camera.position.clone().add(d)
    if (
      target.distanceTo(this.start) < 6 &&
      this.player.phy.sight(camera.position, target, this.player.car?.body ?? this.player.body, 0.11) >=
        d.length() - 0.001
    )
      camera.position.copy(target)
    renderer.render(scene, camera)
  }
  end() {
    this.view.camera.position.copy(this.start)
    this.view.camera.quaternion.copy(this.old)
  }
  capture() {
    const { camera, renderer, scene } = this.view
    renderer.render(scene, camera)
    const a = document.createElement('a')
    a.href = renderer.domElement.toDataURL('image/png')
    a.download = 'Solara Bay ' + Date.now() + '.png'
    a.click()
    const s = this.wallet.data
    for (const { name, target, spot } of vistas) {
      const uv = target.clone().project(camera)
      if (
        this.player.car ||
        this.player.pos.distanceTo(spot) > 9 ||
        Math.abs(uv.x) > 0.63 ||
        Math.abs(uv.y) > 0.68 ||
        Math.abs(uv.z) > 1
      )
        continue
      if (
        this.player.phy.sight(camera.position, target, this.player.body, 0.06) <
        target.distanceTo(camera.position) - 2
      )
        continue
      if (!s.visits.includes(name)) s.visits.push(name)
      const count = vistas.filter((v) => s.visits.includes(v.name)).length
      if (count === 3 && !s.unlocks.includes('Blue hour')) s.unlocks.push('Blue hour')
      this.wallet.store()
      return 'Blue Hour · ' + count + ' / 3'
    }
    return 'Photo saved'
  }
}
export class Showroom {
  scene = new T.Scene()
  cam = new T.PerspectiveCamera(39, 1, 0.1, 44)
  previews = new Map<Kind, ReturnType<typeof automobile>>()
  constructor(
    public view: View,
    public wallet: Wallet,
  ) {
    this.scene.environment = view.scene.environment
    this.scene.background = new T.Color(0x121c31)
    this.scene.add(new T.HemisphereLight(0xffffff, 0xaaaaaa, 2))
    const light = new T.DirectionalLight(0xffecbc, 3)
    light.position.set(2, 4, 1)
    this.scene.add(light)
  }
  open(spawn: (k: Kind, color: string) => boolean, close: () => void) {
    const s = this.wallet.data
    let kind = s.selected,
      color = s.paint
    const colors = [
      '#ffb300',
      '#ba2d43',
      '#fdf0c7',
      '#273441',
      ...(s.unlocks.includes('Sea glass') ? ['#25dcc2'] : []),
      ...(s.unlocks.includes('Blue hour') ? ['#6459ed'] : []),
    ]
    html(
      'overlay',
      '<section class="sheet shop"><h2>Bay Motor Works · $' +
        s.money +
        '</h2><div id="models"></div><p id="info"></p><div id="palette"></div><p id="error"></p><button id="buy"></button><button id="back">Cancel</button></section>',
    )
    const draw = () => {
      const c = specs[kind]
      html(
        'info',
        c.name +
          ' · ' +
          (s.owned.includes(kind) ? 'Owned' : '$' + c.price) +
          '<br>Power ' +
          c.power.toFixed(1) +
          ' · Braking ' +
          c.stop +
          ' · Steering ' +
          c.turn,
      )
      html('buy', s.owned.includes(kind) ? 'Select' : 'Buy & drive')
      if (!this.previews.has(kind)) this.previews.set(kind, automobile(kind, color))
      const m = this.previews.get(kind)!
      this.previews.forEach((v) => v.root.removeFromParent())
      m.paint.color.set(color)
      this.scene.add(m.root)
      this.cam.aspect = innerWidth / innerHeight
      this.cam.position.set(-4.36, 2.22, 5.5)
      this.cam.lookAt(0, 0, 0)
      this.cam.setViewOffset(innerWidth, innerHeight, innerWidth * 0.184, 0, innerWidth, innerHeight)
      this.view.renderer.render(this.scene, this.cam)
    }
    for (const id of Object.keys(specs) as Kind[]) {
      const b = document.createElement('button')
      b.textContent = specs[id].name
      b.onclick = () => {
        kind = id
        draw()
      }
      el('models').append(b)
    }
    for (const paint of colors) {
      const b = document.createElement('button')
      b.style.background = paint
      b.title = paint
      b.onclick = () => {
        color = paint
        draw()
      }
      el('palette').append(b)
    }
    draw()
    el('back').onclick = close
    el('buy').onclick = () => {
      if (!s.owned.includes(kind) && s.money < specs[kind].price) {
        html('error', 'Insufficient funds')
        return
      }
      if (!spawn(kind, color)) {
        html('error', 'Bay obstructed · clear a space')
        return
      }
      this.wallet.buy(kind, color)
      close()
    }
  }
}
export class Ghost {
  mesh?: T.Group
  kind?: Kind
  constructor(public scene: T.Scene) {}
  update(c: Car | undefined, j: Activities) {
    if (this.mesh) this.mesh.visible = false
    if (!c || j.job !== 'Sprint' || !j.wallet.data.settings.ghost) return
    const data = j.wallet.data.ghosts['Breakwater Sprint' + c.kind],
      i = Math.floor(j.time * 10)
    if (!data?.[i]) return
    if (!this.mesh || this.kind !== c.kind) {
      this.mesh?.removeFromParent()
      this.mesh = automobile(c.kind, '#45d6fa').root
      this.kind = c.kind
      const m = new T.MeshBasicMaterial({
        color: 0x60d6ff,
        transparent: true,
        opacity: 0.17,
        depthWrite: false,
      })
      this.mesh.traverse((o) => {
        if (o instanceof T.Mesh) o.material = m
      })
      this.scene.add(this.mesh)
    }
    const [, x, y, z, a] = data[i]
    this.mesh.visible = true
    this.mesh.position.set(x, y, z)
    this.mesh.rotation.y = a
  }
}
