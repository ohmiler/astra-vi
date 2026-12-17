import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import R from '@dimforge/rapier3d-compat'
import { Physics } from '../src/physics'
import { Driver } from '../src/traffic'
import { node } from '../src/roads'
import { at, dt } from '../src/math'
import { Car } from '../src/vehicle'
import { crossingGap, speedStep, inner, outer } from '../src/flow'

test('anticipates a crossing, ignores a clearing pedestrian and ignores the overpass', () => {
  const ahead = at(0, -1)
  assert.ok(crossingGap(at(), ahead, 10, 2, at(4.5, -15), at(-2, 0), 0.44) < 13)
  assert.equal(crossingGap(at(), ahead, 10, 2, at(4.5, -15), at(2, 0), 0.44), Infinity)
  assert.equal(crossingGap(at(), ahead, 10, 2, at(4.5, -15, 7), at(-2, 0), 0.44), Infinity)
  assert.equal(crossingGap(at(), ahead, 10, 2, at(2, -35), at(-7, 0), 0.44), Infinity)
})

test('launch ramps up rather than jumping to full acceleration, emergency brake is immediate', () => {
  let v = 0,
    a = 0
  for (let i = 0; i < 100; i++) {
    const n = speedStep(11, v, a, 2.85, dt)
    assert.ok(n.speed >= v && n.accel - a < 0.11)
    a = n.accel
    v = n.speed
  }
  assert.ok(v > 3)
  assert.ok(speedStep(0, v, a, 2.85, dt).accel < -8)
})

test('traffic waits behind a two-lane blockage, then drains in order', async () => {
  await R.init()
  const scene = new Scene(),
    p = new Physics()
  p.box(at(0, -5, -0.5), 21, 1, 117)
  const cars = [new Car(p, 'coupe', at(inner, -12)), new Car(p, 'suv', at(outer, -12))]
  const queue = [new Driver(scene, p), new Driver(scene, p), new Driver(scene, p)]
  queue.forEach((d, i) => d.place(node(0, 36), node(0, -48), 0.339 - i * 0.125))
  let min = Infinity
  for (let k = 0; k < 1020; k++) {
    for (const d of queue) d.step(1, queue, k < 720 ? cars : [], at(15, -4), [], false)
    if (k === 719) {
      assert.ok(queue.every((d) => d.speed < 0.1 && d.pos.z > -8))
      assert.ok(queue.every((d) => Math.abs(d.pos.x - inner) < 0.1))
    }
    for (let i = 1; i < queue.length; i++) min = Math.min(min, queue[i].pos.z - queue[i - 1].pos.z)
  }
  assert.ok(min > 4.3)
  assert.ok(queue.every((d) => d.speed > 1))
  p.world.free()
})
test('stop-controlled approach holds before entering the junction', async () => {
  await R.init()
  const p = new Physics(),
    d = new Driver(new Scene(), p)
  d.place(node(0, 112), node(0, 36), 0.46)
  let dwell = 0
  for (let k = 0; k < 650; k++) {
    d.step(k * dt, [d], [], at(15, 48), [], false)
    if (d.speed < 0.05 && d.pos.z > 49 && d.pos.z < 51) dwell++
    if (d.committed) break
  }
  assert.ok(d.committed && dwell >= 18)
  p.world.free()
})
test('bus doors part at rest, close before moving and stay closed after departure', async () => {
  await R.init()
  const p = new Physics(),
    d = new Driver(new Scene(), p, true)
  d.place(node(0, -48), node(0, -120), 0.116)
  let opened = false
  for (let k = 0; k < 780; k++) {
    d.step(k * dt, [d], [], at(-9, 0), [], false)
    const gap = d.busDoors[1].position.z - d.busDoors[0].position.z
    if (gap > 1.48) opened = true
    if (d.speed > 0.3) assert.ok(gap < 0.59)
  }
  assert.ok(opened && d.served && d.speed > 1)
  p.world.free()
})
