import React, { createContext, useLayoutEffect, useMemo, useRef } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import { FramebufferTexture, Mesh, ShaderMaterial, LinearFilter } from 'three'
import { simulationTime, surfaceTime, useSky } from '../../store/observatoryStore'

export const FrameClock = createContext({ ms: 0, now: 0, surface: 0, level: 1 })
export const profiles = ['Rendimiento', 'Equilibrado', 'Alta calidad', 'Ultra']
export const build =
  document.querySelector<HTMLMetaElement>('meta[name=bloq-build]')?.content.slice(0, 8) ?? 'local'
type Capture = React.MutableRefObject<((change: () => void) => void) | null>
export function RenderRuntime({
  children,
  capture,
  adjust,
  quality,
}: {
  children: React.ReactNode
  capture: Capture
  adjust: (value: number) => void
  quality: number
}) {
  const { scene, gl, invalidate } = useThree()
  const clock = useMemo(() => ({ ms: 0, now: 0, surface: 0, level: 1 }), [])
  const curtain = useRef<Mesh<never, ShaderMaterial>>(null!)
  const transition = useRef(0)
  const uniforms = useMemo(
    () => ({ previousFrame: { value: null as FramebufferTexture | null }, fade: { value: 0 } }),
    [],
  )
  const settings = useRef(quality)
  settings.current = quality
  useFrame(() => {
    clock.now = performance.now()
    clock.level = settings.current
    if (transition.current) {
      const progress = Math.min(1, (clock.now - transition.current) / 650)
      curtain.current.material.uniforms.fade.value = 1 - progress * progress * (3 - 2 * progress)
      curtain.current.visible = progress < 1
      if (progress < 1) invalidate()
      else transition.current = 0
    }
    clock.ms = simulationTime(clock.now)
    clock.surface = surfaceTime(clock.ms)
  }, -3)
  useLayoutEffect(() => {
    const canvas = gl.domElement
    const original = scene.onAfterRender
    const context = gl.getContext(),
      debug = context.getExtension('WEBGL_debug_renderer_info')
    const renderer = context.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : context.RENDERER)
    canvas.dataset.renderer = renderer
    if (/swiftshader|llvmpipe|software/i.test(renderer)) adjust(0)
    let pending: (() => void) | null = null
    let previous = useSky.getState().mode
    let start = 0,
      frames = 0,
      last = 0,
      fast = 0
    let idle: number
    function clear() {
      start = frames = fast = 0
      delete canvas.dataset.fps
      canvas.removeAttribute('title')
    }
    capture.current = (change) => {
      if (
        gl.getContext().isContextLost() ||
        document.hidden ||
        matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        change()
        return
      }
      pending = change
      invalidate()
    }
    scene.onAfterRender = function (...args) {
      original.apply(this, args)
      const mode = useSky.getState().mode
      if (pending) {
        const change = pending
        pending = null
        let texture = uniforms.previousFrame.value
        if (!texture || texture.image.width !== canvas.width || texture.image.height !== canvas.height) {
          texture?.dispose()
          texture = uniforms.previousFrame.value = new FramebufferTexture(canvas.width, canvas.height)
          texture.magFilter = texture.minFilter = LinearFilter
        }
        gl.copyFramebufferToTexture(texture)
        curtain.current.material.uniforms.previousFrame.value = texture
        transition.current = performance.now()
        change()
        invalidate()
      }
      const now = performance.now()
      if (mode !== previous || now - last > 1800 || document.hidden) clear()
      previous = mode
      last = now
      clearTimeout(idle)
      idle = window.setTimeout(clear, 1800)
      if (!start) {
        start = now
        return
      }
      frames++
      if (now - start < 1400 || frames < 3) return
      const fps = (1000 * frames) / (now - start)
      canvas.dataset.fps = fps.toFixed(1)
      canvas.dataset.calls = String(gl.info.render.calls)
      canvas.dataset.triangles = String(gl.info.render.triangles)
      canvas.title = `${canvas.dataset.fps} FPS · ${gl.info.render.calls} llamadas · ${canvas.width} × ${canvas.height}`
      frames = 0
      start = now
      const rate = useSky.getState().rate
      if (!rate || (Math.abs(rate) === 1 && mode !== 'Sol' && mode !== 'Órbita')) return
      fast = fps > 55 ? fast + 1 : 0
      const current = settings.current
      if (fps < 35 && current > 0) adjust(current - 1)
      if (fast >= 3 && current < 3) {
        adjust(current + 1)
        fast = 0
      }
    }
    const lost = (event: Event) => {
      event.preventDefault()
      clear()
      transition.current = 0
      curtain.current.visible = false
      pending?.()
      pending = null
    }
    const restored = () => {
      clear()
      invalidate()
    }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    return () => {
      clearTimeout(idle)
      uniforms.previousFrame.value?.dispose()
      uniforms.previousFrame.value = null
      capture.current = null
      scene.onAfterRender = original
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
    }
  }, [gl, scene, invalidate, capture, adjust, uniforms])
  return (
    <FrameClock.Provider value={clock}>
      {children}
      <mesh ref={curtain} visible={false} frustumCulled={false} renderOrder={999}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          transparent
          depthTest={false}
          depthWrite={false}
          uniforms={uniforms}
          vertexShader="varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}"
          fragmentShader="varying vec2 coord; uniform sampler2D previousFrame; uniform float fade;void main(){vec4 old=texture2D(previousFrame,coord);gl_FragColor=vec4(old.rgb+vec3(.025,.048,.105)*(1.-old.a),fade);}"
        />
      </mesh>
    </FrameClock.Provider>
  )
}
