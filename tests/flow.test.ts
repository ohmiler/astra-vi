import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import R from '@dimforge/rapier3d-compat'
import { Physics } from '../src/physics'
import { Driver } from '../src/traffic'
import { Car } from '../src/vehicle'
import { node } from '../src/roads'
import { at } from '../src/math'
import { canMerge, inner, outer, stoppingSpeed } from '../src/flow'

test('rain and closure rate lower the allowed approach speed', () => {
  const dry = stoppingSpeed(20, 2, 10, 0, 0.1)
  assert.ok(dry > stoppingSpeed(20, 2, 10, 1, 0.1))
  assert.ok(dry < stoppingSpeed(20, 9, 10, 0, 0.1))
  assert.equal(stoppingSpeed(0.31, 12, 3, 0, 0.1), 0)
})
test('a faster vehicle approaching the blind spot blocks a lane change', () => {
  const occ = { pos: at(outer, 15), speed: 14, length: 2.18, radius: 1 }
  assert.ok(!canMerge(at(inner), at(0, -1), outer - inner, 8, [occ]))
  occ.pos.z = 40
  assert.ok(canMerge(at(inner), at(0, -1), outer - inner, 8, [occ]))
})
test('pass a parked car after signaling with continuous forward motion', async () => {
  await R.init()
  const physics = new Physics(),
    driver = new Driver(new Scene(), physics)
  const car = new Car(physics, 'coupe', at(inner, -10))
  driver.place(node(0, 36), node(0, -48), 0.19)
  let signal = false,
    moved = false,
    passed = false,
    min = Infinity,
    peak = 0
  for (let i = 0; i < 640; i++) {
    const old = driver.pos.clone()
    driver.step(i / 60, [driver], [car], at(17, 1), [], false)
    if (driver.announce && driver.indicators.some((v) => v.visible)) signal = true
    if (driver.pos.x > 5.63) moved = true
    if (driver.pos.z < -15) passed = true
    min = Math.min(min, driver.pos.distanceTo(car.pos))
    peak = Math.max(peak, old.distanceTo(driver.pos))
    physics.world.step()
  }
  console.log({ signal, moved, passed, min, peak })
  assert.ok(signal && moved && passed && min > 3 && peak < 0.231)
  physics.world.free()
})
for (const distance of [13, 180])
  test('bus dwells at the Luma curb and departs, observer offset ' + distance, async () => {
    await R.init()
    const p = new Physics(),
      d = new Driver(new Scene(), p, true)
    d.place(node(0, -48), node(0, -120), 0.116)
    let waiting = 0
    for (let i = 0; i < 780; i++) {
      d.step(i / 60, [d], [], at(-distance, 0), [], false)
      if (d.speed < 0.1 && Math.abs(d.pos.z + 80) < 0.65) waiting++
      p.world.step()
    }
    assert.ok(waiting > 155 && waiting < 214 && d.pos.z < -88 && Math.abs(d.pos.x - 4.95) < 0.1)
    p.world.free()
  })
