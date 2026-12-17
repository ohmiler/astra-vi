import * as T from 'three'
import { environment } from './procedural'
import { V, at, offset, ease, angle, clamp } from './math'
import { Input } from './input'
import { drivingHeight } from './cabin'
import { Player } from './player'
export class View {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(58, 1, 0.06, 1900)
  renderer: T.WebGLRenderer
  sun = new T.DirectionalLight(0xffd29a, 3.15)
  sky = new T.HemisphereLight(0xfff3f4, 0xb595a3, 1.73)
  look = -0.06
  pitch = 0.112
  wait = 0
  mode = 0
  portrait = false
  orbit = 0.24
  portraitPitch = 0
  rim = new T.PointLight(0xffc485, 0, 1.65, 1.6)
  cabin = false
  cabinYaw = 0
  cabinPitch = 0
  keyLight = new T.PointLight(0xffe1c8, 0, 3.2, 1.55)
  interior = false
  dist = 6
  fixed = false
  calm = false
  scale = 1
  focus = new V()
  fov = 58
  constructor(canvas: HTMLCanvasElement) {
    const r = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    }))
    this.scene.environment = environment()
    this.scene.environmentIntensity = 0.65
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    r.toneMapping = T.ACESFilmicToneMapping
    this.scene.background = new T.Color(0xffcbac)
    this.scene.fog = new T.FogExp2(0xffd5b9, 0.00117)
    this.scene.add(this.rim, this.keyLight, this.sun, this.sky, this.sun.target)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    Object.assign(this.sun.shadow.camera, {
      left: -33,
      right: 33,
      top: 33,
      bottom: -33,
      near: 1,
      far: 170,
    })
    this.sun.shadow.normalBias = 0.026
    this.sun.shadow.bias = -0.00014

    this.resize()
    window.addEventListener('resize', () => this.resize())
  }
  rear = new T.PerspectiveCamera(29, 3.56, 0.1, 430)
  rearTarget = new T.WebGLRenderTarget(640, 180)
  sideTargets = [new T.WebGLRenderTarget(320, 144), new T.WebGLRenderTarget(320, 144)]
  wing = new T.PerspectiveCamera(36, 320 / 144, 0.11, 320)
  rearTick = 0
  mirrorHost?: T.Mesh
  updateRear(mirror: T.Mesh, root: T.Group, height: number, sides: T.Mesh[]) {
    // Each mirror has a different eye point. Split updates across frames so the
    // scene is rendered at most once extra per frame after changing cars.
    const initial = this.mirrorHost !== mirror
    this.mirrorHost = mirror
    const surfaces = [mirror, ...sides],
      targets = [this.rearTarget, ...this.sideTargets]
    const r = this.renderer,
      shadow = r.shadowMap.autoUpdate,
      target = r.getRenderTarget()
    const next = this.rearTick++ % 4
    const active = next === 0 || next === 2 ? 0 : next === 1 ? 1 : 2
    for (const o of surfaces) o.visible = false
    r.shadowMap.autoUpdate = false
    try {
      for (let k = 0; k < 3; k++) {
        if (!initial && active !== k) continue
        const mat = surfaces[k].material as T.MeshBasicMaterial
        const tex = targets[k].texture
        if (mat.map !== tex) {
          mat.map = tex
          mat.color.set(0xfaf7f4)
          tex.repeat.x = -1
          tex.offset.x = 1
          mat.needsUpdate = true
        }
        const eye = k ? this.wing : this.rear
        if (!k)
          eye.position
            .copy(at(0, 2.32, 1.18 - height))
            .applyQuaternion(root.quaternion)
            .add(root.position)
        else sides[k - 1].getWorldPosition(eye.position)
        eye.quaternion.copy(root.quaternion)
        eye.rotateY(Math.PI + (k ? (k === 1 ? -0.285 : 0.285) : 0))
        eye.rotateX(k ? -0.108 : -0.064)
        r.setRenderTarget(targets[k])
        r.render(this.scene, eye)
      }
    } finally {
      r.setRenderTarget(target)
      r.shadowMap.autoUpdate = shadow
      for (const o of surfaces) o.visible = true
    }
  }
  resize() {
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35) * this.scale)
    this.renderer.setSize(innerWidth, innerHeight, false)
  }
  private ringOffset = 0
  private framing = at()
  beginStreet(p: Player, target: V) {
    this.ringOffset = 0
    this.framing.copy(p.pos).lerp(target, 0.5)
    this.framing.y += 1.02
  }
  street(p: Player, target: V, side: number, input: Input, t: number) {
    const cam = this.camera
    this.interior = this.portrait = this.cabin = false
    const delta = target.clone().sub(p.pos)
    const center = p.pos.clone().lerp(target, 0.5)
    center.y += 1.02
    const far = delta.length()
    const axis = Math.atan2(-delta.x, -delta.z)
    this.ringOffset = clamp(this.ringOffset - input.dx * 0.004, -1.13, 1.13)
    input.dx = input.dy = 0
    this.framing.lerp(center, 1 - Math.exp(-t * 13))
    this.focus.copy(this.framing)
    const spinRate = this.calm ? 3.5 : 5.8
    const preferred = axis + side * 1.19 + this.ringOffset
    const fov = this.fixed ? 54 : 45
    const range = Math.max(
      3.19,
      (far + 1.28) / (0.81 * Math.tan((fov * Math.PI) / 360) * 2 * cam.aspect),
    )
    const aim = (a: number) => offset(this.focus, a, 0, range, 0.814 + 0.096 * far)
    const room = (a: number) => p.phy.sight(this.focus, aim(a), p.body, 0.21)
    let best = preferred,
      space = room(best)
    if (space < range * 0.87) {
      let score = space
      for (const offset of [-0.48, 0.48, -0.96, 0.96, -1.65, 1.65, Math.PI]) {
        const a = preferred + offset
        const candidate = room(a) - Math.abs(offset) * 0.29 - Math.abs(angle(a - this.look)) * 0.17
        if (candidate > score) {
          best = a
          score = candidate
        }
      }
    }
    this.look += clamp(angle(best - this.look) * (1 - Math.exp(-spinRate * t)), -3.6 * t, 3.6 * t)
    const goal = aim(this.look)
    const actual = p.phy.sight(this.focus, goal, p.body, 0.186)
    this.dist = Math.min(actual, ease(this.dist, actual, 9, t))
    cam.position.copy(goal).sub(this.focus).setLength(this.dist).add(this.focus)
    cam.lookAt(this.focus)
    cam.fov = ease(cam.fov, fov, 9, t)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.sun.target.position.copy(this.focus)
    this.rim.position.copy(offset(this.focus, this.look, -0.56, -0.74, 0.87))
    this.keyLight.position.copy(offset(this.focus, this.look, 0.58, 1.11, 1.15))
    this.rim.intensity = 1.62
    this.keyLight.intensity = 2.25 + 2.3 * Number(this.sun.intensity < 1)
  }
  follow(p: Player, input: Input, alpha: number, t: number) {
    const c = p.car,
      cam = this.camera
    if (c || p.boarding || p.exiting || p.pace > 0.2) this.portrait = false
    if (!c) this.cabin = false
    this.interior = false
    this.rim.intensity = this.keyLight.intensity = 0
    if (this.portrait) {
      this.orbit = clamp(this.orbit - input.dx * 0.005, -2.84, 2.84)
      this.portraitPitch = clamp(this.portraitPitch + input.dy * 0.002, -0.36, 0.5)
      input.dx = input.dy = 0
      const center = this.focus.lerpVectors(p.prev, p.pos, alpha).clone()
      center.y += 1.556
      const aim = offset(center, p.yaw + this.orbit, 0, -1.14, 0.002 + this.portraitPitch)
      cam.position
        .copy(aim)
        .sub(center)
        .setLength(p.phy.sight(center, aim, p.body, 0.065))
        .add(center)
      this.keyLight.position.copy(offset(center, p.yaw + this.orbit, 0.68, -0.47, 0.39))
      this.keyLight.intensity = 1.55
      this.rim.position.copy(offset(center, p.yaw + this.orbit, -0.439, 0.215, 0.273))
      this.rim.intensity = 1.86
      cam.lookAt(center)
      cam.fov = 24.8
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
      this.sun.target.position.copy(this.focus)
      return
    }
    if (c && c.kind !== 'bike' && this.cabin && !input.key('KeyV')) {
      this.interior = true
      const lift = drivingHeight(c.kind),
        sx = c.kind === 'supercar' ? 1.065 : 1,
        sy = c.kind === 'supercar' ? 0.902 : 1
      if (input.drag) {
        this.cabinYaw = clamp(this.cabinYaw - input.dx * 0.003, -1.58, 1.28)
        this.cabinPitch = clamp(this.cabinPitch - input.dy * 0.003, -0.48, 0.42)
      } else {
        this.cabinYaw = ease(this.cabinYaw, 0, 6, t)
        this.cabinPitch = ease(this.cabinPitch, 0, 6, t)
      }
      input.dx = input.dy = 0
      this.focus.lerpVectors(c.prev, c.pos, alpha)
      const q = new T.Quaternion().slerpQuaternions(c.oldRot, c.rot, alpha)
      cam.position
        .copy(at(-0.383 * sx, 0.122, (1.092 + lift) * sy - c.cfg.height))
        .applyQuaternion(q)
        .add(this.focus)
      cam.quaternion
        .copy(q)
        .multiply(
          new T.Quaternion().setFromEuler(
            new T.Euler(this.cabinPitch - 0.205, this.cabinYaw, 0, 'YXZ'),
          ),
        )
      cam.fov = 78 + (this.fixed ? 0 : Math.min(5, Math.abs(c.speed) * 0.15))
      this.keyLight.position.copy(cam.position)
      this.keyLight.intensity = 0.38
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
      this.sun.target.position.copy(this.focus)
      return
    }
    if (input.dx || input.dy) {
      this.look -= input.dx * 0.004
      this.pitch = clamp(this.pitch + input.dy * 0.003, -0.33, 1)
      this.wait = 1.1
      input.dx = input.dy = 0
    }
    this.wait -= t
    if (c && this.wait <= 0 && !input.drag) {
      this.look += angle(c.yaw - this.look) * (1 - Math.exp(-t * 5))
      this.pitch = ease(this.pitch, 0.16, 3, t)
    }
    const a = this.look + (input.key('KeyV') ? Math.PI : 0),
      speed = Math.abs(c?.speed ?? 0)
    const pivot = this.focus.lerpVectors(c?.prev ?? p.prev, c?.pos ?? p.pos, alpha).clone()
    const blend = c ? 1 : p.seatBlend
    pivot.y += c ? 0.73 : 1.19 + 0.07 * blend
    const back = [3.32, 4.7, 2.25][this.mode] * (1 - blend) + [6.2, 8.3, 4.5][this.mode] * blend
    const desired = offset(
      pivot,
      a,
      1.05 * (1 - blend),
      back * Math.cos(this.pitch),
      back * Math.sin(this.pitch),
    )
    const max = p.phy.sight(
      pivot,
      desired,
      c?.body ?? (p.boarding && blend > 0 ? p.boarding.car.body : p.body),
      0.2,
      p.exiting?.car.body,
    )
    this.dist = Math.min(max, ease(this.dist, max, 6, t))
    cam.position.copy(desired).sub(pivot).setLength(this.dist).add(pivot)
    cam.lookAt(
      offset(pivot, a, 0.94 * (1 - blend), -speed * (this.calm ? 0.045 : 0.098), c ? -0.19 : -0.16),
    )
    cam.fov = ease(cam.fov, 58 + (this.fixed ? 0 : Math.min(this.calm ? 3 : 10, speed * 0.3)), 4, t)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.sun.target.position.copy(this.focus)
    this.sun.position.copy(this.focus).add(at(-51, 34, 31))
  }
}
