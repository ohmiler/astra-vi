import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { open } from './browser.mjs'
const { page, browser, shot } = await open()
const errors = [],
  log = { zones: [] }
page.on('pageerror', (err) => errors.push(String(err)))
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text().slice(0, 200))
})
const wait = (fn, timeout = 7000) => page.waitForFunction(fn, undefined, { timeout })
const delay = (t) => page.waitForTimeout(t)
const press = (k) => page.keyboard.press(k)
const state = () =>
  page.evaluate(() => {
    const { street, player, traffic, view, wallet } = window.sim,
      f = street.current
    const visible = (actor) => {
      const pt = actor.root.position.clone()
      pt.y += 1.18
      pt.project(view.camera)
      return Math.abs(pt.x) < 1 && Math.abs(pt.y) < 1 && pt.z < 1
    }
    return {
      active: street.active,
      name: f && street.name,
      player: player.pos.toArray(),
      npc: f?.target.root.position.toArray(),
      both: f && visible(f.target) && visible(window.sim.rae),
      reactionCount: traffic.responding.size,
      hp: f?.bout.hero.health,
      other: f?.bout.rival.health,
      hits: f?.bout.hero.hits,
      counter: f?.bout.rival.hits,
      blocks: f?.bout.hero.blocks,
      age: f?.elapsed,
      dist: f?.bout.distance,
      outcome: f?.bout.outcome,
      bus: traffic.drivers[0].pos.toArray(),
      money: wallet.data.money,
    }
  })
try {
  await press('Escape')
  await page.click('#lang')
  await page.click('#resume')
  await delay(320)
  await shot('street-start')
  await press('j')
  await wait(() => sim.street.current?.bout.hero.hits > 0)
  log.first = await state()
  assert.ok(log.first.both && log.first.reactionCount >= 2)
  await shot('street-opening')
  await page.keyboard.down('l')
  await wait(() => sim.street.current.bout.hero.blocks > 0)
  await shot('street-guard')
  log.block = await state()
  await page.keyboard.up('l')
  await press('Escape')
  const paused = await state()
  await delay(350)
  assert.deepEqual(await state(), paused)
  await page.click('#resume')
  await press('Space')
  await wait(() => sim.street.current.bout.hero.state === 'dodge')
  await delay(120)
  await shot('street-dodge')
  for (const k of ['b', 'f', 'p', 'm', 'e', 'x']) await press(k)
  assert.ok((await state()).active)
  assert.notDeepEqual((await state()).bus, log.first.bus)
  // Use observations for timing, never write to the simulation during combat.
  const stop = Date.now() + 48000
  let caught = false
  while (Date.now() < stop) {
    const r = await page.evaluate(() => {
      const f = sim.street.current
      if (!f || f.bout.outcome) return null
      const { hero: h, rival: n, distance } = f.bout
      return {
        hp: n.health,
        free: h.free,
        stamina: h.stamina,
        distance,
        impact: n.winding && n.contact - n.age <= 8,
        contact: h.attacking && h.age >= h.contact - 4 && h.age < h.contact + 2,
        hit: h.hits,
      }
    })
    if (!r) break
    if (r.impact && r.free) await page.keyboard.down('l')
    else {
      await page.keyboard.up('l')
      if (r.free && r.stamina >= 13 && r.distance < 1.37) await press('j')
    }
    if (!caught && r.contact && r.hit >= 2) {
      await shot('street-combo')
      caught = true
    }
    await delay(42)
  }
  await page.keyboard.up('l')
  log.result = await state()
  console.log('first event', log.first, log.result)
  assert.ok(log.result.outcome)
  await wait(() => sim.street.current?.bout.finishTicks > 32)
  await shot('street-recovery')
  await wait(() => !sim.street.active)
  assert.equal((await state()).money, 0)
  await wait(() => sim.traffic.responding.size === 0, 13000)
  log.restored = await state()
  assert.ok(
    await page.evaluate(
      () =>
        sim.staff.root.position.distanceTo(sim.staff.root.position.clone().set(-13.1, 0, -3)) <
        0.15,
    ),
  )
  await shot('street-return')
  // Only relocate the test player between scenes. The selected NPCs come from the map.
  for (const [i, hour, zone] of [
    [10, 9, 'beach'],
    [4, 17, 'marina'],
    [8, 21, 'prism'],
    [12, 15, 'slipway'],
    [0, 19, 'roof'],
  ]) {
    await page.evaluate(
      ([i, hour]) => {
        const s = window.sim,
          place = s.traffic.locals[i].point.clone()
        place.x += 2.43
        s.setHour(hour)
        s.player.place(place)
        s.player.yaw = s.view.look = Math.PI / 2
      },
      [i, hour],
    )
    await delay(520)
    await press('k')
    await wait(() => sim.street.active)
    await wait(() => sim.street.current.elapsed > 58)
    const current = await state()
    const correct = await page.evaluate(
      (i) => sim.street.current.target === sim.traffic.locals[i].actor,
      i,
    )
    log.zones.push({ zone, correct, ...current })
    console.log(zone, correct, current.both, current.hp, current.other, current.reactionCount)
    await shot('street-' + zone)
    assert.ok(correct && current.both && current.reactionCount >= 2)
    assert.ok(Math.abs(current.player[1] - current.npc[1]) < 0.26)
    await press('q')
    await wait(() => !sim.street.active)
  }
  // Validate a real walking NPC, not a stationary contact.
  await page.evaluate(() => {
    const s = window.sim
    s.setHour(17)
    const p = s.traffic.walkers[9].actor.root.position.clone()
    p.x += 2.12
    s.player.place(p)
    s.view.look = s.player.yaw = Math.PI / 2
  })
  await delay(360)
  await press('j')
  await wait(() => sim.street.active)
  await delay(980)
  log.walker = await state()
  log.walker.actual = await page.evaluate(() =>
    sim.traffic.walkers.some((w) => w.actor === sim.street.current.target),
  )
  assert.ok(log.walker.actual)
  await shot('street-walker')
  await page.keyboard.down('Shift')
  await wait(() => !sim.street.active)
  await page.keyboard.up('Shift')
  await press('b')
  await page.waitForSelector('#bout button.ready')
  await press('Enter')
  await wait(() => sim.club.bout.remaining < 3570)
  await shot('street-club')
  await press('b')
  await wait(() => !sim.club.active)
  assert.deepEqual(errors, [])
  log.passed = true
} finally {
  console.log('street test passed', !!log.passed, errors)
  mkdirSync('output/v7', { recursive: true })
  writeFileSync('output/v7/street.json', JSON.stringify({ ...log, errors }, null, 2))
  await browser.close()
}
