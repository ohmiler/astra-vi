import { open } from './browser.mjs'
import assert from 'node:assert/strict'
const { browser, page, shot } = await open(1366, 768, 5173, 'assets')
const key = async (k) => page.keyboard.press(k)
await key('e')
await page.click('#accept')
await key('f')
await page.waitForFunction(() => window.sim.player.car)
await page.evaluate(() => {
  const s = window.sim
  s.jobs.index = 1
  s.jobs.phase = 'Rolling'
  s.jobs.left = 0.9
})
await key('m')
const read = () => page.evaluate(() => window.sim.jobs.left)
const before = await read()
await page.waitForTimeout(1100)
assert.equal(await read(), before)
await key('m')
await page.click('#retry', { timeout: 5000 })
assert.equal(await page.evaluate(() => window.sim.jobs.phase), 'Armed')
await key('Escape')
await page.click('#cancel')
await page.evaluate(() => {
  const s = window.sim
  s.jobs.start('Heat')
  s.jobs.held = 0.69
  const d = s.traffic.drivers[10],
    car = s.cars[0]
  car.reset(car.pos.clone().set(-7, 0, -4), 0)
  const lane = s.roads.find((r) => r.a.x === 0 && r.a.z === 36 && r.b.z === -48)
  d.place(lane.b, lane.a, 41 / 84, car.pos)
  d.speed = 0
})
await page.waitForFunction(() => window.sim.jobs.job === undefined, null, { timeout: 6000 })
assert.equal(await page.evaluate(() => window.sim.jobs.job), undefined)
console.log(
  'held',
  await page.evaluate(() => [window.sim.jobs.chase, document.querySelector('#toast').textContent]),
)
await page.evaluate(() => {
  const s = window.sim
  if (s.jobs.job) s.jobs.end('Cancelled')
  s.player.car = undefined
  s.player.shape.setEnabled(true)
})
for (const [x, z, y, tx, tz, ty] of [
  [15, 3, 0, 25, -19, 3.6],
  [-67, -354, 0, -64, -418, 28],
  [-88, -489, 8.72, 39, -540.9, 89],
]) {
  await page.evaluate(
    ([x, z, y, tx, tz, ty]) => {
      const { player, view } = window.sim
      player.place(player.pos.clone().set(x, y + 0.08, z))
      view.look = Math.atan2(x - tx, z - tz)
      view.pitch = -Math.atan2(ty - y - 1.2, Math.hypot(tx - x, tz - z))
    },
    [x, z, y, tx, tz, ty],
  )
  await page.waitForTimeout(330)
  await key('p')
  const download = page.waitForEvent('download', { timeout: 4000 })
  await key('Enter')
  await download
  await page.waitForTimeout(240)
  console.log(
    'visit',
    await page.evaluate(() => [
      window.sim.wallet.data.visits,
      document.querySelector('#toast').textContent,
    ]),
  )
}
await page.evaluate(() => {
  const s = window.sim
  s.wallet.reward('qa', 900)
  s.player.place(s.player.pos.clone().set(-51, 0.08, -16))
})
await page.waitForTimeout(240)
await key('e')
await page.click('#models button:nth-child(3)')
await page.click('#buy')
await page.waitForTimeout(450)
console.log(
  'purchase',
  await page.evaluate(() => [
    window.sim.wallet.data.owned,
    window.sim.player.car?.kind,
    window.sim.wallet.data.money,
    document.querySelector('#error')?.textContent,
  ]),
)
await page.reload()
await page.waitForFunction(() => !!window.sim)
assert.equal(await page.evaluate(() => window.sim.wallet.data.money), 50)
assert.equal(await page.evaluate(() => window.sim.wallet.data.selected), 'suv')
assert.equal(await page.evaluate(() => window.sim.jobs.job), undefined)
await browser.close()
