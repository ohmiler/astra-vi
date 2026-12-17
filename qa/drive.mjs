export function track(name) {
  const n = [
    [1, -23],
    [2, -90],
    [2, -135],
    [1, -162],
    [-10, -183],
    [-41, -203],
    [-53, -221],
    [-54, -250],
  ]
  if (name === 'marina') return [...n, [-54, -305], [-69, -315], [-190, -314], [-206, -310]]
  if (name === 'south')
    return [
      [-162, 196],
      [-215, 196],
      [-402, 196],
      [-478, 196],
    ]
  if (name === 'tunnel')
    return [
      [-124, -396],
      [-90, -396],
      [-56, -396],
      [-23, -396],
    ]
  if (name === 'sprint')
    return [
      [-486, 109],
      [-497, 96],
      [-620, 95],
      [-626, 102],
      [-624, 121],
      [-624, 192],
      [-614, 198],
      [-490, 197],
      [-484, 192],
      [-484, 181],
      [-485, 120],
    ]
  if (name === 'after')
    return [
      [-618, 111],
      [-617, 102],
      [-620, 95],
      [-630, 95],
      [-730, 96],
      [-742, 108],
      [-742, 203],
    ]
  return [
    ...n,
    [-54, -355],
    [-54, -438],
    [-56, -515],
    ...Array.from({ length: 16 }, (_, i) => [
      -80 + 24 * Math.cos(((i + 1) * Math.PI) / 16),
      -516 - 24 * Math.sin(((i + 1) * Math.PI) / 16),
    ]),
    [-104, -486],
  ]
}
export function pilot(path, x, z, yaw, v, limit = 13) {
  const dist = (q) => Math.hypot(x - q[0], z - q[1])
  while (path.length > 1 && dist(path[0]) < Math.max(6, Math.abs(v) * 0.82)) path.shift()
  const d = dist(path[0]),
    target = Math.atan2(x - path[0][0], z - path[0][1]),
    a = Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw))
  let speed = Math.min(limit, path.length === 1 ? Math.sqrt(11 * Math.max(0, d - 1.2)) : 999)
  if (Math.abs(a) > 0.58) speed = Math.min(6, speed)
  if (path.length === 1 && d < 3) return [0, 0, true]
  return [Math.abs(a) > 0.069 ? Math.sign(a) : 0, v < speed ? 1 : v > speed + 1 ? -1 : 0, false]
}
