import { chromium } from 'playwright'
import express from 'express'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = express()
const oldFiles = express.static(process.argv[2])
const newFiles = express.static('dist')
let updated = false
app.use((request, response, next) => (updated ? newFiles : oldFiles)(request, response, next))
const server = app.listen(0, '127.0.0.1')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox','--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const url = `http://127.0.0.1:${server.address().port}/`
  await page.goto(url)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  console.log('Antes', await page.evaluate(() => caches.keys()))
  await page.reload()
  await page.waitForSelector('.scene.air')
  updated = true
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update()).catch(() => {})
  const build = readFileSync('dist/index.html','utf8').match(/name="bloq-build" content="([a-f0-9]+)"/)[1]
  await page.waitForSelector(`meta[name=bloq-build][content="${build}"]`, {state:'attached'})
  await page.waitForSelector('.scene.air')
  assert.deepEqual(await page.evaluate(() => caches.keys()), [`bloq-${build}`])
  console.log('Después', build)
} finally {
  await browser.close()
  server.close()
}
