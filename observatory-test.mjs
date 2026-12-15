import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } })
  page.setDefaultTimeout(45000)
  const errors = []
  page.on('pageerror', (err) => {
    errors.push(err)
    console.error(err)
  })
  page.on('console', (msg) => {
    if (['warning', 'error'].includes(msg.type())) {
      console.log(msg.text().slice(0, 650))
      if (msg.text().includes('Shader Error')) errors.push(msg.text())
    }
  })
  await page.goto('http://localhost:3000')
  await page.click('.scene.air')
  const canvas = page.locator('.obs-stage .stage canvas')
  await canvas.waitFor()
  await canvas.evaluate((element) => {
    window.initialScene = element
    const gl = element.getContext('webgl2')
    const draw = gl.drawElementsInstanced.bind(gl)
    gl.drawElementsInstanced = (...params) => {
      window.lastBatch = params[4]
      draw(...params)
    }
  })
  await page.waitForTimeout(2100)
  const timing = await canvas.evaluate(async (element) => {
    const start = performance.now()
    let frames = 0
    while (performance.now() - start < 3500) {
      await new Promise(requestAnimationFrame)
      frames++
    }
    return { frames, elapsed: performance.now() - start, width: element.width, height: element.height }
  })
  console.log('Sol · RAF', timing)
  await page.click('[aria-label="Pausar"]')
  await page.click('[aria-label="Pantalla completa"]')
  await page.waitForSelector('.observatory-view.expanded')
  await page.click('[aria-label="Pantalla completa"]')
  await page.waitForSelector('.observatory-view:not(.expanded)')
  const date = page.locator('[aria-label="Fecha y hora local"]')
  await date.fill('2025-06-21T15:00')
  assert.equal(await page.locator('.obs-tabs button').count(), 5)
  await page.locator('.obs-tabs button').last().click()
  const shot = async (name) => {
    await page.waitForTimeout(1150)
    await page.locator('.obs-stage').screenshot({ path: `/tmp/sky-${name}.png` })
    console.log(name, await page.innerText('.obs-head'))
    assert.ok(await page.locator('.obs-stage canvas').evaluate((canvas) => !!canvas.getContext('webgl2')))
  }
  await shot('day')
  console.log(await page.innerText('.obs-metrics'), await page.locator('.obs-event').count())
  await date.fill('2025-06-21T01:30')
  await shot('night')
  for (const mode of ['Órbita', 'Luna', 'Sol', 'Tierra']) {
    await page.getByRole('button', { name: mode, exact: true }).first().click()
    if (mode === 'Luna') {
      await shot('fase')
      await page.selectOption('[aria-label="Región lunar"]', '7')
    }
    await shot(mode)
    if (mode === 'Órbita') {
      const bounds = await canvas.boundingBox()
      await canvas.click({ position: { x: bounds.width * 0.77, y: bounds.height / 2 } })
      await page.waitForSelector('.obs-tabs button[aria-pressed=true]:text-is("Sol")')
    }
  }
  await canvas.scrollIntoViewIfNeeded()
  const rect = await canvas.boundingBox()
  const centerX = rect.x + rect.width / 2,
    centerY = rect.y + rect.height / 2
  const before = await canvas.screenshot()
  await page.mouse.move(centerX, centerY)
  await page.mouse.down()
  await page.mouse.move(centerX + 95, centerY - 40, { steps: 5 })
  await page.mouse.up()
  await page.mouse.wheel(0, -230)
  await page.waitForTimeout(750)
  assert.ok(!before.equals(await canvas.screenshot()))
  await page.click('[aria-label="Restablecer cámara"]')
  await page.waitForTimeout(900)
  const near = await canvas.evaluate((element) => {
    if (window.initialScene !== element) throw Error('Se reemplazó el canvas')
    const count = window.lastBatch
    for (let index = 0; index < 25; index++)
      element.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 125 }))
    return count
  })
  await page.waitForTimeout(1200)
  const far = await page.evaluate(() => window.lastBatch)
  console.log('LOD · instancias de Tierra', near, far)
  assert.ok(far < near)
  await page.locator('.obs-location button').click()
  await page.getByRole('button', { name: 'Longyearbyen', exact: true }).first().click()
  console.log('polar', await page.innerText('.obs-metrics'))
  assert.match(await page.innerText('.obs-metrics'), /Sin cruce/)
  await page.fill('[aria-label="Comparar fecha"]', '2025-12-21')
  await page.waitForSelector('.obs-chart .recharts-line-curve')
  assert.equal(await page.locator('.obs-chart .recharts-line-curve').count(), 4)
  await page.locator('.obs-month').screenshot({ path: '/tmp/sky-month.png' })
  await page.click('[aria-label^="Día 12 ·"]')
  assert.equal(await date.inputValue(), '2025-06-12T12:00')
  await page.click('[aria-label="Invertir tiempo"]')
  await page.waitForTimeout(1300)
  await page.click('[aria-label="Pausar"]')
  assert.ok((await date.inputValue()) < '2025-06-12T12:00')
  await page.click('[aria-label="Ahora"]')
  await page.locator('.obs-location button').click()
  await page.fill('[aria-label="Buscar ciudad"]', 'Paris')
  await page.waitForSelector('.place-options button:has-text("París")')
  await page.locator('.obs-map canvas').click({ position: { x: 128, y: 60 } })
  await page.locator('.obs-places form button').click()
  assert.match(await page.innerText('.obs-location'), /Ubicación manual/)
  await page.waitForSelector('.obs-event')
  console.log(
    'events',
    await page.locator('.obs-event').first().innerText(),
    'weather',
    await page.locator('.obs-score').count(),
  )
  await page.selectOption('[aria-label="Tipo de fenómeno"]', 'Eclipses')
  await page.waitForSelector('.obs-event:has-text("Eclipse solar")')
  await page.selectOption('[aria-label="Tipo de fenómeno"]', 'Conjunciones')
  await page.waitForSelector('.obs-event:has-text("Venus")')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.obs-tabs button').first().click()
  await shot('mobile')
  await page.screenshot({ path: '/tmp/observatory-mobile.png' })
  console.log(
    'mobile',
    await page.evaluate(() => [document.body.scrollWidth, document.querySelector('.obs-stage').clientWidth]),
  )
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390)
  assert.equal(await page.locator('.stage > .glError').count(), 0)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.context().setOffline(true)
  await page.reload()
  await page.click('.scene.air')
  await page.waitForSelector('.obs-stage canvas')
  await page.waitForSelector('.obs-event')
  console.log('Offline: escena + eventos')
  assert.equal(errors.length, 0)
} finally {
  await browser.close()
}
