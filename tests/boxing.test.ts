import test from 'node:test'
import assert from 'node:assert/strict'
import { Bout, roster, roundTicks, type Command, type Cue } from '../src/boxing'
import { Wallet, migrate } from '../src/save'
import { FixedClock } from '../src/timing'

function ready(gap = 1, level = 0, cues: Cue[] = []) {
  const b = new Bout(level, 713, (s) => cues.push(s))
  b.countdown = 0
  b.hero.x = -gap / 2
  b.rival.x = gap / 2
  return b
}
function advance(b: Bout, n: number, c: Command = {}) {
  for (let i = 0; i < n; i++) b.tick(c)
}
function incoming(b: Bout, n = 1) {
  b.rival.act('power', 48)
  b.rival.contact = n
}

test('countdown locks actions and rings once, one contact per animation', () => {
  const cues: Cue[] = []
  const b = new Bout(0, 88, (c) => cues.push(c))
  advance(b, 90, { move: 'power', x: 1 })
  assert.deepEqual(cues, ['bell'])
  assert.equal(b.remaining, roundTicks)
  assert.equal(b.hero.stamina, 100)
  b.rival.x = 0
  b.tick({ move: 'quick' })
  advance(b, 8)
  assert.equal(b.rival.health, 100)
  b.tick()
  assert.equal(b.rival.health, 91)
  advance(b, 12)
  assert.equal(b.hero.hits, 1)
  assert.deepEqual(cues, ['bell', 'hit'])
})
test('out of reach, insufficient energy, recovery and buffered follow-up', () => {
  const b = ready(3)
  b.tick({ move: 'quick' })
  advance(b, 9)
  assert.equal(b.hero.notice, 'miss')
  assert.equal(b.rival.health, 100)
  advance(b, 10)
  b.tick({ move: 'power' })
  advance(b, 6)
  assert.equal(b.hero.state, 'power')
  assert.equal(b.hero.stamina, 58)
  const tired = ready()
  tired.hero.stamina = 9
  tired.tick({ move: 'power' })
  assert.equal(tired.hero.notice, 'tired')
  assert.equal(tired.hero.state, 'idle')
  advance(tired, 28)
  assert.ok(tired.hero.stamina > 20)
})
test('a timed guard, a held guard and an exhausted guard have different outcomes', () => {
  const timed = ready()
  incoming(timed)
  timed.tick({ guard: true })
  assert.equal(timed.hero.notice, 'parry')
  assert.equal(timed.hero.health, 100)
  assert.equal(timed.hero.stamina, 100)
  assert.equal(timed.rival.duration, 60)
  for (const energy of [99, 8]) {
    const held = ready()
    incoming(held, 11)
    held.hero.stamina = energy
    advance(held, 11, { guard: true })
    assert.equal(held.hero.notice, energy === 99 ? 'block' : 'break')
    assert.equal(held.hero.health === 100, energy === 99)
    assert.equal(held.hero.stamina === 0, energy === 8)
  }
})
test('a dodge has a limited window and a direction', () => {
  const b = ready()
  incoming(b, 4)
  b.tick({ move: 'dodge', z: 1 })
  advance(b, 3)
  assert.equal(b.hero.notice, 'evade')
  assert.ok(b.hero.z > 0)
  advance(b, 18)
  assert.ok(!b.hero.invulnerable)
  const late = ready()
  incoming(late)
  late.tick({ move: 'dodge' })
  assert.equal(late.hero.health, 81)
})
test('simultaneous contacts, time decisions and end-of-round immutability', () => {
  const b = ready()
  incoming(b)
  b.hero.act('power', 48)
  b.hero.contact = 1
  b.hero.health = b.rival.health = 8
  b.tick()
  assert.equal(b.outcome, 'draw')
  assert.equal(b.hero.health + b.rival.health, 0)
  const remaining = b.remaining
  advance(b, 80, { move: 'quick' })
  assert.equal(b.remaining, remaining)
  assert.equal(b.outcome, 'draw')
  for (const n of [-1, 0, 1]) {
    const bout = ready()
    bout.remaining = 1
    bout.hero.health = 78 + n
    bout.rival.health = 78
    bout.tick()
    assert.equal(bout.outcome, n === 0 ? 'draw' : n > 0 ? 'win' : 'loss')
  }
})
test('first victory paid once per rival, records survive reload, defeat and exit never pay', () => {
  const w = new Wallet()
  let cash = 0
  roster.forEach(({ purse }, i) => {
    for (const result of [undefined, 'loss', 'draw', 'win', 'win'] as const) {
      const b = ready(1, i)
      b.outcome = result
      b.settle(w)
      b.settle(w)
    }
    cash += purse
    const save = migrate(JSON.stringify(w.data))
    assert.equal(save.money, cash)
    assert.equal(save.records['Tide.' + i + '.wins'], 2)
    assert.equal(save.records['Tide.' + i + '.rounds'], 4)
  })
})
test('all three rivals finish a bout against idle or permanent guard, ring bounds hold', () => {
  for (let level = 0; level < 3; level++) {
    for (const guard of [true, false]) {
      const b = new Bout(level)
      advance(b, 4040, { guard })
      assert.equal(b.outcome, 'loss')
    }
    const b = new Bout(level)
    for (let j = 0; j < 3700 && !b.outcome; j++) {
      b.tick({
        move: j % 45 === 0 ? 'dodge' : undefined,
        x: Math.sign(Math.cos(j * 0.015)),
        z: Math.sign(Math.sin(j * 0.04)),
      })
      for (const p of [b.hero, b.rival]) {
        assert.ok(Math.abs(p.x) <= 2.85 && Math.abs(p.z) <= 1.85)
        assert.ok(p.stamina >= 0 && p.stamina <= 100)
      }
      assert.ok(b.distance > 0.91)
    }
  }
})
test('a full win at 30, 60 and 120 fps has identical results and combo count', () => {
  const play = (fps: number) => {
    const b = new Bout(0),
      clock = new FixedClock()
    let ticks = 0
    for (let i = 0; i < fps * 75 && !b.outcome; i++)
      clock.advance(
        1 / fps,
        () => false,
        () =>
          b.tick({
            x: b.distance > 1.15 ? b.hero.direction : 0,
            move: ticks++ % 27 === 0 ? 'quick' : undefined,
          }),
      )
    assert.equal(b.outcome, 'win')
    assert.ok(b.hero.best > 1)
    return [b.hero.health, b.hero.hits, b.hero.best, b.remaining]
  }
  assert.deepEqual(play(30), play(60))
  assert.deepEqual(play(120), play(60))
})
