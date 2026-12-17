import { open } from './browser.mjs'
import assert from 'node:assert/strict'
const { page, browser, shot } = await open()
try {
  await page.keyboard.press('f')
  await page.waitForFunction(() => !!window.sim.player.car)
  const park = async (x, z) =>
    page.evaluate(
      ([x, z]) => {
        const c = window.sim.player.car
        c.reset(c.pos.clone().set(x, 0, z), 0)
      },
      [x, z],
    )
  await park(5.35, 78)
  await page.waitForTimeout(460)
  await page.keyboard.press('e')
  await page.click('#accept')
  await page.waitForFunction(() => window.sim.jobs.phase === 'Dropoff')
  await page.keyboard.press('x')
  await page.mouse.move(275, 365)
  await page.mouse.down()
  await page.mouse.move(881, 357, { steps: 11 })
  await page.waitForTimeout(280)
  await shot('passenger')
  assert.ok(
    await page.evaluate(
      () =>
        window.sim.visitor.root.visible &&
        window.sim.visitor.root.position.distanceTo(window.sim.player.car.pos) < 1.1,
    ),
  )
  await page.mouse.up()
  await page.keyboard.press('x')
  await park(-206, -310)
  await page.waitForFunction(() => window.sim.wallet.data.money === 150, null, { timeout: 4200 })
  await page.reload()
  await page.waitForFunction(() => !!window.sim)
  assert.equal(await page.evaluate(() => window.sim.wallet.data.money), 150)
  console.log('Harbor Ride seated passenger, parked and paid $150 after reload')
  await page.evaluate(() => {
    const s = window.sim
    const r = s.roads.find((r) => r.a.x === 0 && r.a.z === -48 && r.b.z === -120)
    s.traffic.drivers[0].place(r.a, r.b, 0.23)
    s.player.place(r.a.clone().set(10.06, 0, -80.94))
    s.view.look = 1.56
    s.view.pitch = 0.14
    s.view.wait = 30
  })
  await page.waitForFunction(() => window.sim.traffic.drivers[0].stopClock > 1, null, {
    timeout: 14000,
  })
  assert.equal(await page.evaluate(() => window.sim.traffic.commuter.root.visible), true)
  await page.waitForFunction(() => window.sim.traffic.drivers[0].stopClock > 1.62)
  await shot('bus-stop')
  await page.waitForFunction(() => window.sim.traffic.drivers[0].served, null, { timeout: 4000 })
  assert.equal(
    await page.evaluate(
      () => window.sim.traffic.boarded && !window.sim.traffic.commuter.root.visible,
    ),
    true,
  )
  console.log('bus stop dwell completed with commuter')
} finally {
  await browser.close()
}
