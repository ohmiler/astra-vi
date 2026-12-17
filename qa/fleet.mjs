import { open } from './browser.mjs'
import assert from 'node:assert/strict'
const { page, browser, shot } = await open()
try {
  await page.waitForFunction(() => window.sim.cars.some((c) => c.kind === 'supercar'))
  for (const kind of ['suv', 'supercar']) {
    await page.evaluate((kind) => {
      const { cars, player } = window.sim
      if (player.car) player.car.reset(player.car.pos.clone().set(-128, 0, -319), 0)
      const c = cars.find((v) => v.kind === kind)
      player.car = c
      player.shape.setEnabled(false)
      c.reset(c.pos.clone().set(1, 0, -52), 0)
    }, kind)
    await page.waitForTimeout(520)
    await page.keyboard.press('x')
    await page.waitForFunction(() => window.sim.view.interior)
    await page.waitForTimeout(360)
    await shot(kind + '-driver')
    await page.keyboard.down('w')
    await page.waitForFunction(() => window.sim.player.car.speed > 4, null, { timeout: 6500 })
    await page.keyboard.up('w')
    await page.keyboard.press('x')
    await page.waitForFunction(() => !window.sim.view.interior)
    await page.waitForTimeout(410)
    await shot(kind + '-chase')
    assert.equal(await page.evaluate(() => window.sim.rae.head.visible), true)
    console.log(kind, 'driver / chase passed')
  }
} finally {
  await browser.close()
}
