import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import R from '@dimforge/rapier3d-compat'
import { Driver } from '../src/traffic'
import { Physics } from '../src/physics'
import { at, heading, angle } from '../src/math'
import { Gait, legPose } from '../src/gait'
import { LanePath } from '../src/lane'
import { node, phase } from '../src/roads'

test('support foot remains fixed under walking and running motion', () => {
  for (const [stride, run] of [
    [1.36, 0],
    [2.94, 1],
  ]) {
    const a = legPose(0.04, run, 0.9, 1),
      b = legPose(0.24, run, 0.9, 1)
    assert.ok(a.stance && b.stance)
    assert.ok(Math.abs(b.z - a.z - stride * 0.2) < 0.00001)
    assert.ok(legPose(0.78, run, 0.88, 1).raise > 0.045)
  }
})
test('standing, takeoff and landing blend and return to neutral', () => {
  const g = new Gait()
  for (let i = 0; i < 60; i++) g.tick(0.09, true, 0)
  const stopped = g.phase
  for (let i = 0; i < 40; i++) g.tick(0, false, 0.02)
  assert.equal(g.phase, stopped)
  assert.ok(g.air > 0.98)
  g.tick(0, true, 0)
  assert.ok(g.landing > 0.9)
  for (let i = 0; i < 60; i++) g.tick(0, true, 0)
  assert.equal(g.landing, 0)
  assert.ok(g.weight < 0.001 && g.turn < 0.001)
})
test('turns preserve arclength, lane and heading on both exits', () => {
  const a = at(0, 84),
    b = at()
  for (const s of [-1, 1]) {
    const curve = new LanePath(at(2.42, 84), a, b, at(76 * s, 0), 2.42)
    const pos = at(),
      dir = at(),
      last = curve.start.clone()
    let yaw = 0
    for (let d = 0; d < curve.length; d += 0.08) {
      curve.sample(d, pos, dir)
      if (d > 0) assert.ok(Math.abs(pos.distanceTo(last) - 0.08) < 0.003)
      assert.ok(Math.abs(angle(heading(dir) - yaw)) < 0.025)
      yaw = heading(dir)
      last.copy(pos)
    }
    curve.sample(curve.length, pos, dir)
    assert.ok(pos.distanceTo(at(10 * s, 2.42 * s)) < 0.0001)
    assert.ok(Math.abs(dir.x - s) < 0.0001)
  }
})
test('signal has two amber intervals and no conflicting right of way', () => {
  for (let i = 0; i < 200; i++)
    assert.ok(phase(i / 10, true) === 'red' || phase(i / 10, false) === 'red')
  assert.equal(phase(8, true), 'amber')
  assert.equal(phase(18, false), 'amber')
})
test('following traffic brakes for a pedestrian, queues in lane and restarts', async () => {
  await R.init()
  const p = new Physics(),
    scene = new Scene(),
    a = node(0, 36),
    b = node(0, -48)
  const drivers = [new Driver(scene, p), new Driver(scene, p)]
  drivers[0].place(a, b, 0.46)
  drivers[1].place(a, b, 0.23)
  const person = at(2.4, -18)
  let gap = Infinity
  for (let i = 0; i < 670; i++) {
    for (const d of drivers) d.step(1, drivers, [], at(19, -15), i < 480 ? [person] : [], false)
    p.world.step()
    gap = Math.min(gap, drivers[0].pos.distanceTo(drivers[1].pos))
    if (i === 479) {
      assert.ok(drivers[0].pos.z > -15)
      assert.ok(drivers.every((d) => d.speed < 0.1))
    }
  }
  assert.ok(gap > 4.5)
  assert.ok(drivers.every((d) => d.speed > 1.9))
  p.world.free()
})
