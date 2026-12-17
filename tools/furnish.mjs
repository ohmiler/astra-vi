import * as T from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { mkdirSync, writeFileSync } from 'node:fs'
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend?.()
  }
}
mkdirSync('public/models', { recursive: true })
const wood = new T.MeshStandardMaterial({ color: 0xd79363 }),
  metal = new T.MeshStandardMaterial({ color: 0x1d403f, metalness: 0.55 }),
  fabric = new T.MeshStandardMaterial({ color: 0xe46b52 }),
  cream = new T.MeshStandardMaterial({ color: 0xfff7eb })
const box = new T.BoxGeometry(),
  tube = new T.CylinderGeometry(0.5, 0.5, 1, 16)
function obj(g, geo, mat, x, y, z, w, h, d) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  g.add(m)
  return m
}
async function save(name, g) {
  const output = await new GLTFExporter().parseAsync(g, { binary: true })
  writeFileSync('public/models/' + name + '.glb', Buffer.from(output))
}
const table = new T.Group()
table.name = 'Key Cafe'
obj(table, tube, wood, 0, 0.76, 0, 1.04, 0.065, 1.04)
obj(table, tube, metal, 0, 0.37, 0, 0.089, 0.74, 0.089)
obj(table, tube, metal, 0, 0.023, 0, 0.64, 0.046, 0.64)
for (const s of [-1, 1]) {
  const chair = new T.Group()
  chair.position.z = s * 0.814
  table.add(chair)
  obj(chair, box, fabric, 0, 0.44, 0, 0.446, 0.088, 0.423)
  for (const x of [-0.181, 0.181])
    for (const z of [-0.157, 0.157]) obj(chair, tube, metal, x, 0.22, z, 0.035, 0.45, 0.035)
  for (const x of [-0.184, 0.184]) obj(chair, tube, metal, x, 0.68, s * 0.19, 0.038, 0.52, 0.038)
  for (let i = 0; i < 3; i++) obj(chair, box, wood, 0, 0.752 + 0.085 * i, s * 0.19, 0.39, 0.065, 0.04)
  obj(table, tube, cream, 0.221 * s, 0.88, 0.236 * s, 0.112, 0.174, 0.112)
  obj(table, tube, fabric, 0.221 * s, 0.97, 0.236 * s, 0.094, 0.014, 0.094)
}
await save('key-cafe', table)
const lounger = new T.Group()
for (let i = 0; i < 10; i++) {
  const x = (i - 4.5) * 0.069,
    mat = i % 2 ? cream : fabric
  obj(lounger, box, mat, x, 0.31, 0.247, 0.069, 0.035, 1.47)
  obj(lounger, box, mat, x, 0.517, -0.74, 0.069, 0.033, 0.667).rotation.x = 0.686
}
for (const x of [-0.367, 0.367]) {
  obj(lounger, box, wood, x, 0.31, 0.247, 0.042, 0.048, 1.48)
  obj(lounger, box, wood, x, 0.517, -0.74, 0.044, 0.051, 0.667).rotation.x = 0.686
  for (const s of [-1, 1])
    obj(lounger, box, wood, x, 0.158, 0.235 + 0.59 * s, 0.05, 0.35, 0.05).rotation.x = -s * 0.422
}
await save('sol-chair', lounger)
