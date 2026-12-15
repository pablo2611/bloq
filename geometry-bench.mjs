import { chromium } from 'playwright'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const page = await browser.newPage()
  await page.route('http://localhost:3000/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' })
    return route.fulfill({ path: `node_modules/three/build${path}`, contentType: 'text/javascript' })
  })
  await page.goto('http://localhost:3000/')
  console.log(
    await page.evaluate(async () => {
      const Three = await import('/three.module.js')
      const renderer = new Three.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: false })
      renderer.setSize(480, 240)
      const camera = new Three.PerspectiveCamera(40, 2, 0.01, 20),
        scene = new Three.Scene()
      camera.position.z = 3.5
      const box = new Three.BoxGeometry(0.117, 0.074, 0.117),
        material = new Three.MeshBasicMaterial({ color: '#1f8abe' })
      const matrices = [],
        vertices = [],
        indices = []
      for (let ring = 0; ring < 26; ring++) {
        const polar = (Math.PI * (ring + 0.5)) / 26,
          count = Math.round(52 * Math.sin(polar))
        for (let slot = 0; slot < count; slot++) {
          const axis = new Three.Vector3().setFromSphericalCoords(1, polar, (slot * 2 * Math.PI) / count)
          if (axis.z < -0.25) continue
          const matrix = new Three.Matrix4()
            .makeRotationFromQuaternion(
              new Three.Quaternion().setFromUnitVectors(new Three.Vector3(0, 1, 0), axis),
            )
            .setPosition(axis)
          matrices.push(matrix)
          const transformed = box.clone().applyMatrix4(matrix)
          const offset = vertices.length / 3
          for (const index of transformed.index.array) indices.push(index + offset)
          vertices.push(...transformed.attributes.position.array)
        }
      }
      const batch = new Three.InstancedMesh(box, material, matrices.length)
      matrices.forEach((matrix, index) => batch.setMatrixAt(index, matrix))
      const geometry = new Three.BufferGeometry()
        .setAttribute('position', new Three.Float32BufferAttribute(vertices, 3))
        .setIndex(indices)
      const merged = new Three.Mesh(geometry, material),
        context = renderer.getContext(),
        pixel = new Uint8Array(4)
      const results = { merged: [], instanced: [] }
      for (let round = 0; round < 8; round++)
        for (const mesh of round % 2 ? [batch, merged] : [merged, batch]) {
          scene.clear()
          scene.add(mesh)
          const start = performance.now()
          for (let step = 0; step < 20; step++) {
            mesh.rotation.y = step * 0.005
            renderer.render(scene, camera)
            context.readPixels(240, 120, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel)
          }
          if (round > 0)
            results[mesh === batch ? 'instanced' : 'merged'].push((performance.now() - start) / 20)
        }
      return { pieces: batch.count, results }
    }),
  )
} finally {
  await browser.close()
}
