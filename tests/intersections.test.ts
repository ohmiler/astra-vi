import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import R from '@dimforge/rapier3d-compat'
import { Physics } from '../src/physics'
import { Driver } from '../src/traffic'
import { node } from '../src/roads'
import { LanePath } from '../src/lane'
import { at, dt, heading, offset, V } from '../src/math'
import { lastConflict, amberStop, blocksExit, inner } from '../src/flow'

const cross = node(-78, 36)
const arms = [node(-78, 112), node(-78, -48), node(-143, 36), node(0, 36)]
function lane(from: V, to: V) {
  return new LanePath(
    offset(from, heading(cross.clone().sub(from)), inner, 0),
    from,
    cross,
    to,
    inner,
  )
}
test('non-overlapping approaches may share the junction but crossing lanes conflict', () => {
  const [s, n, w, e] = arms
  assert.equal(lastConflict(lane(s, n), lane(n, s)), -Infinity)
  assert.ok(Number.isFinite(lastConflict(lane(s, n), lane(w, e))))
  assert.ok(Number.isFinite(lastConflict(lane(s, w), lane(n, s))))
  assert.equal(lastConflict(lane(s, e), lane(n, w)), -Infinity)
})
test('stopped cars hold through amber and wet stopping distance grows', () => {
  assert.ok(amberStop(0.09, 0, 0))
  assert.ok(amberStop(15.8, 10, 0))
  assert.ok(!amberStop(15.8, 10, 1))
  assert.ok(!amberStop(4, 10, 0))
})
test('exit room is specific to the turning lane, deck height and vehicle length', () => {
  const north = at(0, -1)
  assert.ok(blocksExit(at(), north, at(0, -4), 4, 2))
  assert.ok(!blocksExit(at(), north, at(3.27, -4), 4, 2))
  assert.ok(!blocksExit(at(), north, at(0, -4, 6.4), 4, 2))
  assert.ok(blocksExit(at(), north, at(0, -10), 9, 2))
  assert.ok(!blocksExit(at(), north, at(0, -10), 4, 2))
})
test('four simultaneous full stops clear without contact or starvation in both iteration orders', async () => {
  await R.init()
  for (const reverse of [false, true]) {
    const p = new Physics(),
      scene = new Scene()
    const drivers = arms.map((from, i) => {
      const d = new Driver(scene, p)
      d.place(from, cross, 0.1)
      d.next = arms[i ^ 1]
      d.path = lane(from, d.next)
      d.speed = 0
      d.travel = d.path.straight + d.path.trim - 11.55 - 2.12
      d.path.sample(d.travel, d.pos, d.tangent)
      return d
    })
    if (reverse) drivers.reverse()
    let closest = Infinity
    const served = new Set<Driver>()
    for (let i = 0; i < 900 && served.size < 4; i++) {
      for (const d of drivers) d.step(dt * i, drivers, [], at(-66, 47), [], false)
      for (const d of drivers) {
        if (d.a === cross) served.add(d)
        for (const other of drivers)
          if (d !== other) closest = Math.min(closest, d.pos.distanceTo(other.pos))
      }
    }
    assert.equal(served.size, 4)
    assert.ok(closest > 4.16, 'Minimum centre distance ' + closest)
    p.world.free()
  }
})
