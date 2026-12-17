import test from 'node:test'
import assert from 'node:assert/strict'
import { Activities, marks, spots } from '../src/jobs'
import { Wallet } from '../src/save'
import { at } from '../src/math'
import { marina } from '../src/roads'
import { Car, specs, Kind } from '../src/vehicle'
import R from '@dimforge/rapier3d-compat'
import { Physics } from '../src/physics'
test('garage transactions are atomic and replay-safe', () => {
  const w = new Wallet()
  w.reward('a', 600)
  assert.ok(!w.buy('suv', '#fff222'))
  assert.equal(w.data.money, 600)
  assert.ok(w.buy('bike', '#eee222'))
  assert.ok(w.buy('bike', '#ffffff'))
  assert.equal(w.data.money, 0)
  assert.equal(w.data.owned.length, 2)
})
test('capture before deadline before last film mark, even after dismount', () => {
  const a = new Activities(new Wallet())
  a.start('After')
  a.left = 0.5
  a.held = 0.9
  a.index = 2
  a.update(at(-740, 187), at(-740, 193), 0, 'suv', 0, true, 0.5)
  assert.equal(a.result, 'Held')
  a.start('After')
  a.index = 2
  a.left = 0.5
  a.update(at(-740, 187), at(-740, 193), 5, 'suv', 0, false, 0.5)
  assert.equal(a.result, 'Time expired')
  a.start('Heat')
  a.update(at(), at(), 0, undefined, 0, true, 4)
  assert.equal(a.result, 'Held')
  assert.equal(a.wallet.data.money, 0)
})
test('escape, cooldown, exclusive jobs and ten retries', () => {
  const a = new Activities(new Wallet())
  a.start('Heat')
  assert.ok(!a.start('Last'))
  a.update(at(), at(), 11, 'coupe', 0, false, 45)
  assert.equal(a.chase, 'Cooldown')
  assert.ok(!a.start('After'))
  a.update(at(), at(), 0, 'coupe', 0, false, 4.1)
  for (let i = 0; i < 10; i++) {
    assert.ok(a.start('After'))
    a.end('Cancelled')
  }
  assert.ok(a.start('After'))
  for (const g of marks.After) a.update(g.p.clone().sub(g.n), g.p.clone().add(g.n), 10, 'coupe', 0)
  assert.equal(a.wallet.data.money, 900)
  assert.equal(a.wallet.data.paid.length, 1)
})
test('clean lap, ghost storage and visitor fare', () => {
  const a = new Activities(new Wallet())
  a.start('Sprint')
  for (const g of marks.Sprint)
    a.update(g.p.clone().sub(g.n), g.p.clone().add(g.n), 10, 'suv', 0, false, 3)
  assert.equal(a.wallet.data.money, 300)
  assert.ok(a.wallet.data.ghosts['Breakwater Sprintsuv'].length > 0)
  a.start('Ride')
  a.update(spots.Ride, spots.Ride, 0, 'coupe', 0)
  a.update(marina, marina, 0, 'coupe', 0, false, 1)
  assert.equal(a.wallet.data.money, 450)
})
test('all classes make contact, accelerate, turn, brake, recover', async () => {
  await R.init()
  for (const k of Object.keys(specs) as Kind[]) {
    const p = new Physics()
    p.box(at(0, 0, -0.5), 500, 1, 500)
    const c = new Car(p, k, at())
    function steps(n: number, turn = 0, gas = 0, hand = false) {
      for (let i = 0; i < n; i++) {
        c.drive(turn, gas, hand)
        p.world.step()
        c.read()
      }
    }
    steps(60)
    assert.equal(c.contacts, k === 'bike' ? 2 : 4)
    steps(180, 0, 1)
    assert.ok(c.speed > 9)
    steps(45, 1, 0)
    assert.ok(c.yaw > 0.045)
    steps(220, 0, 0, true)
    assert.ok(Math.abs(c.speed) < 1)
    c.reset(at(1, 2), 0)
    assert.equal(c.pos.z, 2)
    p.world.free()
  }
})
