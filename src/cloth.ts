import * as T from 'three'
import { canvasTexture } from './art'
import { random } from './math'

// Draw an original two-colour rayon print, including seams across the repeat boundary.
export function rayon() {
  const rand = random(825)
  const map = canvasTexture(1024, 1024, (c) => {
    c.fillStyle = '#224d6b'
    c.fillRect(0, 0, 1024, 1024)
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 5; i++) {
        const x = (i + (j % 2) * 0.45) * 204.8,
          y = j * 204.8
        const spin = (rand() - 0.5) * 1.15,
          scale = 0.64 + rand() * 0.6
        const ink = rand() > 0.56 ? '#659190' : '#3c7085'
        for (const a of [-1024, 0, 1024])
          for (const b of [-1024, 0, 1024]) {
            if (x + a < -133 || x + a > 1157 || y + b < -150 || y + b > 1174) continue
            c.save()
            c.translate(x + a, y + b)
            c.rotate(spin)
            c.scale(scale, scale)
            c.fillStyle = ink
            c.strokeStyle = ink
            c.beginPath()
            c.moveTo(0, 0)
            c.quadraticCurveTo(-22, 49, -18, 124)
            c.lineTo(-9, 123)
            c.quadraticCurveTo(-17, 52, 2, 0)
            c.fill()
            for (let k = 0; k < 8; k++) {
              c.save()
              c.rotate(k * 0.69 - 2.5)
              const len = 49 + Math.cos(k * 2) * 15
              c.beginPath()
              c.moveTo(0, 0)
              c.quadraticCurveTo(36, -42, len + 15, 4)
              c.lineWidth = 3
              c.stroke()
              for (let h = 1; h < 16; h++) {
                const u = h / 16,
                  v = Math.sin(u * Math.PI)
                const X = u * (len + 15),
                  Y = -80 * u * (1 - u)
                c.beginPath()
                c.moveTo(X, Y)
                c.lineTo(X + 7, Y + 15 * v)
                c.lineTo(X + 4, Y)
                c.lineTo(X + 3, Y - 9 * v)
                c.closePath()
                c.fill()
              }
              c.restore()
            }
            c.restore()
          }
      }
    const pixel = c.getImageData(0, 0, 1024, 1024)
    for (let i = 0; i < pixel.data.length; i += 4) {
      const grain = (rand() - 0.5) * 12 + ((i / 4 + Math.floor(i / 4096)) % 2) * 3
      for (let k = 0; k < 3; k++) pixel.data[i + k] += grain
    }
    c.putImageData(pixel, 0, 0)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return new T.MeshStandardMaterial({
    map,
    color: 0xffffff,
    roughness: 0.79,
    side: T.DoubleSide,
    vertexColors: true,
  })
}
