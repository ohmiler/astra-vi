import test from 'node:test'
import assert from 'node:assert/strict'
import { Bout, type StreetRules, type Command, type Cue } from '../src/boxing'
import { StreetBrain } from '../src/streetBrain'
import { at } from '../src/math'
import R from '@dimforge/rapier3d-compat'
import { Physics } from '../src/physics'

function street(style = 1, seed = 251) {
  const cues: Cue[] = []
  const b = new Bout(style, seed, (c) => cues.push(c))
  const brain = new StreetBrain(style, seed)
  b.countdown = 0
  b.rival.health = brain.maxHealth
  b.hero.x = -608
  b.rival.x = -609
  b.hero.z = b.rival.z = -244
  const field: StreetRules = {
    canReach: () => true,
    decide: () => brain.choose(b, field.canReach()),
    constrain: () => {},
  }
  const advance = (ticks: number, cmd: Command = {}) => {
    for (let i = 0; i < ticks; i++) b.tick(cmd, field)
  }
  return { b, field, advance, cues, brain }
}
test('street movement uses map coordinates and leaves the ring timer alone', () => {
  const { b, advance, field } = street()
  field.decide = () => ({})
  advance(90, { z: -1 })
  assert.ok(b.hero.z < -247)
  assert.equal(b.rival.x, -609)
  assert.equal(b.remaining, 3600)
  assert.equal(b.outcome, undefined)
})
test('a solid divider blocks contact and AI pursuit even at arm length', async () => {
  await R.init()
  const world = new Physics()
  world.box(at(-608.5, -244, 1), 0.1, 2, 8)
  world.world.step()
  const { b, advance, field, cues } = street()
  field.canReach = () => {
    const a = at(b.hero.x, b.hero.z, 1.14),
      r = at(b.rival.x, b.rival.z, 1.14)
    return world.sight(a, r, undefined, 0.098) >= a.distanceTo(r) - 0.02
  }
  assert.equal(field.canReach(), false)
  advance(1, { move: 'quick' })
  advance(48)
  assert.equal(b.hero.hits, 0)
  assert.equal(b.rival.hits, 0)
  assert.ok(cues.includes('miss'))
  world.world.free()
})
test('street movement resolves against obstacles before contacts', () => {
  const { b, advance, field } = street()
  b.rival.x = -610
  field.decide = () => ({})
  field.constrain = (fighter, x, z) => {
    fighter.x = x
    fighter.z = z
  }
  advance(1, { move: 'power' })
  advance(42)
  assert.equal(b.hero.x, -608)
  assert.equal(b.rival.health, 85)
  assert.equal(b.hero.hits, 0)
})
test('NPCs react with a delay and counter after a block, not before the animation', () => {
  const { b, advance, brain } = street()
  for (let i = 0; i < 10; i++) assert.deepEqual(brain.choose(b, true), {})
  b.rival.label('block')
  b.rival.noticeLeft = 34
  advance(3)
  assert.equal(b.rival.state, 'quick')
  assert.equal(b.rival.hits, 0)
  advance(25)
  assert.equal(b.rival.hits, 1)
})
test('every temperament can finish an encounter and end it without a boxing bell', () => {
  for (let l = 0; l < 3; l++) {
    const { b, advance, cues } = street(l)
    advance(1950)
    assert.equal(b.outcome, 'loss')
    assert.equal(b.hero.health, 0)
    assert.ok(!cues.includes('bell'))
    assert.ok(b.rival.hits >= 5)
  }
})
test('contact direction, balanced step travel, and a player win with no payout', () => {
  const { b, advance, field } = street(0)
  field.decide = () => ({})
  advance(1, { move: 'quick' })
  advance(9)
  assert.equal(b.rival.impactSide, b.hero.hand)
  assert.equal(b.rival.impactHeavy, false)
  for (let i = 0; i < 1800 && !b.outcome; i++) {
    const cmd: Command = { x: b.distance > 1.1 ? -1 : 0 }
    if (b.hero.free && b.hero.stamina >= 13) cmd.move = 'quick'
    advance(1, cmd)
    assert.ok(Math.abs(b.hero.forward) <= 1.001 && Math.abs(b.hero.slide) <= 1.001)
  }
  assert.equal(b.outcome, 'win')
  assert.equal(b.award, 0)
  assert.equal(b.rival.health, 0)
})
