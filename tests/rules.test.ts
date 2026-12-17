import test from 'node:test'
import assert from 'node:assert/strict'
import { Wallet, migrate } from '../src/save'
import { Activities, crossed, marks, before } from '../src/jobs'
import { at } from '../src/math'
import { marina, roof, route } from '../src/roads'
test('swept gates reject a reverse, off-road or repeated crossing', () => {
  const g = marks.Last[0]
  assert.ok(crossed(at(0, -2), at(0, -64), g))
  assert.ok(!crossed(at(0, -64), at(0, -2), g))
  assert.ok(!crossed(at(12, -2), at(12, -64), g))
  assert.ok(!crossed(g.p, at(0, -64), g))
})
test('upper bridge never turns onto the lower street', () => {
  const r = route(at(-56, -400, 6), at(-56, -399, 0))
  assert.ok(r.length >= 5)
  assert.ok(r.some((p) => p.z === -362))
})
test('recovery is placed behind each camera', () => {
  for (const g of marks.Last) assert.ok(before(g).p.sub(g.p).dot(g.n) < 0)
})
function last() {
  const w = new Wallet(),
    j = new Activities(w)
  j.start('Last')
  for (const g of marks.Last) j.update(g.p.clone().sub(g.n), g.p.clone().add(g.n), 30, 'coupe', 0)
  assert.equal(j.phase, 'ChoiceOpen')
  return j
}
test('parking must be continuous, unique settlement and restart', () => {
  for (const [bay, amount] of [
    [marina, 600],
    [roof, 850],
  ] as const) {
    const a = last(),
      tick = (p = bay) => a.update(p, p, 0, 'coupe', 0)
    for (let i = 0; i < 56; i++) tick()
    tick(at())
    for (let i = 0; i < 59; i++) tick()
    assert.equal(a.wallet.data.money, 0)
    tick()
    tick()
    assert.equal(a.wallet.data.money, amount)
    assert.ok(!a.wallet.reward(a.attempt, 999))
    assert.equal(migrate(JSON.stringify(a.wallet.data)).money, amount)
  }
})
test('deadline wins parking tie and failure can retry', () => {
  const a = last()
  a.left = 1
  a.update(roof, roof, 0, 'coupe', 0, false, 1)
  assert.equal(a.wallet.data.money, 0)
  assert.ok(a.start('Last'))
  a.end('Cancelled')
  assert.equal(a.wallet.data.money, 0)
})
test('migrate preserves balance and refuses unknown schema', () => {
  assert.equal(migrate('{"version":1,"cash":700}').money, 700)
  assert.throws(() => migrate('{"version":8}'))
  assert.throws(() => migrate('x'))
})
