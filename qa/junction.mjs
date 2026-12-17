import { open } from './browser.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
const { browser, page } = await open()
try {
  const result = await page.evaluate(() => {
    const { traffic, step, player, roads } = window.sim
    const lane = roads.find((r) => r.a.x === 0 && r.a.z === 36 && r.b.z === -48)
    const bus = traffic.drivers[0]
    const walkers = [traffic.walkers[1], traffic.walkers[3]].map(({ actor }) => actor.root.position)
    const side = walkers.map((p) => Math.sign(p.x))
    const crossed = [false, false]
    let minGap = Infinity,
      maxDelta = 0,
      turn = 0
    let last = bus.pos.clone()
    for (let i = 0; i < 2400; i++) {
      step()
      if (bus.active) {
        turn = Math.max(turn, Math.abs(bus.yaw))
        if (last.distanceTo(player.pos) < 150) maxDelta = Math.max(maxDelta, last.distanceTo(bus.pos))
      }
      last.copy(bus.pos)
      walkers.forEach((p, k) => {
        if (p.x * side[k] < -8.7) crossed[k] = true
        for (const d of traffic.drivers) {
          if (!d.active || Math.abs(p.x) > 7.9) continue
          const local = p.clone().sub(d.pos).applyAxisAngle({ x: 0, y: 1, z: 0 }, -d.yaw)
          const gap = Math.hypot(
            Math.max(0, Math.abs(local.x) - (d.bus ? 1.23 : 0.94)),
            Math.max(0, Math.abs(local.z) - (d.bus ? 4.72 : 2.11)),
          )
          minGap = Math.min(minGap, gap)
        }
      })
    }
    return { street: lane.id, crossed, minGap, maxDelta, turn, bus: bus.pos, walkers }
  })
  console.log(result)
  writeFileSync('output/playwright/crosswalk.json', JSON.stringify(result, null, 2))
  assert.ok(result.crossed.some(Boolean))
  assert.ok(result.minGap > 0.27 && result.maxDelta < 0.24)
} finally {
  await browser.close()
}
