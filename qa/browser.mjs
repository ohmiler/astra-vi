import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
export async function open(width = 1366, height = 768, port = 5173, deny = false) {
  const fallback = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe'
  const browser = await chromium.launch({
    executablePath: existsSync(fallback) ? fallback : undefined,
    channel: 'chromium',
    args: [
      '--enable-gpu',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--no-first-run',
    ],
  })
  const context = await browser.newContext({ viewport: { width, height } })
  const page = await context.newPage()
  page.on('pageerror', (e) => console.log('ERROR', e))
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) console.log(m.text().slice(0, 1200))
  })
  page.on('response', (r) => {
    if (r.status() >= 400) console.log('HTTP', r.status(), r.url())
  })
  if (deny === 'assets') await page.route('**/models/*.glb', (r) => r.abort())
  if (deny === true)
    await page.addInitScript(() =>
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw Error('denied')
        },
      }),
    )
  await page.goto('http://127.0.0.1:' + port)
  await page.waitForSelector('#load', { state: 'hidden', timeout: 15000 })
  await page.waitForTimeout(700)
  console.log(
    await page.evaluate(() => {
      const g = document.querySelector('#view').getContext('webgl2')
      return [
        navigator.userAgent,
        g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      ]
    }),
  )
  return {
    browser,
    page,
    shot: (name) => page.screenshot({ path: 'output/playwright/' + name + '.jpg', quality: 91 }),
  }
}
