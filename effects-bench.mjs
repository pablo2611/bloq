import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  for (const folder of process.argv.slice(2)) {
    for (const solar of [true, false]) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 850 }, serviceWorkers: 'block' })
      page.setDefaultTimeout(60000)
      const errors = []
      page.on('pageerror', (err) => errors.push(err.message))
      page.on('console', (msg) => {
        if (/Shader Error|INVALID_OPERATION/.test(msg.text())) errors.push(msg.text())
      })
      await page.route('http://localhost:3000/**', (route) => {
        const pathname = new URL(route.request().url()).pathname
        const path = join(folder, pathname === '/' ? 'index.html' : pathname)
        return existsSync(path) ? route.fulfill({ path }) : route.continue()
      })
      await page.addInitScript(() => {
        const prototype = WebGL2RenderingContext.prototype
        const frames = (window.framesMeasured = [])
        const current = new WeakMap(),
          sizes = new WeakMap()
        const viewport = prototype.viewport
        prototype.viewport = function (left, top, width, height) {
          sizes.set(this, [width, height])
          viewport.call(this, left, top, width, height)
        }
        for (const name of ['drawArrays', 'drawElements', 'drawElementsInstanced', 'drawArraysInstanced']) {
          const draw = prototype[name]
          prototype[name] = function (...params) {
            if (this.canvas.closest('.universe,.obs-month')) {
              if (!current.has(this)) {
                const row = { calls: 0, passes: [], pixels: 0 }
                current.set(this, row)
                queueMicrotask(() => {
                  current.delete(this)
                  frames.push(row)
                })
              }
              const row = current.get(this)
              row.calls++
              if (name === 'drawArrays' && params[0] === this.TRIANGLES && params[2] === 3) {
                const [width, height] = sizes.get(this) ?? [this.drawingBufferWidth, this.drawingBufferHeight]
                row.passes.push([width, height])
                row.pixels += width * height
              }
            }
            draw.apply(this, params)
          }
        }
      })
      await page.goto('http://localhost:3000')
      await page.click(solar ? '.scene.space' : '.scene.air')
      await page.locator(solar ? '.universe canvas' : '.obs-month canvas').scrollIntoViewIfNeeded()
      await page.waitForFunction(() => window.framesMeasured.length > 0)
      await page.waitForTimeout(2100)
      const data = await page.evaluate(() => window.framesMeasured.at(-1))
      assert.deepEqual(errors.slice(0, 1), [])
      console.log(JSON.stringify({ folder, scene: solar ? 'Bloom' : 'Calendario', ...data }))
      await page.close()
    }
  }
} finally {
  await browser.close()
}
