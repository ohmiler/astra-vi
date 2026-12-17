import * as T from 'three'
import { group, box, shape, cyl, chrome, link, canvasTexture } from './art'
import { at, clamp, random } from './math'
import { district } from './roads'
import { glassWeather } from './windscreen'
import { bake, bevel, piping } from './coachwork'
import type { Kind, Car } from './vehicle'

const charcoal = 0x191d22,
  hide = 0x322527,
  black = 0x090c12,
  satin = 0x767982
let gripLeather: T.MeshStandardMaterial | undefined
function rimLeather() {
  if (gripLeather) return gripLeather
  const rng = random(392)
  const map = canvasTexture(512, 128, (c) => {
    c.fillStyle = '#393941'
    c.fillRect(0, 0, 512, 128)
    for (let y = 0; y < 128; y += 7)
      for (let x = 0; x < 512; x += 8) {
        const u = x + ((y / 7) % 2) * 4
        c.fillStyle = '#575451'
        c.fillRect(u - 1, y, 3, 3)
        c.fillStyle = '#17151a'
        c.fillRect(u - 1, y, 3, 2)
      }
    const data = c.getImageData(0, 0, 512, 128)
    for (let i = 0; i < data.data.length; i += 4) {
      const n = rng() * 19 - 9
      for (let j = 0; j < 3; j++) data.data[i + j] += n
    }
    c.putImageData(data, 0, 0)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(2, 1)
  return (gripLeather = new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.00051,
    roughness: 0.53,
  }))
}
const cockpitLight = new T.MeshBasicMaterial({ color: 0xffc279, toneMapped: false })
export function drivingHeight(kind: Kind) {
  return kind === 'suv' ? 0.214 : 0
}
export const wheelAngle = (steer: number) => clamp(steer * 2.66, -1.23, 1.23)

function cluster(ctx: CanvasRenderingContext2D, car: Car, km: boolean) {
  const speed = Math.round(Math.abs(car.speed) * (km ? 3.6 : 2.23694))
  const gear =
    car.speed < -0.3
      ? 'R'
      : Math.abs(car.speed) < 0.3
        ? 'P'
        : String(1 + Math.min(5, Math.floor(car.speed / 7)))
  ctx.fillStyle = '#081117'
  ctx.fillRect(0, 0, 768, 256)
  ctx.lineCap = 'round'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const x of [148, 620]) {
    const speedo = x === 148
    const max = speedo ? (km ? 240 : 160) : 8
    const current = speedo
      ? speed
      : 0.9 +
        Math.abs(car.speed) * 0.131 +
        Math.min(7, Math.abs(car.speed) - Math.min(5, Math.floor(Math.abs(car.speed) / 7)) * 7) *
          0.32
    ctx.save()
    ctx.translate(x, 134)
    for (let j = 0; j <= 40; j++) {
      const a = 0.758 * Math.PI + j * Math.PI * 0.037
      ctx.save()
      ctx.rotate(a)
      ctx.fillStyle = j >= 34 ? '#ff724c' : '#eee5cc'
      ctx.fillRect(104, j % 5 ? -1 : -2, j % 5 ? 7 : 13, j % 5 ? 2 : 4)
      ctx.restore()
      if (j % 5 === 0) {
        ctx.font = 'bold 17px Arial'
        ctx.fillText('' + Math.round((j * max) / 40), Math.cos(a) * 86, Math.sin(a) * 86)
      }
    }
    ctx.beginPath()
    ctx.strokeStyle = speedo ? '#47daed' : '#ff834a'
    ctx.lineWidth = 6
    ctx.arc(0, 0, 100, 0.758 * Math.PI, (0.76 + 1.48 * Math.min(1, current / max)) * Math.PI)
    ctx.stroke()
    ctx.save()
    ctx.rotate((0.758 + 1.48 * Math.min(1, current / max)) * Math.PI)
    ctx.fillStyle = speedo ? '#7bffff' : '#ff713e'
    ctx.beginPath()
    ctx.moveTo(31, -3)
    ctx.lineTo(96, 0)
    ctx.lineTo(31, 3)
    ctx.fill()
    ctx.restore()
    ctx.fillStyle = '#ddd'
    ctx.font = 'bold 17px Arial'
    ctx.fillText(speedo ? (km ? 'KM/H' : 'MPH') : 'RPM ×1000', 0, 52)
    ctx.font = 'bold 44px Arial'
    ctx.fillText(speedo ? String(speed) : current.toFixed(1), 0, 0)
    ctx.restore()
  }
  ctx.fillStyle = '#dfdfdf'
  ctx.font = 'bold 18px Arial'
  ctx.fillText('S  O  L  A  R  A', 384, 55)
  ctx.fillStyle = '#fff8dd'
  ctx.font = 'bold 83px Arial'
  ctx.fillText(gear, 384, 131)
  ctx.font = '16px Arial'
  ctx.fillStyle = '#55ced7'
  ctx.fillText(car.braking ? 'BRAKE' : 'TOURING', 384, 201)
}
function display(
  g: T.Object3D,
  t: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
) {
  const plane = shape(
    g,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: t, toneMapped: false }),
    x,
    y,
    z,
  )
  plane.castShadow = false
  plane.receiveShadow = false
  return plane
}
export function interior(g: T.Group, doors: T.Group[], kind: Kind) {
  const lift = drivingHeight(kind)
  const mounted = group(g, 0, lift, 0)
  const trim = group(mounted)
  const roof = kind === 'suv' ? 1.49 : 1.247
  if (kind === 'suv') {
    bevel(trim, charcoal, 0, roof, 0.17, 1.842, 0.057, 3.054, 0.025)
    bevel(trim, black, 0, roof - 0.061, -1.28, 1.766, 0.093, 0.156, 0.035)
    bevel(trim, charcoal, 0, 0.912, -1.291, 1.771, 0.055, 0.14, 0.021)
    bevel(trim, charcoal, 0, 0.845, -0.994, 1.754, 0.045, 0.714, 0.021).rotation.x = 0.185
    for (const s of [-1, 1]) {
      bevel(trim, charcoal, s * 0.843, 0.887, -0.29, 0.124, 0.09, 2.156, 0.036)
      link(trim, charcoal, at(s * 0.814, -0.637, 0.867), at(s * 1.053, -0.646, 0.966), 0.056)
    }
  } else bevel(trim, charcoal, 0, roof, 0.138, 1.396, 0.039, 0.92, 0.017)
  bevel(trim, black, 0, roof - 0.011, -0.281, 1.394, 0.051, 0.113, 0.022)
  bevel(trim, 0x241f23, 0, 0.455, -0.535, 1.74, 0.369, 0.147, 0.045)
  bevel(trim, charcoal, 0, 0.286, 0.04, 1.74, 0.049, 1.58, 0.023)
  for (const s of [-1, 1]) {
    if (kind !== 'suv')
      link(trim, charcoal, at(s * 0.814, -0.96, 0.792), at(s * 0.649, -0.235, 1.239), 0.074)
    else link(trim, charcoal, at(s * 0.839, -1.27, 0.77), at(s * 0.827, -1.273, 1.53), 0.117)
    if (kind !== 'suv')
      link(trim, charcoal, at(s * 0.814, -0.637, 0.767), at(s * 1.053, -0.646, 0.865), 0.041)
  }
  const upholstery = kind === 'suv' ? 0x68422e : kind === 'supercar' ? 0x922c20 : hide
  const accent = kind === 'suv' ? 0x976243 : kind === 'supercar' ? 0xf05431 : 0xeb992c
  for (const s of [-1, 1]) {
    const x = 0.383 * s
    // Bucket seats, pleated center inserts, contrast welts and headrests.
    const seat = group(trim, x, 0.296, 0.066)
    bevel(seat, upholstery, 0, 0.012, -0.058, 0.53, 0.158, 0.548, 0.061)
    const back = group(seat, 0, 0.351, 0.213)
    back.rotation.x = 0.14
    bevel(back, upholstery, 0, 0, 0, 0.518, 0.589, 0.151, 0.065)
    bevel(back, charcoal, 0, 0, -0.065, 0.302, 0.53, 0.055, 0.025)
    for (let j = 0; j < 8; j++)
      box(back, 0x453839, 0, -0.188 + j * 0.051, -0.096, 0.282, 0.004, 0.013)
    for (const e of [-1, 1]) {
      bevel(back, upholstery, e * 0.198, 0, -0.068, 0.109, 0.527, 0.136, 0.044)
      piping(
        back,
        accent,
        0.0032,
        at(e * 0.156, -0.115, -0.231),
        at(e * 0.163, -0.133, 0.122),
        at(e * 0.139, -0.097, 0.231),
      )
      cyl(back, chrome, e * 0.063, 0.317, 0, 0.017, 0.103)
    }
    bevel(back, upholstery, 0, 0.401, -0.021, 0.278, 0.212, 0.158, 0.054)
    bevel(back, charcoal, 0, 0.397, -0.103, 0.189, 0.104, 0.019, 0.009)
    const door = doors[s < 0 ? 0 : 1]
    bevel(
      door,
      charcoal,
      -s * 0.066,
      -0.117 + lift * 0.4,
      0.697,
      0.112,
      0.46 + lift,
      0.1 + 1.264,
      0.039,
    )
    bevel(door, upholstery, -s * 0.117, -0.093, 0.714, 0.067, 0.136, 1.013, 0.027)
    bevel(door, chrome, -s * 0.149, -0.025, 0.37, 0.023, 0.033, 0.152, 0.011)
    box(door, satin, -s * 0.123, 0.035 + lift, 0.662, 0.012, 0.009, 1.164)
  }
  bevel(trim, black, 0, 0.31, -0.214, 0.27, 0.238, 0.982, 0.048)
  bevel(trim, upholstery, 0, 0.446, 0.036, 0.204, 0.071, 0.346, 0.029)
  cyl(trim, chrome, 0, 0.52, -0.228, 0.039, 0.181)
  bevel(trim, black, 0, 0.616, -0.218, 0.084, 0.077, 0.119, 0.034)
  bevel(trim, charcoal, 0, 0.687, -0.782, 1.779, 0.293, 0.466, 0.082)
  bevel(trim, black, -0.383, 0.77, -0.659, 0.572, 0.199, 0.281, 0.066)
  bevel(trim, black, -0.383, 0.864, -0.582, 0.534, 0.062, 0.19, 0.033)
  for (const y of [0.72, 0.733]) box(trim, satin, 0.419, y, -0.546, 0.827, 0.006, 0.016)
  for (const x of [-0.753, 0.202, 0.73]) {
    bevel(trim, chrome, x, 0.718, -0.533, 0.128, 0.115, 0.029, 0.014)
    bevel(trim, black, x, 0.717, -0.514, 0.119, 0.107, 0.017, 0.007)
    for (let j = 0; j < 6; j++) box(trim, satin, x, 0.679 + j * 0.015, -0.502, 0.102, 0.0036, 0.015)
  }
  for (const x of [-0.066, 0.067, 0.139]) {
    cyl(trim, chrome, x, 0.546, -0.491, 0.044, 0.047).rotation.x = 1.57
    cyl(trim, black, x, 0.546, -0.46, 0.036, 0.023).rotation.x = 1.57
    box(trim, cockpitLight, x, 0.559, -0.442, 0.003, 0.007, 0.006)
  }
  for (const y of [0.78, 0.794])
    piping(trim, satin, 0.0025, at(0.19, -0.532, y), at(0.459, -0.536, y), at(0.796, -0.538, y))
  // French seams, brushed-metal rims, thumb pads and column controls.
  for (let i = 0; i < 95; i++) {
    const x = -0.852 + i * 0.018
    box(trim, 0xae8c6d, x, 0.835, -0.646, 0.011, 0.002, 0.003)
    if (x > 0.161) box(trim, accent, x, 0.675, -0.55, 0.018, 0.003, 0.003)
  }
  for (const s of [-1, 1]) {
    const stem = group(trim, -0.383, 0.717, -0.425)
    stem.rotation.z = s * 0.21
    link(stem, charcoal, at(s * 0.04, 0, 0), at(s * 0.206, 0, 0), 0.021)
    bevel(stem, black, s * 0.206, 0, 0, 0.074, 0.036, 0.042, 0.015)
    for (let j = 0; j < 4; j++)
      box(stem, satin, s * (0.195 + j * 0.005), 0, 0.022, 0.001, 0.022, 0.002)
  }
  for (const x of [-0.071, 0.012, 0.094]) {
    cyl(trim, black, x, 0.589, -0.464, 0.053, 0.057).rotation.x = Math.PI / 2
    shape(trim, new T.TorusGeometry(0.022, 0.002, 6, 26), satin, x, 0.589, -0.432)
    box(trim, cockpitLight, x, 0.604, -0.429, 0.002, 0.007, 0.003)
  }
  // Rear bench, quarter trim and carpet isolate wheel wells from the passenger space.
  bevel(trim, charcoal, 0, 0.243, 0.484, 1.67, 0.082, 2.05, 0.025)
  bevel(trim, black, 0, 0.532, 1.243, 1.64, 0.619, 0.161, 0.041)
  bevel(trim, upholstery, 0, 0.379, 0.897, 1.46, 0.188, 0.532, 0.062)
  bevel(trim, charcoal, 0, 0.83, 1.157, 1.53, 0.073, 0.396, 0.031)
  const glow = new T.MeshBasicMaterial({ color: accent, toneMapped: false })
  for (const s of [-1, 1]) {
    bevel(trim, charcoal, s * 0.722, 0.512, 1.08, 0.172, 0.652, 1.028, 0.055)
    bevel(trim, upholstery, s * 0.375, 0.605, 1.104, 0.645, 0.535, 0.166, 0.063).rotation.x = 0.155
    bevel(trim, upholstery, s * 0.375, 0.857, 1.125, 0.275, 0.146, 0.131, 0.041)
    bevel(trim, black, s * 0.722, 0.815, 0.971, 0.117, 0.056, 0.75, 0.015)
    link(trim, charcoal, at(s * 0.749, 0.55, 0.733), at(s * 0.633, 0.478, roof - 0.072), 0.088)
    const door = doors[s < 0 ? 0 : 1]
    bevel(door, charcoal, -s * 0.155, -0.163, 0.72, 0.088, 0.082, 0.61, 0.032)
    bevel(door, satin, -s * 0.183, -0.121, 0.563, 0.025, 0.016, 0.14, 0.007)
    for (let i = 0; i < 3; i++)
      box(door, black, -s * 0.184, -0.111, 0.514 + i * 0.043, 0.019, 0.014, 0.035)
    cyl(door, charcoal, -s * 0.125, -0.24, 0.279, 0.128, 0.025).rotation.z = Math.PI / 2
    for (let i = -3; i <= 3; i++)
      box(door, satin, -s * 0.141, -0.242 + i * 0.012, 0.279, 0.002, 0.002, 0.092 - 0.004 * i * i)
    box(door, glow, -s * 0.131, 0.009, 0.68, 0.007, 0.004, 0.975)
    box(trim, glow, s * 0.514, 0.662, -0.538, 0.636, 0.0038, 0.01)
    box(trim, black, s * 0.215, 0.484, 0.119, 0.049, 0.071, 0.042)
    box(trim, 0xb64c39, s * 0.215, 0.522, 0.119, 0.031, 0.009, 0.026)
  }
  for (let j = 0; j < 2; j++) {
    cyl(trim, black, 0, 0.439, -0.051 + 0.123 * j, 0.092, 0.024)
    shape(
      trim,
      new T.TorusGeometry(0.044, 0.003, 5, 22),
      satin,
      0,
      0.451,
      -0.051 + 0.123 * j,
    ).rotation.x = 1.57
  }
  const column = group(mounted, -0.383, 0.716, -0.324)
  column.rotation.x = -0.324
  const wheel = group(column)
  wheel.name = 'Steering wheel'
  shape(wheel, new T.TorusGeometry(0.169, 0.019, 16, 80), rimLeather())
  shape(wheel, new T.TorusGeometry(0.153, 0.0031, 6, 48), upholstery)
  for (const a of [-0.065, -Math.PI + 0.065, -1.57]) {
    const spoke = group(wheel)
    spoke.rotation.z = a
    bevel(spoke, satin, 0.096, 0, 0, 0.137, 0.041, 0.033, 0.014)
    bevel(spoke, black, 0.081, 0, 0.014, 0.094, 0.033, 0.021, 0.01)
    for (let j = 0; j < 3; j++)
      box(spoke, 0x535453, 0.086 + j * 0.013, 0.002, 0.026, 0.009, 0.016, 0.002)
  }
  bevel(wheel, charcoal, 0, 0, 0.012, 0.168, 0.132, 0.075, 0.036)
  for (const s of [-1, 1])
    link(wheel, chrome, at(s * 0.021, 0.052, 0.009), at(0, 0.053, -0.01), 0.005)
  bevel(wheel, accent, 0, 0.167, 0.001, 0.014, 0.04, 0.041, 0.005)
  for (const s of [-1, 1]) {
    bevel(wheel, black, s * 0.135, 0.046, 0, 0.037, 0.054, 0.039, 0.017).rotation.z = -s * 0.61
    bevel(wheel, satin, s * 0.123, 0.037, -0.036, 0.029, 0.108, 0.011, 0.005).rotation.z = -s * 0.22
  }
  for (let i = 0; i < 100; i++) {
    const a = (i * Math.PI) / 50
    const x = Math.cos(a) * 0.158,
      y = Math.sin(a) * 0.158
    box(wheel, i % 5 ? 0xa48d78 : accent, x, y, 0.015, 0.005, 0.00135, 0.002).rotation.z = a + 1.42
  }
  shape(wheel, new T.TorusGeometry(0.026, 0.0021, 6, 36), chrome, 0, 0, 0.052)
  for (const s of [-1, 1]) {
    bevel(wheel, black, s * 0.094, -0.006, 0.025, 0.063, 0.05, 0.014, 0.005)
    for (let i = 0; i < 3; i++) {
      const x = s * (0.075 + 0.019 * i)
      bevel(wheel, 0x454750, x, -0.005, 0.034, 0.016, 0.038, 0.008, 0.003)
      box(wheel, 0xe4d1ae, x, -0.003, 0.039, 0.008, 0.0016, 0.0015)
      if (i === 2) box(wheel, 0xe4d1ae, x, -0.003, 0.039, 0.0016, 0.009, 0.0015)
    }
    for (let i = 0; i < 2; i++)
      box(wheel, satin, s * (0.017 + i * 0.006), -0.102, 0.021, 0.002, 0.073, 0.006).rotation.z =
        -s * 0.094
  }
  shape(wheel, new T.TorusGeometry(0.029, 0.0014, 6, 36), accent, 0, 0, 0.052)
  bake(wheel)
  cyl(trim, black, -0.383, 0.677, -0.44, 0.078, 0.231).rotation.x = 1.545
  const consolePanel = group(mounted, 0.009, 0.709, -0.477)
  consolePanel.rotation.x = -0.19
  bevel(consolePanel, black, 0, 0, 0, 0.289, 0.178, 0.032, 0.014)
  for (const s of [-1, 1]) {
    box(consolePanel, satin, 0, s * 0.083, 0.011, 0.27, 0.003, 0.014)
    box(consolePanel, black, s * 0.108, -0.108, -0.01, 0.042, 0.021, 0.03)
  }
  const radio = canvasTexture(640, 320, () => {})
  radio.generateMipmaps = false
  radio.minFilter = T.LinearFilter
  display(consolePanel, radio, 0, 0, 0.017, 0.269, 0.154)
  function dashboard(car: Car, radar: HTMLCanvasElement, hour: number, km: boolean) {
    const c = radio.image.getContext('2d') as CanvasRenderingContext2D
    const model = kind === 'suv' ? 'MESA' : kind === 'supercar' ? 'VOLTA S' : 'SUNBURST'
    c.fillStyle = '#101923'
    c.fillRect(0, 0, 640, 320)
    c.drawImage(radar, 0, 0, 320, 320)
    c.fillStyle = '#ffffff'
    c.font = 'bold 37px Arial'
    c.fillText(district(car.pos), 342, 145, 281)
    c.font = 'bold 27px Arial'
    c.fillStyle = '#89d1ea'
    c.fillText(
      'NAV    /    ' +
        String(Math.floor(hour)).padStart(2, '0') +
        ':' +
        String(Math.floor((hour % 1) * 60)).padStart(2, '0'),
      342,
      58,
    )
    c.fillStyle = '#9aa9bd'
    c.fillRect(342, 182, 258, 2)
    c.fillStyle = '#ece5db'
    c.font = 'bold 26px Arial'
    c.fillText(model, 342, 232)
    c.fillStyle = '#65c5cf'
    c.font = 'bold 25px Arial'
    const bearing = Math.round(((((-car.yaw * 180) / Math.PI) % 360) + 360) % 360) % 360
    c.fillText(
      ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW', 'N'][Math.round(bearing / 45)] +
        '   ' +
        bearing +
        '°    ' +
        (km ? 'KM/H' : 'MPH'),
      342,
      281,
    )
    radio.needsUpdate = true
  }
  const screenWeather = glassWeather(mounted, kind === 'suv')
  const gauges = canvasTexture(768, 256, () => {})
  gauges.generateMipmaps = false
  gauges.minFilter = T.LinearFilter
  const screen = display(mounted, gauges, -0.383, 0.762, -0.495, 0.381, 0.127)
  screen.rotation.x = -0.21
  const rear = group(mounted, -0.087, kind === 'suv' ? 1.258 : 1.172, -0.392)
  bevel(rear, black, 0, 0, 0, 0.254, 0.086, 0.032, 0.015)
  box(
    rear,
    charcoal,
    0,
    kind === 'suv' ? 0.095 : 0.048,
    -0.015,
    0.016,
    kind === 'suv' ? 0.168 : 0.062,
    0.021,
  )
  const mirror = shape(
    rear,
    new T.PlaneGeometry(0.231, 0.065),
    new T.MeshBasicMaterial({ color: 0x647483 }),
    0,
    0,
    0.017,
  )
  mirror.castShadow = false
  mirror.visible = false
  const sides = [-1, 1].map((s) => {
    const geo = new T.CircleGeometry(1, 36)
    const side = shape(
      mounted,
      geo,
      new T.MeshBasicMaterial({ color: 0xf3eee5 }),
      s * 1.055,
      kind === 'suv' ? 0.971 : 0.88,
      -0.563,
      0.099,
      0.042,
      1,
    )
    side.rotation.y = -s * 0.29
    side.castShadow = false
    side.receiveShadow = false
    return side
  })
  bake(trim)
  let last = '',
    mapTime = -1
  function update(
    car: Car,
    km: boolean,
    inside: boolean,
    near: boolean,
    radar: HTMLCanvasElement,
    time: number,
    hour: number,
    rain: number,
    dt: number,
  ) {
    mounted.visible = near
    wheel.rotation.z = wheelAngle(car.steer)
    screen.visible = mirror.visible = inside
    sides.forEach((s) => (s.visible = inside))
    screenWeather.update(inside, rain, time, dt)
    if (!inside) {
      mapTime = -1
      return
    }
    if (time - mapTime > 0.105) {
      mapTime = time
      dashboard(car, radar, hour, km)
    }
    glow.color.setHex(accent).multiplyScalar(hour < 6.35 || hour > 18.4 ? 0.98 : 0.37)
    const key = Math.round(car.speed * 10) + '/' + km + '/' + car.braking
    if (last !== key) {
      last = key
      cluster(gauges.image.getContext('2d')!, car, km)
      gauges.needsUpdate = true
    }
  }
  return { mounted, wheel, mirror, sides, screen, update, screenWeather, radio }
}
