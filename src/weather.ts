import * as T from 'three'
import { at, V, clamp, ease, random } from './math'
import { header, uniforms as u } from './materials'
import { View } from './render'
import { Save } from './save'
import { glow } from './districts'
import { Car } from './vehicle'
const finish = `
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
const v = `varying vec3 worldV;
void main(){
 vec4 p=modelMatrix*vec4(position,1.);worldV=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
}`
const sky =
  header +
  `
uniform float sunset;
void main(){
 vec3 d=normalize(worldV-cameraPosition);
 float y=clamp(d.y,0.,1.);
 float a=max(0.,dot(sunDir,d));
 vec3 col=mix(horizon,skyColor,pow(smoothstep(-.013,.5,y),.53));
 vec2 uv=d.xz/(y+.135)*.71+vec2(clockT*.003,0.);
 vec2 drift=vec2(fbm(uv*.76),fbm(uv+26.));
 vec2 q=uv+drift*.63;
 float field=fbm(q*1.71)*.72+fbm(q*5.2)*.2+fbm(q*17.)*.08;
 float light=fbm((q-.029)*1.71);
 float cloud=smoothstep(.417,.678,field+.22*rain);
 vec3 clear=mix(skyColor*.89,horizon,.94*exp(-y*6.2));
 vec3 edge=mix(vec3(1.28,1.18,1.11),vec3(1.79,.812,.412),sunset);
 vec3 core=mix(vec3(.52,.61,.79),vec3(.48,.28,.32),sunset);
 vec3 vapor=mix(core,edge,clamp(1.03-light*.8+(field-light)*4.4,0.,1.));
 vec3 detailed=mix(clear,vapor,cloud);
 detailed=mix(detailed,vec3(.28,.33,.41)*(.59+light),rain*.93);
 detailed=mix(vec3(.028,.045,.1)*(.15+.66*cloud),detailed,day);
 col=mix(col,detailed,smoothstep(0.,.115,y));
 col+=vec3(1.,.51,.195)*(1.15*pow(a,10.)+3.*pow(a,240.)+9.*smoothstep(.99945,.99962,a))*day*(1.-rain);
 col+=step(.998,hash(floor(d.xz/(.15+y)*460.)))*smoothstep(.09,.55,y)*(1.-day)*.71;
 gl_FragColor=vec4(col,1.);
` +
  finish
const sea =
  header +
  `
void main(){
 vec2 p=worldV.xz;
 float d=distance(worldV,cameraPosition);
 float foam=1.-smoothstep(.0,2.1,abs(p.x-39.-1.48*sin(p.y*.3+clockT*1.8)));
 foam*=step(-149.,p.y)*step(p.y,305.);
 float wave=fbm(p*vec2(.56,2.37)+clockT*.44);
 vec3 color=mix(vec3(.023,.67,.64),vec3(.018,.215,.32),smoothstep(18.,197.,d))*(.052+.94*day)*(.81+wave*.42);
 if(mirrorOn>.5){
 vec4 uv=mirrorVP*vec4(worldV,1.);
 vec2 coord=clamp(uv.xy/uv.w*.5+.5+vec2((wave-.5)*.031,(wave-.5)*.086),.001,.999);
 color=mix(color,texture2D(reflection,coord).rgb,.29+smoothstep(45.,300.,d)*.24);
 }
 color+=vec3(.89,.97,1.)*(foam*smoothstep(.22,.62,wave)+smoothstep(.74,.92,wave)*.37)*(.091+day*.85);
 color=mix(color,horizon,smoothstep(93.,920.,d)*.87);
 gl_FragColor=vec4(color,1.);
` +
  finish
const rng = random(722)
export class Weather {
  rain = 0
  wet = 0.95
  cloud = 0
  night = 0
  forced = ''
  shelter = false
  preset = ''
  sky: T.Mesh
  sea: T.Mesh
  mirror = new T.PerspectiveCamera()
  target = new T.WebGLRenderTarget(640, 360, { type: T.HalfFloatType })
  drops: T.LineSegments
  spray: T.Points
  tick = 0
  lamp: T.SpotLight
  sign: T.PointLight
  club: T.PointLight
  constructor(public view: View) {
    const scene = view.scene
    this.sky = new T.Mesh(
      new T.SphereGeometry(1440, 48, 24),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        vertexShader: v,
        fragmentShader: sky,
        uniforms: u,
      }),
    )
    this.sky.renderOrder = -9
    scene.add(this.sky)
    this.sea = new T.Mesh(
      new T.PlaneGeometry(2980, 2980),
      new T.ShaderMaterial({ vertexShader: v, fragmentShader: sea, uniforms: u }),
    )
    this.sea.rotation.x = -Math.PI / 2
    this.sea.position.y = -0.154
    scene.add(this.sea)
    const geo = new T.BufferGeometry(),
      pos = []
    for (let i = 0; i < 2400; i++) {
      const x = rng() * 43 - 21,
        y = rng() * 17,
        z = rng() * 43 - 21
      pos.push(x, y, z, x + 0.055, y - 0.43, z)
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    this.drops = new T.LineSegments(
      geo,
      new T.LineBasicMaterial({ color: 0xcee6ff, transparent: true, opacity: 0.42, depthWrite: false }),
    )
    scene.add(this.drops)
    this.spray = new T.Points(
      new T.BufferGeometry().setAttribute(
        'position',
        new T.Float32BufferAttribute(new Float32Array(360), 3),
      ),
      new T.PointsMaterial({
        color: 0xc9e2f8,
        transparent: true,
        opacity: 0.27,
        size: 0.047,
        depthWrite: false,
      }),
    )
    scene.add(this.spray)
    this.lamp = new T.SpotLight(0xfff5cf, 0, 46, 0.48, 0.65, 1.3)
    scene.add(this.lamp, this.lamp.target)
    this.club = new T.PointLight(0xff518a, 0, 26, 1.3)
    this.club.position.set(-116, 11.43, -476)
    scene.add(this.club)
    this.sign = new T.PointLight(0xff465c, 0, 17, 1.4)
    this.sign.position.set(-13, 4, -12)
    scene.add(this.sign)
  }
  climate(hour: number, time: number, t: number, settings: Save['settings'], car?: Car) {
    const { scene, renderer, camera, sun, sky, focus } = this.view
    if (this.preset !== settings.quality) {
      this.preset = settings.quality
      const hi = this.preset === 'High',
        low = this.preset === 'Low'
      this.view.scale = low ? 0.69 : 1
      this.view.resize()
      this.target.setSize(hi ? 1100 : 606, hi ? 620 : 342)
      sun.shadow.mapSize.setScalar(hi ? 3072 : low ? 1024 : 2048)
      sun.shadow.map?.dispose()
      sun.shadow.map = null
    }
    this.view.fixed = settings.fixed
    this.view.calm = settings.calm
    const phase = time % 220
    const rain = this.forced
      ? Number(this.forced === 'rain')
      : clamp(Math.min((phase - 92) / 8, (133 - phase) / 8), 0, 1)
    this.cloud = this.forced ? rain : clamp(Math.min((phase - 62) / 26, (159 - phase) / 32), 0, 1)
    this.rain = rain
    this.wet = clamp(this.wet + t * (rain * 0.16 - 0.009), 0, 1)
    if (this.forced === 'clear') this.wet = 0
    const angle = ((hour - 6.4) * Math.PI) / 12,
      height = Math.sin(angle),
      day = clamp((height + 0.265) * 3.15, 0, 1),
      warm = clamp(1.22 - Math.abs(height) * 3.7, 0, 1)
    const sunV = at(Math.cos(angle) * 0.178, -0.91, Math.max(0.19, height + 0.16)).normalize()
    this.night = 1 - day
    glow.value = this.night
    u.sunDir.value.copy(sunV)
    u.day.value = day
    u.sunset.value = warm

    u.wet.value = this.wet
    u.clockT.value = time
    u.rain.value = rain
    u.skyColor.value
      .set(0x070e26)
      .lerp(new T.Color(0x489ad9).lerp(new T.Color(0x40649e), warm), day)
      .lerp(new T.Color(0x506275).multiplyScalar(0.1 + day * 0.7), this.cloud * 0.87)
    const horizon = u.horizon.value
      .set(0x2d3157)
      .lerp(new T.Color(0xbceeff).lerp(new T.Color(0xffbd87), warm), day)
      .lerp(new T.Color(0x9bb1b8).multiplyScalar(0.1 + day * 0.84), this.cloud * 0.77)
    this.sky.position.copy(camera.position)
    const fog = scene.fog as T.FogExp2
    fog.color.copy(horizon)
    fog.density = 0.00114 + rain * 0.002
    scene.environmentIntensity = (0.046 + 0.319 * day) * (1 - 0.43 * this.cloud)
    sun.color.set(0xfff4d7).lerp(new T.Color(0xffb169), warm)
    sun.intensity = 0.024 + day * 4.04 * (1 - this.cloud * 0.961)
    sun.position.copy(focus).addScaledVector(sunV, 72)
    sky.color.set(0xc3d9ff)
    sky.groundColor.set(0xb59c97)
    sky.intensity = 0.325 + day * 0.73
    this.club.intensity = this.night * 106
    this.sign.intensity = 4 + this.night * 56
    this.lamp.intensity = car ? this.night * 125 : 0
    if (car) {
      this.lamp.position.copy(at(0, -2.14, 0.29).applyQuaternion(car.rot).add(car.pos))
      this.lamp.target.position.copy(at(0, -17, -0.72).applyQuaternion(car.rot).add(car.pos))
    }
    this.shelter =
      (focus.x < -10.5 && focus.x > -16.4 && focus.z > -2.71 && focus.z < 4) ||
      (focus.y < 6 && focus.x < -80 && focus.x > -129 && focus.z < -466 && focus.z > -503) ||
      [
        [-58, -17],
        [-515, 61],
      ].some(([x, z]) => Math.abs(focus.x - x) < 9 && Math.abs(focus.z - z) < 8)
    renderer.toneMappingExposure = ease(renderer.toneMappingExposure, this.shelter ? 1.09 : 0.92, 2, t)
    this.drops.visible = rain > 0.01 && !this.shelter
    if (this.drops.visible) {
      this.drops.position.copy(focus)
      const attr = this.drops.geometry.getAttribute('position')
      const count = Math.floor(rain * (this.preset === 'Low' ? 640 : 2400)) * 2
      this.drops.geometry.setDrawRange(0, count)
      for (let i = 0; i < count; i += 2) {
        const y = (attr.getY(i) + 17 - 19 * t) % 17
        attr.setY(i, y)
        attr.setY(i + 1, y - 0.441)
      }
      attr.needsUpdate = true
    }
    this.spray.visible = !!car && car.contacts > 0 && Math.abs(car.speed) > 6 && this.wet > 0.14
    if (car && this.spray.visible) {
      this.spray.position.copy(car.pos)
      this.spray.quaternion.copy(car.rot)
      const attr = this.spray.geometry.getAttribute('position')
      for (let i = 0; i < attr.count; i++) {
        const k = rng()
        attr.setXYZ(
          i,
          (i % 2 ? 1 : -1) * (car.cfg.track + rng() * 0.26),
          -car.cfg.height + 0.12 + k * rng() * 0.5,
          car.cfg.axle + k * 2.7,
        )
      }
      attr.needsUpdate = true
    }
  }
  reflect() {
    const { scene, renderer, camera } = this.view
    if (this.preset === 'Low') {
      u.mirrorOn.value = 0
      return
    }
    if (this.preset !== 'High' && this.tick++ % 3 !== 0) return
    const m = this.mirror
    m.copy(camera)
    m.position.y *= -1
    const d = camera.getWorldDirection(new V())
    d.y *= -1
    m.up.set(0, -1, 0)
    m.lookAt(d.add(m.position))
    m.updateMatrixWorld()
    u.mirrorVP.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse)
    u.mirrorOn.value = 0
    u.reflection.value = null
    const old = renderer.shadowMap.autoUpdate
    this.sea.visible = false
    renderer.shadowMap.autoUpdate = false
    renderer.clippingPlanes = [new T.Plane(at(0, 0, 1), -0.04)]
    renderer.setRenderTarget(this.target)
    renderer.render(scene, m)
    renderer.setRenderTarget(null)
    renderer.clippingPlanes = []
    renderer.shadowMap.autoUpdate = old
    this.sea.visible = true
    u.reflection.value = this.target.texture
    u.mirrorOn.value = 1
  }
}
