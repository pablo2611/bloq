import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ serviceWorkers: 'block', reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('http://localhost:3000')
  await page.waitForSelector('.scene.air')
  await page.evaluate(() => document.fonts.ready)
  for (const width of [
    320, 360, 390, 430, 540, 620, 621, 768, 781, 820, 950, 960, 1024, 1101, 1280, 1440, 1920,
  ]) {
    await page.setViewportSize({ width, height: 920 })
    const audit = await page.evaluate(async () => {
      const issues = []
      const bounds = []
      for (const item of document.querySelectorAll('.scene')) {
        const image = item.querySelector('img')
        await image.decode()
        const title = item.querySelector('b')
        const card = item.getBoundingClientRect(),
          art = image.getBoundingClientRect()
        if (
          art.left < card.left ||
          art.right > card.right ||
          art.bottom > card.bottom ||
          title.scrollWidth > title.clientWidth ||
          title.offsetHeight > 25 ||
          item.scrollWidth > item.clientWidth + 1
        )
          issues.push(item.className)
        bounds.push([item.clientWidth, item.clientHeight, image.width, image.height])
      }
      if (document.body.scrollWidth > innerWidth) issues.push('overflow')
      return { issues, bounds }
    })
    if (audit.issues.length) errors.push([width, audit.issues])
    console.log(width, JSON.stringify(audit))
  }
  assert.equal(await page.locator('canvas').count(), 0)
  await page.click('.cityToggle')
  await page.waitForSelector('.city canvas')
  await page.waitForTimeout(1800)
  await page.click('.cityToggle')
  await page.waitForSelector('.hero .panorama')
  await page.click('.scene.weather')
  await page.waitForSelector('.weatherModel canvas')
  await page.click('.pageTitle button')
  await page.click('.scene.quakes')
  await page.selectOption('[aria-label="Elegir sismo"]', { index: 1 })
  await page.waitForSelector('.geoInfo a')
  console.log(errors)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
