import { open } from './browser.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
const { browser, page } = await open(1366, 768, 4173)
const report = { modes: [], lost: false, reloaded: false }
try {
  for (const preset of ['Low', 'High', 'Medium']) {
    await page.keyboard.press('Escape')
    await page.click('#prefs')
    await page.selectOption('#settings select', preset)
    await page.click('#back')
    await page.click('#resume')
    await page.waitForTimeout(990)
    const size = await page.locator('#view').evaluate((e) => [e.width, e.height])
    report.modes.push([preset, size])
    assert.equal(size[0], preset === 'Low' ? 942 : 1366)
  }
  const old = await page.evaluate(() => performance.timeOrigin)
  const supported = await page.evaluate(() => {
    const ext = document.getElementById('view').getContext('webgl2').getExtension('WEBGL_lose_context')
    if (!ext) return false
    window.recoverDevice = () => ext.restoreContext()
    ext.loseContext()
    return true
  })
  assert.ok(supported)
  await page.getByText('Graphics interrupted', { exact: false }).waitFor({ timeout: 5000 })
  report.lost = true
  await Promise.all([
    page.waitForEvent('load', { timeout: 15000 }),
    page.evaluate(() => window.recoverDevice()),
  ])
  await page.waitForSelector('#load', { state: 'hidden', timeout: 15000 })
  report.reloaded = await page.evaluate((t) => performance.timeOrigin !== t, old)
  assert.equal(report.reloaded, true)
  await page.keyboard.press('f')
  await page.waitForSelector('#speed span', { timeout: 7500 })
  console.log(report)
} finally {
  writeFileSync('output/playwright/recovery.json', JSON.stringify(report, null, 2))
  await browser.close()
}
