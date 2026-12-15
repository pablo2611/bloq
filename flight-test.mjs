import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const version = process.argv[2] || 'after'
const context = await chromium.launchPersistentContext('/tmp/bloq-profile', {
  executablePath: process.env.CHROMIUM,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  viewport: { width: 1280, height: 850 },
  recordVideo: { dir: `/tmp/${version}`, size: { width: 1280, height: 850 } },
})
const page = context.pages()[0]
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (msg) => {
  if (/Shader Error|INVALID_OPERATION/.test(msg.text())) errors.push(msg.text())
})
const wait = (duration) => page.waitForTimeout(duration)
try {
  await page.goto('http://localhost:3000')
  await page
    .evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      await registration.update()
    })
    .catch(() => {})
  await wait(2400)
  console.log(
    await page.evaluate(async () => [
      await caches.keys(),
      document.querySelector('[name=bloq-build]')?.content,
    ]),
  )
  if (version !== 'before') {
    if (!(await page.locator('[name=bloq-build]').count())) await page.reload()
    assert.ok(
      await page.evaluate(() => caches.has('bloq-' + document.querySelector('[name=bloq-build]').content)),
    )
  }
  await page.click('.scene.air')
  const stage = page.locator('.obs-stage')
  await stage.locator('canvas').waitFor()
  await page.fill('[aria-label="Fecha y hora local"]', '2025-06-21T15:00')
  await page.locator('.obs-main').evaluate((node) => node.scrollIntoView({ block: 'center' }))
  for (const mode of ['Sol', 'Tierra', 'Luna', 'Órbita', 'Horizonte']) {
    await page.locator('.obs-tabs button').filter({ hasText: mode }).click()
    await wait(2200)
    await stage.screenshot({ path: `/tmp/${version}/${mode}.png` })
    console.log(mode, await page.innerText('.obs-head'), errors)
  }
  if (version !== 'before') {
    await page.selectOption('[aria-label="Ritmo del recorrido"]', '2')
    await page.evaluate(() => {
      window.samples = []
      const header = document.querySelector('.obs-head')
      new MutationObserver(() => {
        const title = header.querySelector('b').innerText,
          mode = document.querySelector('.obs-tabs button[aria-pressed=true]').innerText
        if (window.samples.at(-1)?.title !== title)
          window.samples.push({ mode, title, time: performance.now() })
      }).observe(header, { subtree: true, childList: true, characterData: true })
    })
    await page.click('.tour-start')
    for (const mode of ['Sol', 'Tierra', 'Luna', 'Órbita']) {
      await page.waitForSelector(`.obs-tabs button[aria-pressed=true]:text-is("${mode}")`)
      console.log(mode, await page.innerText('.tour-info'))
    }
    await page.locator('.tour-info').waitFor({ state: 'detached' })
    const phases = await page.evaluate(() => window.samples.filter((sample) => sample.mode === 'Luna'))
    console.log(phases)
    assert.ok(new Set(phases.map((sample) => sample.title)).size >= 7)
    await page.click('.tour-start')
    await wait(1600)
    await stage.click()
    assert.equal(await page.locator('.tour-info').count(), 0)
    await page.click('[aria-label="Diagnóstico gráfico"]')
    const widths = []
    for (const profile of ['1', '2', '3', '0']) {
      await page.selectOption('[aria-label="Perfil gráfico"]', profile)
      await wait(950)
      widths.push(await stage.locator('canvas').evaluate((node) => node.width))
    }
    console.log(widths, await page.innerText('.render-stats'))
    assert.equal(new Set(widths).size, 4)
  }
  assert.deepEqual(errors, [])
} finally {
  console.log(errors, await page.video().path())
  await context.close()
}
