import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import rows from './land.json'
import { plastic, stud as studSize } from './studio/materials.json'

export const radians = Math.PI / 180
export type Point = [number, number, number]
export type Piece = { at: Point; size: Point; color: string; rotation?: THREE.Quaternion; stud?: boolean }
export const brick = (at: Point, size: Point, color: string, stud = true): Piece => ({
  at,
  size,
  color,
  stud,
})
export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function direction(lat: number, lon: number) {
  const ring = Math.cos(lat * radians)
  return new THREE.Vector3(
    ring * Math.sin(lon * radians),
    Math.sin(lat * radians),
    ring * Math.cos(lon * radians),
  )
}
export function country(lat: number, lon: number) {
  const row = rows[Math.max(0, Math.min(719, Math.floor((90 - lat) * 4)))]
  const column = Math.floor((lon + 180) * 4) % 1440
  return row.find(([start, end]) => column >= Number(start) && column < Number(end))?.[2] as
    string | undefined
}
const standard = new THREE.MeshStandardMaterial({ roughness: plastic.roughness, metalness: plastic.metalness })
const box = new THREE.BoxGeometry(1, 1, 1)
const cylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 10)
const identity = new THREE.Quaternion()
export const Bricks = React.memo(function Bricks({
  pieces,
  material = standard,
  shadow = false,
}: {
  pieces: Piece[]
  material?: THREE.Material
  shadow?: boolean
}) {
  const cores = useRef<THREE.InstancedMesh>(null!),
    dots = useRef<THREE.InstancedMesh>(null!)
  const count = useMemo(() => pieces.filter((piece) => piece.stud).length, [pieces])
  useLayoutEffect(() => {
    const transform = new THREE.Object3D(),
      color = new THREE.Color(),
      normal = new THREE.Vector3()
    let studIndex = 0
    pieces.forEach(({ at, size, rotation, stud, color: tint }, index) => {
      transform.position.set(...at)
      transform.quaternion.copy(rotation ?? identity)
      transform.scale.set(...size)
      transform.updateMatrix()
      cores.current.setMatrixAt(index, transform.matrix)
      cores.current.setColorAt(index, color.set(tint))
      if (!stud) return
      const width = Math.min(size[0], size[2])
      const diameter = width * studSize.diameter
      normal.set(0, size[1] / 2 + width * (studSize.height / 2 - 0.01), 0).applyQuaternion(transform.quaternion)
      transform.position.add(normal)
      transform.scale.set(diameter, width * studSize.height, diameter)
      transform.updateMatrix()
      dots.current.setMatrixAt(studIndex, transform.matrix)
      dots.current.setColorAt(studIndex++, color)
    })
    for (const mesh of [cores.current, dots.current]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [pieces])
  return (
    <>
      <instancedMesh
        ref={cores}
        args={[box, material, pieces.length]}
        castShadow={shadow}
        receiveShadow={shadow}
      />
      <instancedMesh ref={dots} args={[cylinder, material, count]} receiveShadow={shadow} />
    </>
  )
})

const palettes: Record<string, string[]> = {
  Mercury: ['#aaa399', '#807971', '#d6cbb7'],
  Venus: ['#ffb95e', '#fed999', '#de8136'],
  Mars: ['#ee6033', '#c64125', '#ff9051'],
  Jupiter: ['#edbf97', '#d08b61', '#ffe2be', '#bc623c', '#fee6cc'],
  Saturn: ['#ffce69', '#efab52', '#ffe19b'],
  Uranus: ['#7ae5ed', '#a1f2f2', '#48baca'],
  Neptune: ['#3555db', '#367cec', '#2752b0'],
  Moon: ['#c9cbd4', '#aaaeba', '#e5e6ed'],
  Sun: ['#ff9a16', '#ffc532', '#ff7811'],
}
export function shell(body: string, bands: number, highlight?: string) {
  const pieces: Piece[] = []
  const random = randomSequence(925)
  const step = Math.PI / bands
  const colors = palettes[body] ?? palettes.Moon
  const striped = ['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Venus'].includes(body)
  for (let ring = 0; ring < bands; ring++) {
    const lat = 90 - ((ring + 0.5) * 180) / bands,
      around = Math.max(4, Math.round(2 * bands * Math.cos(lat * radians)))
    for (let index = 0; index < around; index++) {
      const lon = ((index + 0.5) * 360) / around - 180
      const normal = direction(lat, lon)
      const rotation = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(Math.PI / 2 - lat * radians, lon * radians, 0, 'YXZ'),
      )
      let color: string
      let raised = 0
      if (body === 'Earth') {
        const land = country(lat, lon)
        color =
          land === highlight && land
            ? '#ffc13d'
            : Math.abs(lat) > 73
              ? '#f1fbff'
              : land
                ? random() > 0.55
                  ? '#64c650'
                  : '#41ab54'
                : random() > 0.45
                  ? '#1977da'
                  : '#208bea'
        if (land) raised = step * 0.24
      } else color = colors[striped ? ring % colors.length : Math.floor(random() * colors.length)]
      const depth = step * 0.6
      pieces.push({
        at: normal.multiplyScalar(1 - depth / 2 + raised).toArray(),
        size: [step * 0.99, depth, step * 0.99],
        rotation,
        color,
        stud: body !== 'Sun' || ring % 2 === 0,
      })
    }
  }
  return pieces
}
export function SphereBlocks({
  body,
  bands,
  highlight,
  material,
  shadow = false,
}: {
  body: string
  bands: number
  highlight?: string
  material?: THREE.Material
  shadow?: boolean
}) {
  const pieces = useMemo(() => shell(body, bands, highlight), [body, bands, highlight])
  return (
    <>
      <mesh castShadow={shadow}>
        <sphereGeometry args={[1 - (0.43 * Math.PI) / bands, 28, 18]} />
        <meshStandardMaterial color={body === 'Earth' ? '#1559aa' : pieces[0].color} />
      </mesh>
      <Bricks pieces={pieces} material={material} shadow={shadow} />
    </>
  )
}

export function Stars({ count = 5000 }: { count?: number }) {
  const geometry = useMemo(() => {
    const random = randomSequence(432),
      positions = new Float32Array(count * 3),
      magnitudes = new Float32Array(count)
    for (let index = 0; index < count; index++) {
      direction(Math.asin(2 * random() - 1) / radians, 360 * random())
        .multiplyScalar(260)
        .toArray(positions, index * 3)
      magnitudes[index] = random() ** 3
    }
    const data = new THREE.BufferGeometry()
    data.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    data.setAttribute('magnitude', new THREE.BufferAttribute(magnitudes, 1))
    return data
  }, [count])
  const stars = useRef<THREE.Points>(null!)
  useFrame(({ camera }) => stars.current.position.copy(camera.position))
  return (
    <points ref={stars} geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        transparent
        depthWrite={false}
        vertexShader={`attribute float magnitude; varying float lightPower;void main(){lightPower=magnitude; gl_PointSize=1.1+2.1*magnitude;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`varying float lightPower; void main(){float alpha=1.-smoothstep(.08,.5,length(gl_PointCoord-.5)); gl_FragColor=vec4(mix(vec3(.45,.62,1.),vec3(1.,.94,.8),lightPower),alpha*(.48+.52*lightPower));}`}
      />
    </points>
  )
}

class Boundary extends React.Component<{ children: React.ReactNode }, { error: boolean }> {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  render() {
    return this.state.error ? (
      <span className="glError">No se pudo iniciar la escena WebGL 2.</span>
    ) : (
      this.props.children
    )
  }
}
export function Stage({
  children,
  position = [0, 0, 6],
  shadows = false,
  label,
  orthographic = false,
  interactive = true,
  animated = false,
  quality = 1,
  pixels,
}: {
  children: React.ReactNode
  position?: Point
  shadows?: boolean
  label: string
  orthographic?: boolean
  interactive?: boolean
  animated?: boolean
  quality?: number
  pixels?: number
}) {
  const host = useRef<HTMLDivElement>(null!),
    [visible, setVisible] = useState(true),
    [software, setSoftware] = useState(false)
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    watch.observe(host.current)
    return () => watch.disconnect()
  }, [])
  return (
    <div ref={host} className="stage" aria-label={label}>
      <Boundary>
        <Canvas
          dpr={
            pixels ??
            (software
              ? 0.78 * quality
              : quality === 1
                ? [1, 1.5]
                : Math.min(1.5, Math.max(1, window.devicePixelRatio)) * quality)
          }
          onCreated={({ gl }) => {
            const context = gl.getContext(),
              info = context.getExtension('WEBGL_debug_renderer_info')
            if (
              info &&
              /swiftshader|llvmpipe|software/i.test(context.getParameter(info.UNMASKED_RENDERER_WEBGL))
            )
              setSoftware(true)
          }}
          frameloop={!visible ? 'never' : animated ? 'always' : 'demand'}
          orthographic={orthographic}
          camera={{ position, fov: 40, near: 0.005, far: 550, zoom: orthographic ? 20 : 1 }}
          shadows={shadows && !software ? 'basic' : false}
          gl={{
            antialias: !shadows && pixels === undefined,
            alpha: true,
            powerPreference: 'high-performance',
          }}
          style={{ touchAction: interactive ? 'none' : 'auto' }}
          fallback={<span className="glError">Se necesita WebGL 2.</span>}
        >
          {children}
        </Canvas>
      </Boundary>
    </div>
  )
}
