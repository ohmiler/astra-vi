import { open } from './browser.mjs'
import assert from 'node:assert/strict'
const { browser, page, shot } = await open(1366, 768)
const press = (key) => page.keyboard.press(key)
const run = async (key, t) => {
  await page.keyboard.down(key)
  await page.waitForTimeout(t)
  await page.keyboard.up(key)
}
const place = async (x, z) =>
  page.evaluate(
    ([x, z]) => {
      const { player, view } = window.sim
      player.place(player.pos.clone().set(x, 0.05, z))
      view.pitch = 0.15
      view.look = 0
    },
    [x, z],
  )
await press('h')
await run('w', 430)
assert.ok(await page.locator('#hud').isHidden())
await press('h')
await page.mouse.move(775, 426)
await page.mouse.down()
await page.mouse.move(878, 466, { steps: 5 })
await page.mouse.up()
await press('p')
const before = await page.evaluate(() => [
  window.sim.view.camera.position.toArray(),
  window.sim.player.pos.toArray(),
])
await run('w', 450)
await press('Escape')
const end = await page.evaluate(() => [
  window.sim.view.camera.position.toArray(),
  window.sim.player.pos.toArray(),
])
console.log('photo', before, end)
await place(-12, 14)
await page.waitForTimeout(200)
await press('f')
await page.waitForTimeout(1150)
console.log(
  'bike',
  await page.evaluate(() => [
    window.sim.player.pos,
    window.sim.player.car?.kind,
    window.sim.cars[1].pos,
    document.querySelector('#toast').textContent,
  ]),
)
await page.waitForFunction(() => window.sim.player.car?.kind === 'bike', null, { timeout: 2500 })
await run('w', 1000)
await run('Space', 1050)
await shot('bike')
await press('f')
await page.waitForTimeout(250)
assert.equal(await page.evaluate(() => !!window.sim.player.car), false)
await place(-52, -14)
await page.waitForTimeout(230)
await press('e')
await page.click('#models button:nth-child(3)')
await shot('garage')
await page.click('#buy')
assert.match(await page.locator('#error').textContent(), /Insufficient/)
await page.click('#back')
await place(-11, 0)
await page.waitForTimeout(200)
await press('f')
await page.waitForFunction(() => window.sim.player.car?.kind === 'coupe')
// Playwright normally emulates focus even on background pages. Release the
// override before testing the browser's own foreground/background transition.
const browserSession = await page.context().newCDPSession(page)
await page.bringToFront()
await browserSession.send('Emulation.setFocusEmulationEnabled', { enabled: false })
const focused = await page.evaluate(() => document.hasFocus())
if (!focused) {
  await browserSession.send('Emulation.setFocusEmulationEnabled', { enabled: true })
  if (await page.locator('#resume').isVisible()) await page.click('#resume')
}
await page.keyboard.down('w')
await page.waitForTimeout(420)
assert.ok(await page.evaluate(() => window.sim.player.car.speed > 0))
const tab = await page.context().newPage()
await tab.bringToFront()
await page.waitForTimeout(320)
console.log(
  'Focus before and during tab change',
  focused,
  await page.evaluate(() => [document.hasFocus(), document.hidden, window.sim.input.held.size]),
)
if (!(await page.locator('#resume').isVisible())) {
  console.log('Headless focus fallback')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
}
await page.bringToFront()
await browserSession.send('Emulation.setFocusEmulationEnabled', { enabled: true })
await page.keyboard.up('w')
await tab.close()
const z = await page.evaluate(() => window.sim.cars[0].pos.z)
await page.waitForTimeout(435)
assert.equal(await page.evaluate(() => window.sim.cars[0].pos.z), z)
assert.equal(await page.evaluate(() => window.sim.input.held.size), 0)
await page.click('#prefs')
await page.locator('#settings input[type="range"]').first().fill('0')
await page.click('#back')
await page.click('#resume')
await page.waitForTimeout(240)
assert.equal(await page.evaluate(() => window.sim.wallet.data.settings.volume), 0)
const stats = await page.evaluate(() => {
  const { phy, audio, jobs, view } = window.sim
  const tally = () => [
    phy.world.bodies.len(),
    phy.world.colliders.len(),
    audio.tracks.size,
    view.renderer.info.memory.geometries,
    view.renderer.info.memory.textures,
  ]
  const before = tally()
  for (let i = 0; i < 10; i++) {
    jobs.start('After')
    jobs.end('Cancelled')
  }
  return [before, tally()]
})
assert.deepEqual(stats[0], stats[1])
console.log('ten cancels', stats)
await browser.close()
