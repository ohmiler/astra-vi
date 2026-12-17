import { chromium } from 'playwright'
import { existsSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const local = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe'
const browser = await chromium.launch({
  channel: 'chromium',
  executablePath: existsSync(local) ? local : undefined,
  args: ['--enable-gpu'],
})
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, offline: true })
const page = await ctx.newPage()
const file = pathToFileURL(resolve('Astra-VI-Offline.html')).href
const report = { requests: [], errors: [], offline: false, driving: false }
page.on('request', (req) => {
  if (!req.url().startsWith('data:') && req.url() !== file) report.requests.push(req.url().slice(0, 80))
})
page.on('pageerror', (err) => report.errors.push(err.message))
page.on('console', (msg) => {
  if (['error', 'warning'].includes(msg.type())) report.errors.push(msg.text().slice(0, 220))
})
try {
  await page.goto(file)
  await page.waitForSelector('#load', { state: 'hidden', timeout: 18000 })
  report.offline = await page.evaluate(() => !navigator.onLine)
  assert.equal(await page.evaluate(() => typeof window.sim), 'undefined')
  await page.waitForTimeout(1100)
  await page.keyboard.press('x')
  await page.waitForTimeout(340)
  await page.screenshot({ path: 'output/playwright/offline-portrait.jpg', quality: 93 })
  await page.keyboard.press('x')
  await page.keyboard.press('f')
  await page.waitForSelector('#speed span', { timeout: 9000 })
  await page.keyboard.press('x')
  await page.keyboard.down('w')
  await page.waitForTimeout(1400)
  await page.keyboard.up('w')
  report.driving = parseInt(await page.locator('#speed').textContent()) > 0
  await page.screenshot({ path: 'output/playwright/offline-driver.jpg', quality: 93 })
  assert.ok(report.offline && report.driving && !report.errors.length && !report.requests.length)
} finally {
  console.log(report)
  writeFileSync('output/playwright/offline.json', JSON.stringify(report, null, 2))
  await browser.close()
}
