import { open } from './browser.mjs'
import { pilot, track } from './drive.mjs'
const { browser, page } = await open()
for (const name of process.argv.length > 2
  ? process.argv.slice(2)
  : ['marina', 'roof', 'south', 'tunnel']) {
  if (name === 'marina' || name === 'roof') {
    await page.keyboard.press('e')
    await page.click('#accept')
    await page.keyboard.press('f')
    await page.waitForFunction(() => window.sim.player.car !== undefined)
  }
  if (process.env.WEATHER)
    await page.evaluate((w) => {
      window.sim.climate.forced = w === 'night' ? 'clear' : w
      window.sim.setHour(w === 'night' ? 23 : 13)
      window.sim.climate.wet = w === 'rain' ? 1 : 0
    }, process.env.WEATHER)
  const report = await page.evaluate(
    ({ name, path, fn, kind }) => {
      const bot = eval('(' + fn + ')'),
        { step, player, cars, input, jobs, wallet } = window.sim,
        c = cars.find((c) => c.kind === kind),
        log = []
      if (c !== cars[0]) {
        cars[0].reset(cars[0].pos.clone().set(-9, 0, 9), 0)
        c.reset(c.pos.clone().set(-6, 0, -4), -0.17)
        player.car = c
        player.shape.setEnabled(false)
      }
      if (!['marina', 'roof'].includes(name)) {
        const [x, z, a] = {
          tunnel: [-135, -396, -Math.PI / 2],
          south: [-150, 196, Math.PI / 2],
          sprint: [-486, 161, 0],
          after: [-618, 192, 0],
        }[name]
        c.reset(c.pos.clone().set(x, 0, z), a)
        player.car = c
        player.shape.setEnabled(false)
        if (name === 'sprint' || name === 'after') jobs.start(name === 'after' ? 'After' : 'Sprint')
      }
      // Take the right-hand lane sooner for the longer SUV. Allow space for
      // the front corner before meeting oncoming cars at the first crosswalk.
      if (kind === 'suv' && name === 'roof') path.splice(0, 1, [2.42, -16], [2.42, -32])
      let stopped = 0
      for (let i = 0; i < 5400; i++) {
        if (i % 4 === 0) {
          let [turn, gas, brake] = bot(
            path,
            c.pos.x,
            c.pos.z,
            c.yaw,
            c.speed,
            name === 'sprint'
              ? 8.6
              : name === 'after' && c.pos.x > -642
                ? 8.5
                : kind === 'suv'
                  ? 10.8
                  : 11.7,
          )
          input.clear()
          if (turn) input.held.add(turn > 0 ? 'KeyA' : 'KeyD')
          if (gas) input.held.add(gas > 0 ? 'KeyW' : 'KeyS')
          if (brake) input.held.add('Space')
        }
        step()
        if (i % 240 === 0)
          log.push([
            i / 60,
            ...c.pos.toArray().map((n) => +n.toFixed(1)),
            Math.round(c.speed),
            c.contacts,
            jobs.phase,
          ])
        if (i > 150 && Math.abs(c.speed) < 0.2) stopped++
        else stopped = 0
        if (stopped > 120 || jobs.phase === 'Resolved') break
      }
      return {
        near: window.sim.traffic.drivers
          .filter((d) => d.active && d.pos.distanceTo(c.pos) < 30)
          .map((d) => [d.pos, d.speed, d.yaw, d.jam, d.bus]),
        log,
        last: c.pos,
        time: jobs.time,
        hits: c.hits,
        phase: jobs.phase,
        cash: wallet.data.money,
      }
    },
    { name, path: track(name), fn: pilot.toString(), kind: process.env.CAR ?? 'coupe' },
  )
  console.log(name, JSON.stringify(report))
  await page.reload()
  await page.waitForFunction(() => !!window.sim)
  const saved = await page.evaluate(() => window.sim.wallet.data.money)
  console.log('saved', saved)
  if (
    saved !== report.cash ||
    (['roof', 'marina', 'after', 'sprint'].includes(name) && report.phase !== 'Resolved')
  )
    process.exitCode = 1
}
await browser.close()
