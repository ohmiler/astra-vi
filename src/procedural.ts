import * as T from 'three'
import { random, clamp } from './math'

export function roadSurface(walk: boolean) {
  const N = 512,
    count = N * N,
    rand = random(walk ? 120 : 218)
  const height = new Float32Array(count)
  const paint = new Uint8Array(count * 4),
    normal = new Uint8Array(count * 4)
  // Accumulate periodic bands of aggregate, silt and stains.
  for (let step = 1; step <= 64; step *= 2) {
    const dim = N / step,
      values = Float32Array.from({ length: dim * dim }, () => rand() - 0.5)
    const amp = 1 / Math.pow(step, 0.47)
    for (let y = 0; y < N; y++) {
      const lo = Math.floor(y / step) * dim,
        hi = (lo + dim) % (dim * dim),
        v = (y / step) % 1
      for (let x = 0; x < N; x++) {
        const l = Math.floor(x / step),
          r = (l + 1) % dim,
          u = (x / step) % 1
        height[x + y * N] +=
          amp *
          ((values[lo + l] * (1 - u) + values[lo + r] * u) * (1 - v) +
            (values[hi + l] * (1 - u) + values[hi + r] * u) * v)
      }
    }
  }
  for (let j = 0; j < count; j++) {
    const x = j % N,
      y = Math.floor(j / N)
    const grout = walk && (x % 128 < 1 || y % 128 < 1)
    const wear = walk ? Math.sin(Math.floor(x / 128) * 17 + Math.floor(y / 128) * 3) * 4 : 0
    height[j] -= grout ? 1.1 : 0
    const val = (walk ? 125 : 88) + wear + height[j] * (walk ? 31 : 59) + (rand() < 0.02 ? 24 : 0)
    paint.set(
      [clamp(val + 4, 4, 247), clamp(val, 4, 247), clamp(val - (walk ? 7 : 2), 4, 247), 255],
      j * 4,
    )
  }
  for (let j = 0; j < count; j++) {
    const i = j * 4,
      x = j % N
    normal[i] = clamp(
      128 + 45 * (height[j - x + ((x + 511) % N)] - height[j - x + ((x + 1) % N)]),
      1,
      254,
    )
    normal[i + 1] = clamp(128 + 45 * (height[(j + count - N) % count] - height[(j + N) % count]), 1, 254)
    normal[i + 2] = 250
    normal[i + 3] = 255
  }
  function make(bytes: Uint8Array) {
    const map = new T.DataTexture(bytes, N, N)
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 4
    map.generateMipmaps = true
    map.minFilter = T.LinearMipmapLinearFilter
    map.magFilter = T.LinearFilter
    map.needsUpdate = true
    return map
  }
  const albedo = make(paint)
  albedo.colorSpace = T.SRGBColorSpace
  return { surfaceAlbedo: { value: albedo }, surfaceNormal: { value: make(normal) } }
}

// Prefiltered by Three for metal and glazing. The horizon includes an analytic skyline.
export function environment() {
  const W = 512,
    H = 256,
    bytes = new Uint16Array(W * H * 4),
    rand = random(38)
  const blocks = Array.from({ length: 48 }, () => 0.045 + rand() ** 3 * 0.14)
  for (let y = 0; y < H; y++) {
    const v = y / H - 0.5
    for (let x = 0; x < W; x++) {
      const u = x / W,
        building = blocks[Math.floor(u * 48)]
      const fill = v < 0 ? 0.089 : v < building ? 0.122 : 0.54 + 0.33 * Math.exp(-v * 4)
      const sun = 15 * Math.exp(-((u - 0.24) ** 2 + (v - 0.09) ** 2) * 1400)
      const glint = v > 0.014 && v < building && (x % 10 === 1 || y % 5 === 2) ? 0.42 : 0
      const bands = 0.18 * Math.sin(x * 0.042 + y * 0.089) ** 6
      const val = fill + glint + bands
      const c = [val * 0.77 + sun, val * 0.9 + 0.66 * sun, val * 1.19 + 0.39 * sun, 1]
      for (let k = 0; k < 4; k++) bytes[(x + y * W) * 4 + k] = T.DataUtils.toHalfFloat(c[k])
    }
  }
  const env = new T.DataTexture(bytes, W, H, T.RGBAFormat, T.HalfFloatType)
  env.mapping = T.EquirectangularReflectionMapping
  env.needsUpdate = true
  env.magFilter = env.minFilter = T.LinearFilter
  return env
}
