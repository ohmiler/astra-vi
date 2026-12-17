import { open } from './browser.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const { page, browser } = await open(1600, 900)
try {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Photograph the two people already conversing by the cafe. Move the observer
  // near enough for the normal pedestrian LOD and use the live 3D pose.
  await page.evaluate(() => {
    const { player } = window.sim
    player.place(player.pos.clone().set(-10.9, 0.07, -29.2))
  })
  await page.waitForTimeout(600)
  const npc = await page.evaluate(() => {
    const { view, traffic } = window.sim,
      cam = view.camera.clone()
    const p = traffic.walkers[2].actor.root.position
    cam.fov = 34
    cam.position.copy(p).add(p.clone().set(-0.24, 1.489, 1.92))
    cam.lookAt(p.x - 0.518, 1.349, p.z)
    cam.updateProjectionMatrix()
    view.renderer.render(view.scene, cam)
    return view.renderer.domElement.toDataURL('image/jpeg', 0.94)
  })
  writeFileSync('output/playwright/citizens.jpg', Buffer.from(npc.split(',')[1], 'base64'))
  await page.reload()
  await page.waitForSelector('#load', { state: 'hidden' })
  await page.waitForTimeout(700)
  await page.keyboard.press('x')
  await page.waitForFunction(() => window.sim.view.portrait)
  const face = await page.evaluate(() => {
    const { view, rae } = window.sim,
      cam = view.camera.clone()
    const p = rae.head.getWorldPosition(rae.root.position.clone())
    cam.fov = 19.8
    cam.lookAt(p.x, p.y - 0.002, p.z)
    cam.updateProjectionMatrix()
    view.renderer.render(view.scene, cam)
    return view.renderer.domElement.toDataURL('image/jpeg', 0.96)
  })
  writeFileSync('output/playwright/close-up.jpg', Buffer.from(face.split(',')[1], 'base64'))
  await page.keyboard.press('x')
  const grip = () =>
    page.evaluate(() =>
      window.sim.rae.limbs.map(({ hand }) => hand.children[0].morphTargetInfluences[0]),
    )
  const idle = await grip()
  await page.keyboard.press('f')
  await page.waitForFunction(() => !!window.sim.player.car)
  await page.keyboard.press('x')
  await page.waitForFunction(() => window.sim.view.interior)
  const driving = await grip()
  const wrists = await page.evaluate(() => {
    const { models, rae } = window.sim
    const wheel = models[0].controls.wheel
    return rae.limbs.map(({ hand }, i) => {
      const v = wheel.worldToLocal(hand.getWorldPosition(hand.position.clone()))
      return v.distanceTo(v.clone().set((i ? 1 : -1) * 0.185, 0.066, 0.089))
    })
  })
  const result = { idle, driving, wrists, errors }
  console.log(result)
  writeFileSync('output/v5/hands.json', JSON.stringify(result, null, 2))
  assert.ok(driving.every((v) => v > 0.9) && idle.every((v) => v < 0.3))
  assert.ok(wrists.every((v) => v < 0.03))
  assert.equal(errors.length, 0)
} finally {
  await browser.close()
}
