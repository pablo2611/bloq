import { chromium } from 'playwright'
import { mkdirSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const output = process.argv[2] || '/tmp/studio-after'
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const system = await browser.newBrowserCDPSession()
const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' })
page.setDefaultTimeout(30000)
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (msg) => {
  if (/Shader Error|INVALID_OPERATION/.test(msg.text())) errors.push(msg.text())
})
const metrics = await page.context().newCDPSession(page)
const pause = (ms) => page.waitForTimeout(ms)
const snap = async (name) => {
  await pause(470)
  const overflow = await page.evaluate(() => document.body.scrollWidth - innerWidth)
  await page.screenshot({ path: `${output}/${name}.png` })
  console.log(name, overflow, await page.locator('canvas').count())
  if (overflow > 1) errors.push(name + ': ' + overflow + 'px')
}
try {
  if (existsSync('/tmp/bloq-feed'))
    await page.route('**/api/*', (route) =>
      route.fulfill({
        contentType: 'application/json',
        path: '/tmp/bloq-feed/' + new URL(route.request().url()).pathname.split('/').pop() + '.json',
      }),
    )
  await page.goto('http://localhost:3000')
  await page.waitForSelector('.scene.air')
  await pause(4500)
  await metrics.send('HeapProfiler.collectGarbage')
  const cpu = async () =>
    (await system.send('SystemInfo.getProcessInfo')).processInfo.reduce(
      (total, proc) => total + proc.cpuTime,
      0,
    )
  const start = await cpu(),
    time = performance.now()
  await pause(5000)
  console.log(
    JSON.stringify({
      cpu: (100000 * ((await cpu()) - start)) / (performance.now() - time),
      heap: (await metrics.send('Runtime.getHeapUsage')).usedSize / 1048576,
      ...(await page.evaluate(() => ({
        build: document.querySelector('meta[name=bloq-build]').content,
        bytes: performance
          .getEntriesByType('resource')
          .filter((entry) => entry.name.startsWith(location.origin) && !entry.name.includes('/api/'))
          .reduce((sum, item) => sum + item.encodedBodySize, 0),
        contexts: document.querySelectorAll('canvas').length,
      }))),
    }),
  )
  await snap('home')
  await page.click('[title="Cambiar tema"]')
  await snap('dark')
  await page.click('[title="Cambiar tema"]')
  await page.click('.hero .primary')
  await snap('config')
  await page.keyboard.press('Escape')
  await page.click('.search')
  await snap('search')
  await page.keyboard.press('Escape')
  const names = [
    'home',
    'favorites',
    'atlas',
    'space',
    'air',
    'quakes',
    'weather',
    'clock',
    'coins',
    'rates',
    'tools',
    'settings',
  ]
  for (const [index, name] of names.entries()) {
    if (!index) continue
    await page.locator('aside nav button,aside .bottom button').nth(index).click()
    if (['atlas', 'space', 'air', 'quakes', 'weather'].includes(name)) {
      await page.locator('article .stage canvas').first().waitFor()
      await pause(2200)
    }
    await snap(name)
    if (name === 'atlas') {
      await page.selectOption('[aria-label="Elegir territorio"]', 'ES')
      await pause(1050)
      await snap('madrid')
    }
    if (name === 'tools') {
      await page.locator('.toolGrid button').first().click()
      await snap('utility')
    }
  }
  await page.click('.brand')
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('mobile')
  await page.click('header .mobile')
  await snap('drawer')
  await page.keyboard.press('Escape')
  await page.click('.scene.atlas')
  await pause(1500)
  await snap('mobileAtlas')
  await page.click('.pageTitle .link')
  await page.setViewportSize({ width: 1024, height: 810 })
  await snap('tablet')
  assert.deepEqual(errors, [])
} finally {
  console.log(errors)
  await browser.close()
}
