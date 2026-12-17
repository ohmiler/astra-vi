import { open } from './browser.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
const { browser, page, shot } = await open()
try {
  await page.evaluate(() => {
    window.stats = {
      enter: 0,
      exit: 0,
      door: 0,
      air: 0,
      landing: 0,
      sprint: 0,
      low: 9,
      high: -9,
      phases: [],
      bad: 0,
    }
    function frame() {
      const { player: p, view, rae, cars } = window.sim,
        g = p.gait,
        s = window.stats
      if (p.seatBlend > 0.02 && p.seatBlend < 0.98) {
        if (p.boarding) s.enter++
        if (p.exiting) s.exit++
      }
      s.door = Math.max(s.door, Math.abs(cars[0].door))
      s.air = Math.max(s.air, g.air)
      s.landing = Math.max(s.landing, g.landing)
      if (!p.boarding && !p.exiting) {
        s.sprint = Math.max(s.sprint, g.run)
        if (g.run > 0.95 && g.air < 0.05) {
          s.low = Math.min(s.low, rae.limbs[0].leg.rotation.x)
          s.high = Math.max(s.high, rae.limbs[0].leg.rotation.x)
        }
      }
      if (!Number.isFinite(view.dist) || !Number.isFinite(rae.hips.position.y)) s.bad++
      requestAnimationFrame(frame)
    }
    frame()
  })
  await page.keyboard.press('f')
  await page.waitForFunction(() => window.sim.player.seatBlend > 0.11)
  await shot('entry')
  await page.waitForFunction(() => !!window.sim.player.car)
  await page.waitForTimeout(380)
  await page.keyboard.press('f')
  await page.waitForFunction(() => !!window.sim.player.exiting)
  await shot('exit')
  await page.waitForFunction(() => !window.sim.player.exiting)
  await page.keyboard.down('w')
  await page.waitForTimeout(750)
  await shot('walk')
  await page.keyboard.down('Shift')
  await page.waitForTimeout(1060)
  await shot('run')
  await page.keyboard.press('Space')
  await page.waitForFunction(() => window.sim.player.gait.air > 0.8)
  await shot('jump')
  await page.waitForTimeout(820)
  await page.keyboard.up('Shift')
  await page.keyboard.up('w')
  await page.waitForTimeout(770)
  const result = await page.evaluate(() => ({
    ...window.stats,
    pos: window.sim.player.pos,
    walking: !window.sim.player.car && window.sim.player.shape.isEnabled(),
    ground: window.sim.player.ground,
  }))
  console.log(result)
  writeFileSync('output/playwright/motion.json', JSON.stringify(result, null, 2))
  assert.ok(
    result.air > 0.9 && result.landing > 0.4 && result.sprint > 0.95 && result.high - result.low > 0.35,
  )
  assert.ok(
    result.door > 0.9 &&
      result.enter > 0 &&
      result.exit > 0 &&
      result.walking &&
      result.ground &&
      !result.bad,
  )
} finally {
  await browser.close()
}
