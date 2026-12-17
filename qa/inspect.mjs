import { open } from './browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
const { page, browser } = await open()
const folder = 'output/' + (process.argv[2] ?? 'v5')
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text().slice(0, 180))
})
try {
  for (const [width, height] of [
    [1366, 768],
    [1920, 1080],
    [2560, 1440],
  ]) {
    const out = folder + '/' + width
    mkdirSync(out, { recursive: true })
    await page.setViewportSize({ width, height })
    await page.reload()
    await page.waitForFunction(() => window.sim?.view.renderer.info.render.frame > 12)
    await page.waitForTimeout(990)
    const stats = await page.evaluate(() => {
      const view = window.sim.view,
        r = view.renderer
      return {
        width: r.domElement.width,
        height: r.domElement.height,
        pixelRatio: r.getPixelRatio(),
        shadowSize: view.sun.shadow.mapSize.x,
        ...r.info.render,
        ...r.info.memory,
        hud: ['hint', 'radar', 'status', 'prompt'].map((id) => {
          const { x, y, width, height } = document.getElementById(id).getBoundingClientRect()
          return { id, x, y, width, height }
        }),
      }
    })
    const png = PNG.sync.read(await page.screenshot({ path: out + '/desktop.png' }))
    let sum = 0,
      sum2 = 0
    for (let i = 0; i < png.data.length; i += 4) {
      const y = (0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2]) / 255
      sum += y
      sum2 += y * y
    }
    const mean = sum / (width * height)
    const report = {
      viewport: [width, height],
      stats,
      mean,
      lumaDeviation: Math.sqrt(sum2 / (width * height) - mean * mean),
      errors,
    }
    writeFileSync(out + '/metrics.json', JSON.stringify(report, null, 2))
    console.log(
      width,
      stats.calls,
      stats.triangles,
      stats.geometries,
      stats.textures,
      report.lumaDeviation,
    )
    assert.ok(report.lumaDeviation > 0.07 && stats.calls > 0)
    assert.ok(
      stats.hud.every(
        (el) =>
          el.x >= -1 && el.y >= -1 && el.x + el.width <= width + 1 && el.y + el.height <= height + 1,
      ),
    )
    assert.equal(errors.length, 0)
  }
} finally {
  await browser.close()
}
