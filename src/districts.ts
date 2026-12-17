import * as T from 'three'
import { at, random } from './math'
import { box, cyl, link, label, chrome, glass, dark, Paint, oval } from './art'
import { paving } from './materials'
import { Physics } from './physics'
export const glow = { value: 0 }
export const facade = new T.MeshStandardMaterial({ color: 0x668e9c, roughness: 0.272, metalness: 0.42 })
facade.onBeforeCompile = (s) => {
  s.uniforms.glow = glow
  s.vertexShader =
    'varying vec3 wp;\n' +
    s.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nwp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;',
    )
  s.fragmentShader =
    'varying vec3 wp;uniform float glow;\n' +
    s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
 vec2 tile=vec2((wp.x+wp.z)/2.5,wp.y/3.35);
 vec2 c=fract(tile);float randA=fract(sin(dot(floor(tile),vec2(19.34,89.4)))*437.23);
 float windowMask=step(.035,c.x)*step(.154,c.y)*step(c.y,.934);
 float floorId=fract(sin(floor(tile.y)*1.671)*473.3);
 float blinds=1.-smoothstep(.42+.45*randA,.45+.45*randA,c.y);
 float frame=1.-step(.474,c.x)*step(c.x,.493)*.72;
 float interior=(.28+.72*c.y)*(.48+.52*blinds)*frame;
 float light=step(.58+.11*floorId,randA)*randA*interior;
 vec3 pane=mix(vec3(.34,.46,.58),vec3(.93,1.,1.),smoothstep(.0,48.,wp.y));
 diffuseColor.rgb*=pane*mix(.13,.6+randA*.67,windowMask);
 totalEmissiveRadiance+=glow*windowMask*light*mix(vec3(.27,.56,1.22),vec3(1.,.62,.28),step(.84,randA))*(.33+floorId);
 totalEmissiveRadiance+=vec3(.028,.067,.096)*windowMask*(1.-glow)*smoothstep(3.,39.,wp.y);`,
    )
}
export function districts(
  g: T.Group,
  phy: Physics,
  wall: (
    c: Paint,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    q?: T.Quaternion,
  ) => T.Mesh,
  palm: (x: number, z: number, h?: number) => void,
  hotel: (x: number, z: number, f: number, color: number, w?: number) => void,
  lamp: (x: number, z: number) => void,
  lights: T.MeshStandardMaterial[],
) {
  const rand = random(332),
    ivory = 0xffeedb
  for (const s of [-1, 1]) {
    const x = -56 + s * 8
    let prev = at(x, -366, 1)
    for (let i = 1; i <= 26; i++) {
      const t = i / 26,
        p = at(x, -366 - 104 * t, 1 + 29 * Math.sin(t * Math.PI))
      link(g, ivory, prev, p, 1.37)
      if (i % 2 === 0) link(g, chrome, p, at(x, p.z, 1 + 7 * Math.sin(t * Math.PI)), 0.108)
      prev = p
    }
    for (const z of [-457, -379, -219, -170])
      cyl(
        g,
        ivory,
        z === -219 ? -51 + s * 5 : z === -170 ? -5 + s * 5 : -56 + s * 5,
        1,
        0.01 + z,
        1.8,
        6,
      )
    for (let j = 0; j < 4; j++) cyl(g, ivory, -211 - j * 71, 2.1, 194 + s * 5, 2.15, 7)
    for (let i = 0; i < 22; i++) box(g, ivory, -80, 4, -497 + i * 0.8, 0.137, 0.21, 0.49)
  }
  // The roof and lobby share ground coordinates but use different decks.
  const deck = new T.MeshStandardMaterial({ color: 0x998884 })
  paving(deck, true)
  wall(deck, -104, 8.28, -484, 49, 0.88, 38)
  for (const x of [-124, -84]) for (const z of [-494, -476]) wall(ivory, x, 4, z, 1.35, 8, 1.35)
  for (const x of [-128, -80]) wall(ivory, x, 9.17, -484, 0.44, 0.9, 38)
  wall(ivory, -104, 9.17, -465, 49, 0.9, 0.44)
  for (let i = 0; i < 6; i++) box(g, ivory, -124, 8.73, -495 + i * 4, 7, 0.019, 0.146)
  label(g, 'S K Y L I N E   C L U B', -101, 7.11, -464.7, 21, 2, '#512447', '#ffcada')
  for (const [z, str] of [
    [-104, 'MERIDIAN KEY  ↑'],
    [-281, '←  MARINA     ROOF  ↑'],
    [-455, 'SKYLINE  ↑'],
  ] as const) {
    for (const x of [-8.79, 8.79]) cyl(g, dark, (z === -104 ? 0 : -56) + x, 3.51, z, 0.194, 7)
    const x = z === -104 ? 0 : -56
    box(g, dark, x, 7, z, 17.7, 0.27, 0.21)
    label(g, str, x, 6.25, z + 0.16, 13, 1.78, '#086454')
  }
  label(g, 'WELCOME TO  SOLARA BAY', -56, 5.96, -245, 14, 1.46, '#096a78')
  const amber = new T.MeshStandardMaterial({ color: 0x8a664a, emissive: 0xe87b36 })
  const tealGlass = new T.MeshStandardMaterial({ color: 0x286378, emissive: 0x4793ba })
  lights.push(amber, tealGlass)
  function tower(x: number, z: number, w: number, d: number, h: number) {
    wall(facade, x, h / 2, z, w, h, d)
    const accent = [ivory, 0x334352, 0xacb6c7][Math.floor(rand() * 3)]
    for (const s of [-1, 1])
      for (const e of [-1, 1])
        box(g, accent, x + s * w * 0.485, h / 2, z + e * d * 0.493, w * 0.043, h + 0.07, 1.141)
    const warm = h % 2 > 1
    const lobby = warm ? amber : tealGlass
    box(g, 0x203047, x, 2.31, z, w + 0.18, 4.62, d + 0.17)
    for (const s of [-1, 1]) {
      const edge = x + s * (w * 0.5 + 0.16)
      box(g, lobby, edge, 2.09, z, 0.087, 3.52, d * 0.93)
      box(g, dark, edge + s * 0.093, 3.153, z, 0.11, 0.078, d * 0.95)
      box(g, accent, edge + s * 0.226, 3.972, z, 0.744, 0.193, d * 0.96)
      for (let j = -d * 0.43; j < d * 0.46; j += 3.047) {
        box(g, dark, edge + s * 0.113, 1.89, z + j, 0.152, 3.78, 0.147)
        box(g, 0x364355, edge + s * 0.055, 0.855, z + j + 1.21, 0.17, 1.384, 2.52)
      }
      box(g, lobby, x, h - 0.31, z + s * (d * 0.5 + 0.1), w * 0.88, 0.33, 0.183)
      if (h > 91) box(g, accent, edge + s * 0.09, h * 0.5, z, 0.51, h + 1.8, 0.84)
    }
    if (h > 104) {
      box(g, facade, x, h + 4.2, z, w * 0.73, 8.4, d * 0.66)
      box(g, lobby, x, h + 8.444, z, w * 0.75, 0.28, d * 0.68)
      cyl(g, accent, x, h + 13, z, 0.49, 12)
    } else if (h < 73) {
      for (let i = 0; i < 4; i++)
        box(g, accent, x - w * 0.38 + i * w * 0.248, h + 2.51, z, 1.24, 5.4, d * 0.84)
    }
    box(g, accent, x, 4.88, z, w + 2, 0.52, d + 2)
    for (let j = 1; j < w / 3.2; j++)
      box(g, 0x869da3, x - w / 2 + j * 3.2, 2.31, z, 0.104, 4.62, d + 0.251)
    box(g, accent, x, h + 0.38, z, w + 1, 0.84, d + 1)
    box(g, accent, x, h + 1.2, z, w * 0.54, 2.4, d * 0.5)
    for (let i = 1; i < h / 14; i++) box(g, accent, x, i * 14, z, w + 0.6, 0.37, d + 0.6)
  }
  for (const x of [-811, -680, -554, -420, -280, -183]) {
    for (const z of [-556, -507])
      tower(x + rand() * 6, z, 32 + rand() * 20, 27 + rand() * 14, 32 + rand() * 104)
  }
  for (const x of [-814, -678, -558])
    for (const z of [-411, -289, -181, -66, 51, 146, 228]) {
      if (z < 0) {
        for (const s of [-1, 1]) tower(x + s * 24, z, 35, 52, 34 + rand() * 105)
      } else {
        wall([0xa47668, 0x8e959a, 0xe5aa63][Math.floor(rand() * 3)], x, 6, z, 78, 12, 37)
        box(g, dark, x, 12.22, z, 81, 0.58, 39)
        for (let i = 0; i < 6; i++) {
          box(g, 0x54596b, x - 32 + i * 12, 3.51, z + 18.58, 8, 7, 0.21)
          box(g, 0xffbb6c, x - 32 + i * 12, 7.44, z + 18.68, 8, 0.21, 0.316)
        }
      }
    }
  const teal = new T.MeshStandardMaterial({ color: 0x23c2ca, emissive: 0x21cee3 }),
    pink = new T.MeshStandardMaterial({ color: 0xfa6387, emissive: 0xff3d75 })
  lights.push(teal, pink)
  // Open bar, lights and skyline viewing rail beside the arrival bay.
  phy.box(at(-121, -475, 9.32), 0.96, 1.19, 8)
  for (const x of [-125, -119]) for (const z of [-480, -470]) cyl(g, dark, x, 10.55, z, 0.135, 3.66)
  box(g, 0x201c35, -122, 12.44, -475, 7, 0.218, 11.14)
  box(g, pink, -118.4, 12.3, -475, 0.113, 0.158, 11.24)
  box(g, 0x202c42, -121, 9.32, -475, 0.96, 1.19, 8)
  box(g, teal, -121, 9.97, -475, 1.15, 0.094, 8.25)
  for (let i = 0; i < 6; i++) {
    cyl(g, chrome, -119.4, 9.1, -471.6 - i * 1.31, 0.094, 0.76)
    cyl(g, pink, -119.4, 9.5, -471.6 - i * 1.31, 0.49, 0.089)
  }
  for (let i = 0; i <= 9; i++) {
    const x = -122 + i * 4.3
    const z = -466.8
    cyl(g, 0x232939, x, 10.22, z, 0.063, 3.0)
    if (i === 9) break
    for (let j = 0; j < 6; j++) {
      const here = x + (j * 4.3) / 6,
        y = 11.71 - 0.384 * Math.sin((j * Math.PI) / 6)
      link(
        g,
        dark,
        at(here, z, y),
        at(here + 4.3 / 6, z, 11.71 - 0.384 * Math.sin(((j + 1) * Math.PI) / 6)),
        0.024,
      )
      oval(g, amber, here, y - 0.105, z, 0.111, 0.182, 0.111)
    }
  }
  for (let i = 0; i < 9; i++) {
    const z = -471 - i * 0.95
    cyl(g, i % 2 ? teal : pink, -121, 10.174, z, 0.096, 0.347)
    cyl(g, chrome, -121, 10.39, z, 0.049, 0.14)
  }
  for (let i = 0; i < 3; i++) {
    const z = -486 - i * 5.2
    cyl(g, chrome, -121, 9.23, z, 0.089, 1)
    cyl(g, 0x463846, -121, 9.754, z, 1.59, 0.091)
    cyl(g, amber, -121, 9.937, z, 0.197, 0.272)
    for (const s of [-1, 1]) {
      cyl(g, dark, -121, 9.09, z + s * 1.21, 0.12, 0.74)
      cyl(g, pink, -121, 9.48, z + s * 1.21, 0.55, 0.108)
    }
  }
  label(g, 'S K Y L I N E', -118.25, 11.57, -475, 8, 1.18, '#392043', '#ffb3c7', 1.57)
  for (const s of [-1, 1]) {
    box(g, teal, -104, 9.65, -465.08, 47, 0.084, 0.122)
    box(g, pink, -104 + s * 23.8, 9.65, -484, 0.122, 0.084, 38)
  }
  for (let i = 0; i < 10; i++) {
    const z = -442 + i * 37
    for (const x of [-630, -610])
      if (Math.abs(z + 235) > 10 && Math.abs(z + 355) > 11) {
        cyl(g, dark, x, 3.3, z, 0.128, 6.6)
        box(g, teal, x, 6.64, z, 1.26, 0.158, 0.47)
        box(g, 0x737788, x, 0.35, z - 2, 1.5, 0.7, 2.28)
        for (let k = 0; k < 3; k++)
          oval(g, k % 2 ? 0x276854 : 0x578054, x, 0.94, z - 2.7 + k * 0.65, 1.63, 1.24, 1.12)
      }
  }
  label(g, 'P R I S M   •   L I N E', -620, 9.77, -328.23, 18, 1.17, '#20213a', '#88fcff')
  for (let x = -908; x < -510; x += 35) {
    wall(0x838699, x, 4.8, -331, 1.82, 9.6, 2.2)
    box(g, ivory, x, 9.63, -331, 35.02, 1.19, 5)
  }
  for (let i = 0; i < 3; i++) {
    const x = -558 - i * 136
    wall(0xe8862e, x, 14, 280, 2, 28, 2)
    box(g, 0xfbb343, x + 10, 26, 280, 56, 1.6, 1.85)
    link(g, dark, at(x, 280, 32), at(x + 35, 280, 27), 0.28)
    box(g, 0xd45339, x - 14, 23.86, 280, 7, 3.4, 4)
    cyl(g, dark, x + 34, 18, 280, 0.11, 16)
  }
  for (const x of [-174, -97])
    for (const z of [-336, -283]) {
      wall(ivory, x, 3.6, z, 30, 7.2, 19)
      box(g, glass, x, 4, z, 31, 3, 19.2)
      box(g, 0xd4664a, x, 7.48, z, 33, 0.76, 21)
      for (const s of [-1, 1]) palm(x + s * 20, z, 6)
    }
  for (const x of [-230, -215]) for (const z of [-320, -300]) wall(ivory, x, 2.31, z, 0.53, 4.62, 0.53)
  box(g, 0x2c887e, -222, 4.72, -310, 22, 0.43, 24)
  label(g, 'M E R I D I A N', -211, 4, -310, 10, 1.48, '#164a62', undefined, Math.PI / 2)
  for (let i = 0; i < 7; i++) {
    const z = -362 + i * 18
    box(g, 0xbd8760, -249, 0.1, z, 22, 0.42, 2)
    oval(g, ivory, -251, 0.28, z + 4, 15, 2.12, 4.32)
    box(g, glass, -250, 1.35, z + 4, 6, 1.63, 3.68)
    box(g, ivory, -250, 2.28, z + 4, 7, 0.26, 4.2)
    cyl(g, ivory, -249, 5, z + 4, 0.09, 10)
  }
  for (const z of [75, 148, 229]) hotel(-18, z, 3 + Math.floor(rand() * 5), 0xf9c197, 33)
  for (const z of [-87, -1, 76, 155, 227]) hotel(-94, z, 4, 0x73c1c1, 36)
  for (let i = 0; i < 11; i++) {
    palm(12 + rngFloat(), 56 + i * 21)
    lamp(9.9, 57 + i * 21)
  }
  function rngFloat() {
    return rand() * 2
  }
  // Staffed bays and open courtyard.
  for (const [x, z] of [
    [-58, -17],
    [-515, 61],
  ]) {
    wall(0x245364, x - 9, 2.61, z, 0.45, 5.22, 17)
    for (const s of [-1, 1]) wall(0x245364, x, 2.61, z + 8 * s, 18, 5.22, 0.45)
    wall(ivory, x, 5.3, z, 19, 0.5, 18)
    label(g, 'BAY  •  MOTOR WORKS', x + 9.55, 4.51, z, 14, 1.47, '#113442', undefined, Math.PI / 2)
  }
  for (const z of [-28, -15, 2, 15]) palm(-39, z, 7)
  box(g, 0x47ccca, -39, 0.025, -5, 7, 0.05, 19)
  for (const x of [-881, -740, -620, -488]) for (let z = -430; z < 270; z += 67) lamp(x + 10, z)
  for (let i = 0; i < 14; i++) {
    const z = -229 + 21 * i
    wall(0xb8a495, -936, 0.55, z, 1, 1.1, 21)
  }
  for (let i = 0; i < 28; i++) {
    const x = -938 + 34 * i
    wall(0xb0a5a3, x, 1, -617, 34, 2, 0.64)
    if (i < 14 || i > 22) wall(0xb0a5a3, x, 1, 300, 34, 2, 0.64)
  }
  // Water's edge, bollards and low rail.
  for (let i = 0; i < 38; i++) {
    const z = -136 + i * 11
    box(g, 0xffefd9, 17, 0.14, z, 0.137, 0.28, 10.92)
  }
}
