import { chromium } from 'playwright'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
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
const log = { requests: [], errors: [] }
page.on('request', (r) => {
  if (!r.url().startsWith('data:') && r.url() !== file) log.requests.push(r.url().slice(0, 99))
})
page.on('pageerror', (e) => log.errors.push(e.message))
page.on('console', (m) => {
  if (['warning', 'error'].includes(m.type())) log.errors.push(m.text().slice(0, 200))
})
const press = (k) => page.keyboard.press(k)
const shot = (name) => page.screenshot({ path: 'output/playwright/' + name + '.jpg', quality: 93 })
try {
  await page.goto(file)
  await page.waitForSelector('#load', { state: 'hidden', timeout: 20000 })
  await page.waitForTimeout(1000)
  log.offline = await page.evaluate(() => !navigator.onLine)
  assert.equal(await page.evaluate(() => typeof window.sim), 'undefined')
  await press('b')
  await page.waitForSelector('.ready')
  await page.waitForTimeout(470)
  await shot('club-offline')
  await press('3')
  await press('Enter')
  await page.waitForFunction(() => document.getElementById('ticks').textContent === '59')
  await page.waitForTimeout(220)
  await shot('club-duel')
  await page.waitForSelector('.decision', { timeout: 38000 })
  log.loss = await page.locator('.decision').textContent()
  assert.match(log.loss, /Defeat/)
  assert.equal(await page.locator('#points0').textContent(), '0')
  await shot('club-defeat')
  await press('1')
  await page.waitForSelector('.ready')
  await page.click('.ready')
  await page.waitForFunction(() => document.getElementById('announcement').textContent === 'Fight')
  await page.keyboard.down('d')
  await page.waitForTimeout(300)
  await page.keyboard.up('d')
  for (let i = 0; i < 14; i++) {
    await press(i % 4 === 2 ? 'k' : 'j')
    await page.waitForTimeout(370)
    if (await page.locator('.decision').count()) break
  }
  log.opponent = await page.locator('#points1').textContent()
  assert.ok(Number(log.opponent) < 100)
  await shot('club-offline-action')
  await press('b')
  await page.waitForSelector('#bout', { state: 'hidden' })
  await press('f')
  await page.waitForSelector('#speed span', { timeout: 11000 })
  await press('x')
  await page.keyboard.down('w')
  await page.waitForTimeout(1400)
  await page.keyboard.up('w')
  log.speed = await page.locator('#speed').textContent()
  assert.ok(parseInt(log.speed) > 0)
  assert.ok(log.offline && !log.errors.length && !log.requests.length)
  log.passed = true
} finally {
  console.log(log)
  mkdirSync('output/v6', { recursive: true })
  writeFileSync('output/v6/boxing-offline.json', JSON.stringify(log, null, 2))
  await browser.close()
}
