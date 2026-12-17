import { open } from './browser.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const { browser, page } = await open()
try {
  await page.addInitScript(() => {
    const pending = new Set()
    const next = window.requestAnimationFrame.bind(window)
    const cancel = window.cancelAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => {
      const id = next((t) => {
        pending.delete(id)
        fn(t)
      })
      pending.add(id)
      return id
    }
    window.cancelAnimationFrame = (id) => {
      pending.delete(id)
      cancel(id)
    }
    let nodes = 0
    for (const method of [
      'createGain',
      'createStereoPanner',
      'createOscillator',
      'createBufferSource',
      'createBiquadFilter',
    ]) {
      const proto = BaseAudioContext.prototype,
        make = proto[method]
      proto[method] = function (...args) {
        nodes++
        return make.apply(this, args)
      }
    }
    window.counts = () => ({ nodes, callbacks: pending.size })
  })
  await page.reload()
  await page.waitForSelector('#load', { state: 'hidden' })
  await page.keyboard.press('e')
  await page.click('#accept')
  await page.keyboard.press('f')
  await page.waitForFunction(() => window.sim.player.car)
  const client = await page.context().newCDPSession(page)
  const readings = []
  for (let i = 0; i <= 10; i++) {
    await page.evaluate(() => {
      Object.assign(window.sim.jobs, { index: 1, phase: 'Rolling', left: 0.07 })
    })
    await page.click('#retry', { timeout: 4500 })
    await page.waitForTimeout(245)
    await client.send('HeapProfiler.collectGarbage')
    const dom = await client.send('Memory.getDOMCounters')
    const data = await page.evaluate(() => {
      const { audio, view, jobs, phy } = window.sim
      return {
        ...window.counts(),
        ...view.renderer.info.memory,
        phase: jobs.phase,
        tracks: audio.tracks.size,
        bodies: phy.world.bodies.len(),
        colliders: phy.world.colliders.len(),
      }
    })
    readings.push({ ...data, listeners: dom.jsEventListeners })
  }
  writeFileSync('output/v5/retry.json', JSON.stringify(readings, null, 2))
  console.log('Retry after warm-up', readings[0], readings.at(-1))
  for (const r of readings) {
    assert.equal(r.phase, 'Armed')
    assert.equal(r.callbacks, 1)
    for (const key of ['nodes', 'tracks', 'bodies', 'colliders', 'listeners'])
      assert.equal(r[key], readings[0][key], key)
  }
  assert.equal(readings.at(-1).geometries, readings[0].geometries)
  assert.equal(readings.at(-1).textures, readings[0].textures)
} finally {
  await browser.close()
}
