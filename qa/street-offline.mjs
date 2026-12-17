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
  await press('k')
  await page.waitForSelector('#skirmish', { timeout: 6000 })
  await page.waitForTimeout(910)
  await shot('street-offline')
  await page.waitForFunction(
    () => Number(document.getElementById('hp1').textContent) < 85,
    undefined,
    { timeout: 3800 },
  )
  log.rival = await page.locator('#hp1').textContent()
  await page.waitForFunction(
    () => Number(document.getElementById('hp0').textContent) < 100,
    undefined,
    { timeout: 7500 },
  )
  log.hero = await page.locator('#hp0').textContent()
  await page.keyboard.down('l')
  await page.waitForTimeout(750)
  await shot('street-offline-guard')
  await page.keyboard.up('l')
  await press('q')
  await page.waitForSelector('#skirmish', { state: 'hidden', timeout: 4000 })
  await press('b')
  await page.waitForSelector('#bout button.ready')
  await press('Enter')
  await page.waitForFunction(() => document.getElementById('ticks').textContent === '59')
  await press('b')
  await page.waitForSelector('#bout', { state: 'hidden' })
  await press('e')
  await page.click('#accept')
  await press('j')
  await page.waitForTimeout(320)
  assert.equal(await page.locator('#skirmish').isVisible(), false)
  await press('Escape')
  await page.click('#cancel')
  await page.keyboard.down('r')
  await page.waitForTimeout(1500)
  await page.keyboard.up('r')
  await press('f')
  await page.waitForSelector('#speed span', { timeout: 10000 })
  await press('x')
  await press('j')
  await page.keyboard.down('w')
  await page.waitForTimeout(1200)
  await page.keyboard.up('w')
  log.speed = await page.locator('#speed').textContent()
  await shot('street-offline-driver')
  assert.equal(await page.locator('#skirmish').isVisible(), false)
  assert.ok(parseInt(log.speed) > 0)
  assert.ok(log.offline && !log.errors.length && !log.requests.length)
  log.passed = true
} finally {
  console.log(log)
  mkdirSync('output/v7', { recursive: true })
  writeFileSync('output/v7/street-offline.json', JSON.stringify(log, null, 2))
  await browser.close()
}
