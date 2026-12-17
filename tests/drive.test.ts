import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Physics } from '../src/physics'
import { Car } from '../src/vehicle'
import { Player } from '../src/player'
import { at } from '../src/math'
test('five boarding, steering, reverse and wall exit cycles', async () => {
  await R.init()
  const sim = new Physics()
  sim.box(at(0, 0, -0.5), 500, 1, 500)
  sim.box(at(-1.7, 0, 1), 0.5, 2, 20)
  const c = new Car(sim, 'coupe', at()),
    p = new Player(sim)
  const tick = (n: number, gas = 0, turn = 0, hand = false) => {
    for (let i = 0; i < n; i++) {
      p.walk(0, 0, 0, false, false)
      c.drive(turn, gas, hand)
      sim.world.step()
      c.read()
    }
  }
  for (let i = 0; i < 5; i++) {
    p.place(at(2, 1, 0.03))
    c.reset(at(), 0)
    tick(15)
    assert.ok(p.mount(c))
    tick(80)
    assert.ok(p.car)
    assert.equal(c.contacts, 4)
    tick(360, 1)
    console.log('6 sec', c.speed, c.pos.toArray())
    assert.ok(c.speed > 22)
    tick(60, 1, -1)
    assert.ok(c.yaw < -0.08)
    tick(250, -1)
    assert.ok(c.speed < 0)
    tick(70, 0, 0, true)
    assert.ok(Math.abs(c.speed) < 1)
    c.reset(at(), 0)
    tick(50)
    assert.ok(p.leave())
    assert.ok(p.pos.x > 1)
  }
  sim.world.free()
})
