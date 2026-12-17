import { open } from './browser.mjs'
import { track, pilot } from './drive.mjs'
import { writeFileSync } from 'node:fs'
const height = Number(process.argv[2] || 1080),
  width = (height * 16) / 9
const { browser, page } = await open(width, height, 4270)
await page.waitForTimeout(2600)
// Run each sample against the same opening traffic timeline as the route tests.
// Re-open after warming shader caches, then take control after the first block loads.
await page.reload()
await page.waitForSelector('#load', { state: 'hidden' })
await page.waitForTimeout(700)
await page.keyboard.press('e')
await page.click('#accept')
await page.keyboard.press('f')
await page.waitForFunction(() => !!window.sim.player.car)
await page.evaluate(() => {
  const sim = window.sim
  sim.setHour(17.8)
  const start = performance.now()
  let prev = start
  window.samples = []
  const sample = (now) => {
    const c = sim.cars[0],
      r = sim.view.renderer.info.render
    if (now > prev) window.samples.push([now - start, now - prev, c.pos.z, r.calls, r.triangles])
    prev = now
    if (now - start < 60000) requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample)
})
const path = track('roof'),
  held = new Set()
let start = Date.now(),
  n = 0
while (Date.now() - start < 92500) {
  const [x, z, yaw, v, phase, obstacles] = await page.evaluate(() => {
    const c = window.sim.cars[0]
    return [
      c.pos.x,
      c.pos.z,
      c.yaw,
      c.speed,
      window.sim.jobs.phase,
      window.sim.traffic.drivers
        .filter((d) => d.active && d.pos.distanceTo(c.pos) < 12)
        .map((d) => [d.pos.x.toFixed(1), d.pos.z.toFixed(1), d.speed.toFixed(1)]),
    ]
  })
  if (phase === 'Resolved' && Date.now() - start >= 60500) break
  if (n++ % 115 === 0)
    console.log(
      (Date.now() - start) / 1000,
      Math.floor(x),
      Math.floor(z),
      Math.floor(v),
      phase,
      obstacles,
    )
  const [turn, gas, brake] = pilot(path, x, z, yaw, v, 11.9)
  const next = new Set(
    [
      turn > 0 ? 'a' : turn < 0 ? 'd' : '',
      gas > 0 ? 'w' : gas < 0 ? 's' : '',
      brake ? 'Space' : '',
    ].filter(Boolean),
  )
  for (const key of held)
    if (!next.has(key)) {
      held.delete(key)
      await page.keyboard.up(key)
    }
  for (const key of next)
    if (!held.has(key)) {
      held.add(key)
      await page.keyboard.down(key)
    }
  await page.waitForTimeout(48)
}
const { samples, end } = await page.evaluate(() => {
  const s = window.sim,
    c = s.cars[0],
    r = s.view.renderer
  return {
    samples: window.samples,
    end: {
      pos: c.pos,
      phase: s.jobs.phase,
      hits: c.hits,
      time: s.jobs.time,
      balance: s.wallet.data.money,
      size: [r.domElement.width, r.domElement.height],
      preset: s.climate.preset,
    },
  }
})
const stats = (data) => {
  const d = data.map((v) => v[1]).sort((a, b) => a - b)
  return {
    frames: d.length,
    median: d[Math.floor(d.length * 0.5)],
    p95: d[Math.floor(d.length * 0.95)],
    avgCalls: Math.round(data.reduce((a, b) => a + b[3], 0) / data.length),
    avgTriangles: Math.round(data.reduce((a, b) => a + b[4], 0) / data.length),
  }
}
const result = {
  height,
  end,
  duration: samples.at(-1)[0],
  total: stats(samples),
  luma: stats(samples.filter((r) => r[2] > -185)),
  key: stats(samples.filter((r) => r[2] <= -185 && r[2] > -370)),
  arch: stats(samples.filter((r) => r[2] <= -370 && r[2] > -470)),
  prism: stats(samples.filter((r) => r[2] <= -470)),
}
console.log(result)
writeFileSync('output/playwright/bench-' + height + '.json', JSON.stringify(result, null, 2))
await browser.close()
if (!result.arch.frames || !result.prism.frames || end.phase !== 'Resolved' || end.balance !== 850)
  process.exitCode = 1
