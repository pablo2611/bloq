import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: [
    '--no-sandbox',
    ...(process.env.HARDWARE ? [] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']),
  ],
})
try {
  const system = await browser.newBrowserCDPSession()
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } })
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (/Shader Error|INVALID_OPERATION/.test(msg.text())) errors.push(msg.text())
  })
  const session = await page.context().newCDPSession(page)
  const cpu = async () => (await system.send('SystemInfo.getProcessInfo')).processInfo
  await page.goto(process.env.URL_BLOQ || 'http://localhost:3000')
  await page.click('.scene.air')
  const canvas = page.locator('.obs-stage .stage canvas')
  await canvas.waitFor()
  await page.fill('[aria-label="Fecha y hora local"]', '2025-06-21T15:00')
  await page.selectOption('[aria-label="Velocidad"]', '60')
  await page.click('[aria-label="Reproducir"]')
  const device = await canvas.evaluate((element, measureGPU) => {
    const gl = element.getContext('webgl2')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    let timer = measureGPU && gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const samples = (window.samples = [])
    const clear = gl.clear.bind(gl)
    const queries = []
    const checks = (window.indicatorChecks = [])
    let previous,
      serial = 0
    new MutationObserver(() => {
      if (!element.dataset.fps) {
        previous = undefined
        return
      }
      const now = performance.now()
      if (previous) {
        const observed = (1000 * (serial - previous.serial)) / (now - previous.now)
        checks.push({ observed, displayed: Number(element.dataset.fps) })
      }
      previous = { serial, now }
    }).observe(element, { attributes: true, attributeFilter: ['data-fps'] })
    element.addEventListener('webglcontextlost', () => {
      queries.length = 0
      timer = null
    })
    element.addEventListener('webglcontextrestored', () => {
      timer = measureGPU && gl.getExtension('EXT_disjoint_timer_query_webgl2')
    })
    gl.clear = (mask) => {
      serial++
      const sample = { stamp: performance.now(), calls: 0, triangles: 0, width: element.width }
      samples.push(sample)
      if (timer) {
        if (gl.getParameter(timer.GPU_DISJOINT_EXT)) {
          for (const entry of queries) gl.deleteQuery(entry.id)
          queries.length = 0
        }
        while (queries.length && gl.getQueryParameter(queries[0].id, gl.QUERY_RESULT_AVAILABLE)) {
          const entry = queries.shift()
          entry.sample.gpu = gl.getQueryParameter(entry.id, gl.QUERY_RESULT) / 1e6
          gl.deleteQuery(entry.id)
        }
        const query = gl.createQuery()
        gl.beginQuery(timer.TIME_ELAPSED_EXT, query)
        queries.push({ id: query, sample })
        queueMicrotask(() => gl.endQuery(timer.TIME_ELAPSED_EXT))
      }
      clear(mask)
    }
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const draw = gl[name].bind(gl)
      gl[name] = (...params) => {
        const sample = samples.at(-1)
        if (sample) {
          sample.calls++
          if (params[0] === gl.TRIANGLES)
            sample.triangles +=
              ((name.includes('Elements') ? params[1] : params[2]) *
                (name.endsWith('Instanced') ? params.at(-1) : 1)) /
              3
        }
        draw(...params)
      }
    }
    return {
      renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      timer: !!timer,
    }
  }, !process.env.NO_TIMER)
  console.log(JSON.stringify({ ...device, version: browser.version() }))
  const modes = process.env.MODES?.split(',') || ['Sol', 'Luna', 'Tierra', 'Órbita', 'Horizonte']
  for (const mode of modes) {
    await page.locator('.obs-tabs button').filter({ hasText: mode }).first().click()
    await canvas.scrollIntoViewIfNeeded()
    await page.waitForTimeout(3200)
    await session.send('HeapProfiler.collectGarbage')
    await page.evaluate(() => {
      window.samples.length = 0
      window.indicatorChecks.length = 0
    })
    const start = await cpu(),
      stamp = performance.now()
    await page.waitForTimeout(5500)
    const end = await cpu(),
      elapsed = (performance.now() - stamp) / 1000
    const rows = await page.evaluate(() => window.samples.slice(0, -1))
    assert.deepEqual(errors.slice(0, 1), [])
    assert.ok(rows.length >= 3, mode)
    const intervals = rows.slice(1).map((row, index) => row.stamp - rows[index].stamp)
    const quantile = (values, portion = 0.5) =>
      values.sort((left, right) => left - right)[Math.floor(values.length * portion)]
    const processLoad = (type) =>
      (end
        .filter((proc) => proc.type === type)
        .reduce(
          (sum, proc) =>
            sum + proc.cpuTime - (start.find((item) => item.id === proc.id)?.cpuTime ?? proc.cpuTime),
          0,
        ) *
        100) /
      elapsed
    await session.send('HeapProfiler.collectGarbage')
    const heap = await session.send('Runtime.getHeapUsage')
    const gpu = rows.map((row) => row.gpu).filter(Number.isFinite)
    const checks = await page.evaluate(() => window.indicatorChecks)
    if (process.env.RESTORE) {
      assert.ok(checks.length > 0)
      const error = Math.max(...checks.map((row) => Math.abs(row.observed - row.displayed)))
      console.log(JSON.stringify({ indicatorMode: mode, windows: checks.length, maxError: error }))
      assert.ok(error < 0.5)
    }
    console.log(
      JSON.stringify({
        mode,
        frames: rows.length,
        ms: intervals.reduce((sum, value) => sum + value, 0) / intervals.length,
        p50: quantile(intervals),
        p95: quantile(intervals, 0.95),
        calls: quantile(rows.map((row) => row.calls)),
        triangles: quantile(rows.map((row) => row.triangles)),
        width: quantile(rows.map((row) => row.width)),
        cpuRenderer: processLoad('renderer'),
        cpuGPUProcess: processLoad('GPU'),
        heapMiB: heap.usedSize / 1048576,
        gpuMs: quantile(gpu) ?? null,
        indicator: await canvas.getAttribute('data-fps'),
      }),
    )
  }
  if (process.env.RESTORE) {
    const restored = await canvas.evaluate(
      (element) =>
        new Promise((resolve) => {
          const loss = element.getContext('webgl2').getExtension('WEBGL_lose_context')
          if (!loss) return resolve(false)
          element.addEventListener(
            'webglcontextlost',
            (event) => {
              event.preventDefault()
              setTimeout(() => loss.restoreContext(), 250)
            },
            { once: true },
          )
          element.addEventListener(
            'webglcontextrestored',
            () => {
              const count = window.samples.length
              setTimeout(
                () => resolve(window.samples.length > count + 1 && window.samples.at(-1).calls > 0),
                3000,
              )
            },
            { once: true },
          )
          setTimeout(() => resolve(false), 10000)
          loss.loseContext()
        }),
    )
    console.log({ restored })
    assert.ok(restored)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
