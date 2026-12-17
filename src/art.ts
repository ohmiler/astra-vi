import * as T from 'three'
import { V, at, random } from './math'
export type Paint = T.Material | number | string
const materials = new Map<Paint, T.Material>()
export function mat(c: Paint) {
  if (c instanceof T.Material) return c
  if (!materials.has(c)) materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.76 }))
  return materials.get(c)!
}
export const glass = new T.MeshStandardMaterial({
  color: 0x20465b,
  roughness: 0.18,
  metalness: 0.52,
})
export const chrome = new T.MeshStandardMaterial({
  color: 0xb6bec3,
  metalness: 0.75,
  roughness: 0.23,
})
export const dark = 0x161723
export const cube = new T.BoxGeometry(),
  round = new T.SphereGeometry(0.5, 12, 8),
  tube = new T.CylinderGeometry(0.5, 0.5, 1, 12)
export function add<P extends T.Object3D>(g: T.Object3D, obj: P, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z)
  g.add(obj)
  return obj
}
export function group(g: T.Object3D, x = 0, y = 0, z = 0) {
  return add(g, new T.Group(), x, y, z)
}
export function shape(
  g: T.Object3D,
  geo: T.BufferGeometry,
  c: Paint,
  x = 0,
  y = 0,
  z = 0,
  w = 1,
  h = 1,
  d = 1,
) {
  const m = add(g, new T.Mesh(geo, mat(c)), x, y, z)
  m.scale.set(w, h, d)
  m.castShadow = m.receiveShadow = true
  return m
}
export const box = (
  g: T.Object3D,
  c: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) => shape(g, cube, c, x, y, z, w, h, d)
export const oval = (
  g: T.Object3D,
  c: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) => shape(g, round, c, x, y, z, w, h, d)
export const cyl = (
  g: T.Object3D,
  c: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d = w,
) => shape(g, tube, c, x, y, z, w, h, d)
export function link(g: T.Object3D, c: Paint, a: V, b: V, r: number) {
  const mid = a.clone().lerp(b, 0.5),
    o = cyl(g, c, mid.x, mid.y, mid.z, r, a.distanceTo(b))
  o.quaternion.setFromUnitVectors(at(0, 0, 1), b.clone().sub(a).normalize())
  return o
}
export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}
const signFace = new T.PlaneGeometry()
const signs = new Map<string, T.Material>()
export function label(
  g: T.Object3D,
  txt: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  bg: string,
  ink = '#fff9df',
  a = 0,
  font = 'bold',
) {
  const key = txt + bg + ink + font
  if (!signs.has(key)) {
    const map = canvasTexture(1024, 256, (c) => {
      if (bg) {
        c.fillStyle = bg
        c.fillRect(0, 0, 1024, 256)
        c.strokeStyle = ink
        c.lineWidth = 6
        c.strokeRect(13, 13, 998, 230)
      }
      c.fillStyle = ink
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = font + ' 187px ' + (font.includes('italic') ? 'Georgia' : 'Arial')
      c.fillText(txt, 512, 137, 950)
    })
    const face = new T.MeshBasicMaterial({
      map,
      alphaTest: 0.45,
      side: T.DoubleSide,
      toneMapped: false,
    })
    // Street signs have identical lettering on the reverse face.
    face.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        'diffuseColor *= texture2D(map,vec2(gl_FrontFacing ? vMapUv.x : 1. - vMapUv.x, vMapUv.y));',
      )
    }
    signs.set(key, face)
  }
  const m = shape(g, signFace, signs.get(key)!, x, y, z, w, h, 1)
  m.rotation.y = a
  m.castShadow = false
  return m
}
const decals = new Map<number, T.MeshBasicMaterial>()
export function shade(
  g: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  opacity = 0.8,
) {
  if (!decals.has(opacity))
    decals.set(
      opacity,
      new T.MeshBasicMaterial({
        map: canvasTexture(128, 128, (c) => {
          const grad = c.createRadialGradient(64, 64, 14, 64, 64, 64)
          grad.addColorStop(0, '#160e26')
          grad.addColorStop(1, '#140e2000')
          c.fillStyle = grad
          c.fillRect(0, 0, 128, 128)
        }),
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    )
  const m = shape(g, signFace, decals.get(opacity)!, x, y, z, w, d)
  m.castShadow = false
  m.rotation.x = -Math.PI / 2
  return m
}
// Batch compatible geometry by city block. The material is shared across all colored instances.
const flat = new T.MeshStandardMaterial({ roughness: 0.8 })
export function batch(from: T.Group, scene: T.Object3D, size = 85) {
  from.updateMatrixWorld(true)
  const bins = new Map<
    string,
    { geo: T.BufferGeometry; m: T.Material; meshes: T.Mesh<T.BufferGeometry, T.Material>[] }
  >()
  from.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const m = obj.material as T.Material,
      p = obj.matrixWorld.elements
    const base = m instanceof T.MeshStandardMaterial && m.roughness === 0.76 ? flat : m
    const key = [Math.floor(p[12] / size), Math.floor(p[14] / size), obj.geometry.id, base.id].join(
      '/',
    )
    if (!bins.has(key)) bins.set(key, { geo: obj.geometry, m: base, meshes: [] })
    bins.get(key)!.meshes.push(obj)
  })
  for (const { geo, m, meshes } of bins.values()) {
    const b = new T.InstancedMesh(geo, m, meshes.length)
    meshes.forEach((o, i) => {
      b.setMatrixAt(i, o.matrixWorld)
      if (m === flat) b.setColorAt(i, (o.material as T.MeshStandardMaterial).color)
    })
    b.castShadow = meshes[0].castShadow
    b.receiveShadow = true
    b.computeBoundingSphere()
    scene.add(b)
  }
}
export function noiseMap() {
  const rand = random()
  const t = canvasTexture(512, 512, (c) => {
    const data = c.createImageData(512, 512)
    for (let i = 0; i < data.data.length; i += 4) {
      const n = 146 + rand() * 105
      data.data.set([n, n, n, 255], i)
    }
    c.putImageData(data, 0, 0)
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(1, 1)
  return t
}
