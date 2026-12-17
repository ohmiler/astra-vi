import { open } from './browser.mjs'
import assert from 'node:assert/strict'
import { writeFileSync, mkdirSync } from 'node:fs'

const { browser, page, shot } = await open()
const errors = []
page.on('pageerror', (err) => errors.push(String(err)))
const press = (k) => page.keyboard.press(k)
const delay = (ms) => page.waitForTimeout(ms)
const wait = (fn) => page.waitForFunction(fn, undefined, { timeout: 6000 })
const get = () =>
  page.evaluate(() => {
    const s = window.sim,
      b = s.club?.bout
    return {
      active: s.club?.active,
      position: s.player.pos.toArray(),
      body: s.player.body.translation(),
      job: s.jobs.job,
      cash: s.wallet.data.money,
      remaining: b?.remaining,
      health: b?.hero.health,
      opponent: b?.rival.health,
      result: b?.outcome,
      combo: b?.hero.best,
      hits: b?.hero.hits,
      blocks: b?.hero.blocks,
      yaw: s.player.yaw,
    }
  })
const log = {}
try {
  await press('Escape')
  await page.click('#lang')
  await page.click('#resume')
  await delay(240)
  log.start = await get()
  await press('b')
  await page.waitForSelector('#bout button.ready')
  await press('3')
  await wait(() => document.querySelector('#bout header').innerText.includes('DANTE'))
  await page.setViewportSize({ width: 960, height: 540 })
  await delay(380)
  await shot('club-small')
  await page.locator('#bout [data-code=Digit2]').click()
  await page.evaluate(() => window.sim.setHour(22))
  await delay(560)
  await shot('club-night')
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.evaluate(() => window.sim.setHour(18.25))
  await press('1')
  await delay(700)
  await shot('club-th')
  await press('Enter')
  await wait(() => window.sim.club.bout.remaining < 3600)
  await page.keyboard.down('l')
  await wait(() => window.sim.club.bout.hero.blocks > 0)
  await shot('club-guard')
  await page.keyboard.up('l')
  await press('Escape')
  const pause = await get()
  await delay(470)
  assert.deepEqual(await get(), pause)
  await page.click('#resume')
  await press('Space')
  await wait(() => window.sim.club.bout.hero.state === 'dodge')
  await page.keyboard.down('d')
  await delay(510)
  await page.keyboard.up('d')
  await press('k')
  await wait(() => window.sim.club.bout.hero.state === 'power')
  await delay(260)
  await shot('club-power')
  for (const k of ['m', 'f', 'p', 'e', 'x']) await press(k)
  assert.ok((await get()).active)
  assert.equal((await get()).job, undefined)
  assert.ok((await get()).position.every((v, i) => Math.abs(v - log.start.position[i]) < 0.001))
  await press('b')
  await delay(260)
  log.returned = await get()
  assert.equal(log.returned.active, false)
  assert.equal(log.returned.cash, 0)
  // Once the simulation resumes the grounded capsule settles by a fraction of a millimetre.
  log.drift = Math.hypot(...log.returned.position.map((v, i) => v - log.start.position[i]))
  assert.ok(log.drift < 0.001)
  assert.equal(log.returned.yaw, log.start.yaw)
  await press('Escape')
  await page.click('#box')
  await page.click('.ready')
  await wait(() => window.sim.club.bout.remaining < 3600)
  // Read game state for timing, but drive the player solely through keys.
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) {
      await press('Enter')
      await wait(() => window.sim.club.bout.remaining < 3600 && !window.sim.club.bout.outcome)
    }
    let marker = 0
    const end = Date.now() + 71000
    while (Date.now() < end) {
      const [won, free, energy, range, dir, enemy] = await page.evaluate(() => {
        const b = window.sim.club.bout
        return [
          b.outcome,
          b.hero.free,
          b.hero.stamina,
          b.distance,
          b.hero.direction,
          b.rival.health,
        ]
      })
      if (won) break
      const forward = dir > 0 ? 'd' : 'a'
      if (range > 1.23) await page.keyboard.down(forward)
      else {
        await page.keyboard.up('a')
        await page.keyboard.up('d')
      }
      if (free && energy >= 13 && range < 1.36) {
        await press('j')
        if (enemy < 100 && marker++ === 1) {
          await delay(106)
          await shot('club-exchange')
        }
      }
      await delay(56)
    }
    await page.keyboard.up('a')
    await page.keyboard.up('d')
    await page.waitForSelector('.decision')
    log['round' + attempt] = await get()
    if ((await get()).result === 'win') break
  }
  assert.equal((await get()).result, 'win')
  assert.equal((await get()).cash, 100)
  await delay(320)
  await shot('club-win')
  await press('Enter')
  await wait(() => window.sim.club.bout.countdown > 0)
  await press('Escape')
  await page.click('#leave')
  await press('e')
  await page.click('#accept')
  await press('b')
  await delay(180)
  assert.equal((await get()).job, 'Last')
  assert.equal((await get()).active, false)
  await press('Escape')
  await page.click('#cancel')
  await press('f')
  await page.waitForSelector('#speed span', { timeout: 10000 })
  await press('b')
  await delay(300)
  assert.equal((await get()).active, false)
  await press('x')
  await page.keyboard.down('w')
  await delay(1000)
  await page.keyboard.up('w')
  log.speed = await page.locator('#speed').textContent()
  assert.ok(parseInt(log.speed) > 0)
  await shot('club-back-to-car')
  await page.reload()
  await page.waitForSelector('#load', { state: 'hidden', timeout: 16000 })
  await delay(800)
  log.reloaded = await get()
  assert.equal(log.reloaded.cash, 100)
  await press('b')
  await page.waitForSelector('#bout button.ready')
  assert.ok(!(await page.locator('.match').innerText()).includes('+$100'))
  assert.deepEqual(errors, [])
  log.passed = true
} finally {
  console.log(log, errors)
  mkdirSync('output/v6', { recursive: true })
  writeFileSync('output/v6/boxing.json', JSON.stringify({ ...log, errors }, null, 2))
  await browser.close()
}
