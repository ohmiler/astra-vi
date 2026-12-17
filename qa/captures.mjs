import { open } from './browser.mjs'
const { browser, page, shot } = await open(1366, 768)
await shot('motel')
await page.keyboard.press('f')
await page.waitForFunction(() => !!window.sim.player.car)
await shot('coupe')
page.on('framenavigated', (frame) => console.log('Navigation during captures', frame.url()))
async function park(name, x, z, y, a, hour, weather = '', look = a, pitch = 0.16) {
  await page.evaluate(
    ({ x, z, y, a, hour, weather, look, pitch }) => {
      const sim = window.sim,
        c = sim.cars[0]
      sim.setHour(hour)
      sim.climate.forced = weather
      sim.climate.wet = weather === 'clear' ? 0 : 0.87
      c.reset(c.pos.clone().set(x, y, z), a)
      sim.view.look = look
      sim.view.pitch = pitch
      sim.view.wait = 120
    },
    { x, z, y, a, hour, weather, look, pitch },
  )
  await page.waitForTimeout(1250)
  if (!(await page.evaluate(() => window.sim?.player.car === window.sim?.cars[0])))
    throw Error('Lost active vehicle before ' + name)
  await shot(name)
}
await park('bridge', -53, -414, 6.85, 0, 17.8, '', -0.21, 0.136)
await park('rain', -618, -234, 0, 0, 19.06, 'rain', 0.04, 0.173)
await park('rooftop', -88, -481, 8.72, 1.57, 22, '', 1.75, 0.094)
await park('day', 2, -55, 0, 0, 9, 'clear')
await park('pier', -55, -295, 0, 0, 18.2)
await park('onset', 6.65, -54, 0, 0, 18.2)
await page.keyboard.down('w')
await page.waitForFunction(() => window.sim.jobs.heat > 0, null, { timeout: 9000 })
await page.keyboard.up('w')
await page.waitForTimeout(520)
await page.waitForFunction(() => window.sim.traffic.drivers.some((d) => d.active && d.patrol))
await shot('pursuit')
console.log(
  await page.evaluate(() =>
    window.sim.traffic.drivers.filter((d) => d.active && d.patrol).map((d) => d.pos),
  ),
)
await page.keyboard.press('Escape')
await page.click('#cancel')
await page.keyboard.press('m')
await shot('map')
await page.keyboard.press('m')
await browser.close()
