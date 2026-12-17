import * as T from 'three'
import { batch } from './art'
import { at } from './math'
import { Physics } from './physics'
export const manifest = {
  patio: '/models/key-cafe.glb',
  beach: '/models/sol-chair.glb',
}
export async function furnishings(scene: T.Scene, phy: Physics) {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
  const loader = new GLTFLoader()
  for (const key of Object.keys(manifest) as (keyof typeof manifest)[]) {
    try {
      const gltf = await loader.loadAsync(manifest[key])
      const g = new T.Group()
      for (let i = 0; i < 10; i++) {
        const p =
          key === 'patio'
            ? i < 6
              ? at(-14, -22 - i * 3.64)
              : at(-224, -327 + (i - 6) * 4)
            : at(29, 16 - i * 6)
        const o = gltf.scene.clone()
        o.position.copy(p)
        if (key === 'beach') o.rotation.y = 1.217
        else phy.box(p.clone().add(at(0, 0, 0.435)), 1, 0.87, 1.57)
        o.traverse((c) => {
          if (c instanceof T.Mesh) c.castShadow = c.receiveShadow = true
        })
        g.add(o)
      }
      const lod = new T.Group(),
        near = new T.Group()
      batch(g, near)
      // Each cluster stays independent so distant furniture does not submit geometry.
      for (const chunk of [...near.children]) {
        const mesh = chunk as T.InstancedMesh
        const local = new T.LOD(),
          pivot = mesh.boundingSphere!.center
        local.position.copy(pivot)
        mesh.position.copy(pivot).negate()
        local.addLevel(mesh, 0)
        local.addLevel(new T.Group(), 107)
        lod.add(local)
      }
      scene.add(lod)
    } catch {
      console.warn('Optional scenery omitted: ' + key)
    }
  }
}
