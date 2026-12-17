import { open } from './browser.mjs'
const { browser, page, shot } = await open()
await shot('start')
await page.keyboard.press('f')
await page.waitForTimeout(2100)
await shot('coupe')
console.log(
  await page.evaluate(() => {
    let s = window.sim
    return [s?.player.pos, s?.player.car?.pos, s?.cars[0].contacts, s?.view.renderer.info.render]
  }),
)
await browser.close()
