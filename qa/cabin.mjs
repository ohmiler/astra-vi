import { open } from './browser.mjs'
import assert from 'node:assert/strict'
const { browser, page, shot } = await open()
try {
  await shot('calder')
  await page.keyboard.press('x')
  await page.waitForTimeout(280)
  await shot('portrait')
  await page.keyboard.press('x')
  await page.keyboard.press('f')
  await page.waitForFunction(() => !!window.sim.player.car)
  await page.waitForTimeout(550)
  await shot('yellow')
  await page.keyboard.press('x')
  await page.waitForTimeout(500)
  await shot('cockpit')
  await page.keyboard.down('w')
  await page.waitForFunction(() => window.sim.cars[0].speed > 6, null, { timeout: 7000 })
  await page.keyboard.down('d')
  await page.waitForFunction(() => window.sim.models[0].controls.wheel.rotation.z < -0.68, null, {
    timeout: 2000,
  })
  await shot('steering')
  console.log(
    await page.evaluate(() => {
      const { cars, view, models } = window.sim
      return [
        view.interior,
        cars[0].speed,
        models[0].controls.wheel.rotation.z,
        view.renderer.info.render,
      ]
    }),
  )
  await page.keyboard.up('d')
  await page.keyboard.up('w')
  await page.keyboard.down('Space')
  await page.waitForFunction(() => Math.abs(window.sim.cars[0].speed) < 0.1, null, { timeout: 5000 })
  await page.keyboard.up('Space')
  await page.keyboard.press('x')
  await page.waitForFunction(() => !window.sim.view.interior)
  await page.keyboard.press('f')
  await page.waitForTimeout(940)
  assert.equal(await page.evaluate(() => window.sim.player.car === undefined), true)
} finally {
  await browser.close()
}
