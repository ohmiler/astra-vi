import { open } from './browser.mjs'
import assert from 'node:assert/strict'
const { page, browser, shot } = await open()
const issues = []
page.on('console', (m) => {
  if (m.type() === 'error') issues.push(m.text().slice(0, 380))
})
page.on('pageerror', (e) => issues.push(e.message))
try {
  await page.keyboard.press('e')
  await page.click('#accept')
  await page.keyboard.press('f')
  await page.waitForFunction(() => !!window.sim.player.car)
  await page.keyboard.press('x')
  await page.waitForTimeout(610)
  await shot('dashboard')
  await page.evaluate(() => {
    const { cars, climate, setHour } = window.sim
    const c = cars[0]
    c.reset(c.pos.clone().set(2, 0, -57), 0)
    climate.forced = 'rain'
    setHour(18.55)
  })
  await page.waitForFunction(() => window.sim.models[0].controls.screenWeather.plane.visible)
  await page.waitForFunction(
    () => window.sim.models[0].controls.screenWeather.arms[0].rotation.z > 1.25,
  )
  await shot('downpour')
  await page.waitForFunction(
    () => window.sim.models[0].controls.screenWeather.arms[0].rotation.z < 0.17,
  )
  // Wait until vehicles on the passenger side clear the window for the mirror view.
  await page.waitForFunction(
    () => {
      const { cars, traffic } = window.sim
      return traffic.drivers.every(
        (d) => !d.active || d.pos.x < cars[0].pos.x || Math.abs(d.pos.z - cars[0].pos.z) > 9,
      )
    },
    null,
    { timeout: 15000 },
  )
  await page.mouse.move(600, 390)
  await page.mouse.down()
  await page.mouse.move(810, 430, { steps: 8 })
  await shot('side-mirror')
  await page.mouse.up()
  await page.evaluate(() => (window.sim.climate.forced = 'clear'))
  await page.waitForFunction(
    () =>
      !window.sim.models[0].controls.screenWeather.plane.visible &&
      window.sim.models[0].controls.screenWeather.arms[0].rotation.z < 0.025,
  )
  assert.equal(
    await page.evaluate(() =>
      window.sim.models[0].controls.sides.every(
        (m, i) =>
          m.material.map === window.sim.view.sideTargets[i].texture &&
          m.material.map !== window.sim.view.rearTarget.texture,
      ),
    ),
    true,
  )
  const mirrors = await page.evaluate(() => {
    const { view } = window.sim
    return [view.rearTarget, ...view.sideTargets].map((target) => {
      const pixels = new Uint8Array(target.width * target.height * 4)
      view.renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels)
      return pixels.reduce((hash, n) => Math.imul(hash ^ n, 16777619), 2166136261)
    })
  })
  assert.equal(new Set(mirrors).size, 3)
  console.log('Rear, left and right pixel hashes', mirrors)
  assert.equal(issues.length, 0)
  console.log('GPS and mirrors active. Rain, sweep, parked wiper verified.')
} finally {
  console.log(issues)
  await browser.close()
}
