import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { shape, Paint } from './art'
import { V } from './math'

export function bevel(
  g: T.Object3D,
  c: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r: number,
) {
  return shape(g, new RoundedBoxGeometry(w, h, d, Math.min(w, h, d) < 0.09 ? 1 : 2, r), c, x, y, z)
}

export function piping(g: T.Object3D, c: Paint, r: number, ...p: V[]) {
  return shape(g, new T.TubeGeometry(new T.CatmullRomCurve3(p), p.length * 4, r, 6, false), c)
}
const colored = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.73 })
// Bake rigid components in the local space of their parent, keeping movable pivots live.
export function bake(parent: T.Group, keep: T.Object3D[] = []) {
  const bins = new Map<T.Material, T.BufferGeometry[]>()
  function collect(obj: T.Object3D, transform: T.Matrix4) {
    if (keep.includes(obj)) return
    obj.updateMatrix()
    const local = transform.clone().multiply(obj.matrix)
    if (obj instanceof T.Mesh) {
      const source = obj.geometry as T.BufferGeometry
      const g = source.index ? source.toNonIndexed() : source.clone()
      if (!g.getAttribute('uv'))
        g.setAttribute(
          'uv',
          new T.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2),
        )
      g.applyMatrix4(local)
      let m = obj.material as T.Material
      if (m instanceof T.MeshStandardMaterial && m.roughness === 0.76) {
        const color = new Float32Array(g.getAttribute('position').count * 3)
        for (let i = 0; i < color.length; i += 3) m.color.toArray(color, i)
        g.setAttribute('color', new T.BufferAttribute(color, 3))
        m = colored
      }
      if (!bins.has(m)) bins.set(m, [])
      bins.get(m)!.push(g)
    }
    for (const child of obj.children) collect(child, local)
  }
  for (const obj of [...parent.children])
    if (!keep.includes(obj)) {
      collect(obj, new T.Matrix4())
      obj.removeFromParent()
    }
  for (const [m, geometries] of bins) {
    const geom = mergeGeometries(geometries, false)
    shape(parent, geom, m)
    for (const g of geometries) g.dispose()
  }
}
