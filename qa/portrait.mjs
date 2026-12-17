import { open } from './browser.mjs'
const { page, browser, shot } = await open()
try {
  await shot('calder')
  await page.keyboard.press('x')
  await page.waitForTimeout(480)
  await shot('portrait')
  await page.keyboard.press('h')
  await page.mouse.move(496, 336)
  await page.mouse.down()
  await page.mouse.move(755, 373, { steps: 10 })
  await page.mouse.up()
  await page.waitForTimeout(100)
  await shot('profile')
} finally {
  await browser.close()
}
