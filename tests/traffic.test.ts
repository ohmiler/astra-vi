import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { FixedClock } from '../src/timing'
import { Scene } from 'three'
import { Driver } from '../src/traffic'
import { Physics } from '../src/physics'
import { at } from '../src/math'
import { node } from '../src/roads'
import { Activities } from '../src/jobs'
import { Wallet } from '../src/save'
import { Player } from '../src/player'
import { Car } from '../src/vehicle'
test('red phase, blocked junction and safe restart in lane', async () => {
  await R.init()
  const p = new Physics(),
    scene = new Scene(),
    d = new Driver(scene, p)
  const a = node(0, 36),
    b = node(0, -48)
  d.place(a, b, 0.82)
  const sim = (time: number, z: number) => {
    for (let i = 0; i < 90; i++) {
      d.step(time, [d], [], at(2.6, z), [], true)
      p.world.step()
    }
  }
  sim(13, -113)
  assert.ok(d.speed < 0.1)
  const stop = d.pos.z
  sim(1, stop - 5)
  assert.ok(d.speed < 0.1)
  sim(1, -120)
  assert.ok(d.speed > 2)
  assert.ok(d.pos.z < stop)
  p.world.free()
})
test('both doors and rear blocked keep the control owner seated', async () => {
  await R.init()
  const p = new Physics(),
    c = new Car(p, 'coupe', at()),
    player = new Player(p)
  player.car = c
  player.shape.setEnabled(false)
  p.box(at(0, 0, -0.5), 45, 1, 45)
  for (const x of [-1.62, 1.62]) p.box(at(x, 0, 1), 0.54, 2, 4)
  p.box(at(0, 2.84, 1), 2, 2, 0.61)
  p.world.step()
  assert.ok(!player.leave())
  assert.equal(player.car, c)
  p.world.free()
})
test('pause rejects accumulated clock and parking progress when no steps run', () => {
  const j = new Activities(new Wallet())
  j.start('After')
  const clock = new FixedClock()
  const step = (paused: boolean) =>
    clock.advance(
      paused ? 0.12 : 1 / 60,
      () => paused,
      () => j.update(at(), at(), 0, undefined, 0, true),
    )
  for (let i = 0; i < 150; i++) step(true)
  assert.equal(j.left, 90)
  assert.equal(j.held, 0)
  assert.equal(step(false).steps, 1)
  assert.equal(j.left, 90 - 1 / 60)
})
