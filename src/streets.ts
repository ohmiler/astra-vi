import * as T from 'three'
import { batch, box, cyl, dark, group, oval } from './art'
import { Road, roads } from './roads'
import { V, at, random } from './math'

// Only dress the visible stretches. The connected road and collision meshes stay resident.
export class StreetCells {
  active = new Map<Road, T.Group>()
  last = at(10000, 10000)
  blocks = roads
    .filter((r) => !r.raised && r.w === 16 && r.len > 42)
    .map((r, i) => ({ r, i, mid: r.a.clone().lerp(r.b, 0.5) }))
  constructor(public scene: T.Scene) {}
  update(focus: V, future: V) {
    if (this.last.distanceToSquared(future) < 16) return
    this.last.copy(future)
    for (const { r, i, mid } of this.blocks) {
      const dist = Math.min(mid.distanceTo(focus), mid.distanceTo(future)) - r.len * 0.5
      const loaded = this.active.get(r)
      if (loaded && dist > 146) {
        loaded.removeFromParent()
        for (const mesh of loaded.children) if (mesh instanceof T.InstancedMesh) mesh.dispose()
        this.active.delete(r)
      } else if (!loaded && dist < 104) {
        const cell = group(this.scene)
        const g = group(new T.Group(), mid.x, mid.y, mid.z)
        g.rotation.y = r.yaw
        detail(g, r, i)
        batch(g, cell, 256)
        this.active.set(r, cell)
      }
    }
  }
}

function detail(g: T.Group, r: Road, id: number) {
  const l = r.len / 2 - 11.55,
    seed = random(8431 + id)
  const beach = r.a.x === 0 && r.b.x === 0
  for (const s of [-1, 1]) {
    // Low aprons at entrances and storm grates. There is a flush parking bay by Sundrop.
    const curb = s * (r.w * 0.5 + 0.135)
    for (let i = -l; i + 1.45 < l; i += 1.46) {
      const z = i + 0.73
      if ((beach && s === 1) || (beach && Math.abs(z + (r.a.z + r.b.z) / 2 + 3) < 4)) continue
      const c = seed() < 0.12 ? 0x958f88 : seed() < 0.4 ? 0xbeb6a9 : 0xccc2b5
      const cut = Math.abs(z) < 2.3
      box(g, c, curb, cut ? 0.008 : 0.031, z, 0.282, cut ? 0.026 : 0.102, 1.451)
      if (!cut && seed() < 0.27)
        box(g, 0x696064, curb - s * 0.145, 0.032, z, 0.009, 0.042, 0.12 + seed() * 0.52)
    }
    for (let j = -l + 4; j < l; j += 24) {
      box(g, 0x4b474a, s * 7.798, 0.019, j, 0.355, 0.02, 0.89)
      for (let k = 0; k < 9; k++)
        box(g, 0x171a22, s * 7.798, 0.033, j - 0.347 + k * 0.087, 0.278, 0.012, 0.047)
    }
    if (!beach || s > 0) continue
    for (let j = -l + 6; j < l; j += 14) {
      const z = j + 0.15
      if (Math.abs(z + (r.a.z + r.b.z) / 2) < 8) continue
      cyl(g, 0x34424a, -8.62, 0.54, z, 0.069, 1.08)
      cyl(g, 0x1a2932, -8.62, 0.092, z, 0.129, 0.184)
      box(g, 0x47525b, -8.62, 1.106, z, 0.156, 0.324, 0.224)
      oval(g, 0x233340, -8.62, 1.238, z, 0.167, 0.238, 0.267)
      box(g, 0xb5e3ce, -8.62, 1.21, z + 0.125, 0.112, 0.071, 0.029)
    }
  }
  if (beach) {
    for (let j = -l; j < l - 1.3; j += 1.32) {
      box(g, 0xad8c68, 15, 0.058, j, 3.72, 0.015, 0.024)
      for (const x of [13.28, 16.72]) box(g, dark, x, 0.064, j, 0.049, 0.011, 0.042)
    }
  }
}
