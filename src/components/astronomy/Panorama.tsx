import React, { useEffect, useLayoutEffect, useMemo } from 'react'
import { Html, OrbitControls } from '@react-three/drei'
import { useThree, useFrame } from '@react-three/fiber'
import { FrameClock } from './RenderRuntime'
import * as Three from 'three'
import * as Astro from 'astronomy-engine'

import { AtmosphericSky } from './AtmosphericSky'

import { MoonModel, horizontal, lunarView, horizonRotation } from './MoonModel'
import { SunModel } from './SunModel'
import { orientation, rad, fromEQJ } from '../../utils/coordinateTransforms'
import { useSky } from '../../store/observatoryStore'
import { apparent, type Sky, type Daily } from '../../services/astronomyService'
import stars from '../../data/skyStars.json'

const radius = 4.35
const zenith = new Three.Vector3(0, 1, 0)
const constellations: [string, number[]][] = [
  ['Orión', [27989, 25336, 25930, 24436, 27366, 26727, 27989, 26727, 26311, 25930]],
  ['Osa Mayor', [67301, 65378, 62956, 59774, 58001, 53910, 54061, 59774]],
  ['Cruz del Sur', [60718, 61084]],
  ['', [62434, 59747]],
  ['Casiopea', [746, 3179, 4427, 6686, 8886]],
]
const names: Record<number, string> = {
  32349: 'Sirio',
  11767: 'Polaris',
  91262: 'Vega',
  97649: 'Altair',
  102098: 'Deneb',
  71683: 'Alfa Centauri',
  24436: 'Rigel',
  27989: 'Betelgeuse',
}
function Label({
  point,
  children,
  tone = '',
}: {
  point: Three.Vector3
  children: React.ReactNode
  tone?: string
}) {
  return (
    <Html center position={point} zIndexRange={[5, 1]} style={{ pointerEvents: 'none' }}>
      <span className={'obs-label ' + tone}>{children}</span>
    </Html>
  )
}
function Segments({
  points,
  color,
  opacity = 0.55,
}: {
  points: Three.Vector3[]
  color: string
  opacity?: number
}) {
  const geometry = useMemo(() => new Three.BufferGeometry().setFromPoints(points), [points])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial transparent opacity={opacity} color={color} depthWrite={false} />
    </lineSegments>
  )
}
function connect(path: Three.Vector3[], below: boolean) {
  const points: Three.Vector3[] = []
  for (let index = 1; index < path.length; index++)
    if (below || Math.min(path[index].y, path[index - 1].y) >= -1e-6)
      points.push(path[index - 1], path[index])
  return points
}
function arc(fn: (angle: number) => Three.Vector3, below: boolean) {
  return connect(
    Array.from({ length: 121 }, (_, index) => fn(index * 3)),
    below,
  )
}
const circle = (alt: number, scale = radius) =>
  arc((angle) => horizontal(alt, angle).multiplyScalar(scale), true)
const baseline = circle(0)
function References({ sky, below }: { sky: Sky; below: boolean }) {
  const planes = useMemo(
    () =>
      [Astro.Rotation_EQD_HOR(sky.time, sky.site), Astro.Rotation_ECL_HOR(sky.time, sky.site)].map(
        (rotation) =>
          arc((angle) => {
            const vector = Astro.RotateVector(
              rotation,
              new Astro.Vector(Math.cos(angle * rad), Math.sin(angle * rad), 0, sky.time),
            )
            return new Three.Vector3(-vector.y, vector.z, -vector.x).multiplyScalar(radius)
          }, below),
      ),
    [sky, below],
  )
  return (
    <>
      <Segments points={planes[0]} color="#65fff0" />
      <Segments points={planes[1]} color="#ffa6ed" />
      <Label point={zenith.clone().multiplyScalar(radius)}>Cenit</Label>
      {below && <Label point={zenith.clone().multiplyScalar(-radius)}>Nadir</Label>}
    </>
  )
}
function Catalog({ sky, below, guide }: { sky: Sky; below: boolean; guide: boolean }) {
  const { points, lines, labels } = useMemo(() => {
    const epoch = new Astro.AstroTime(0)
    const visible = new Map<number, Three.Vector3>(),
      points: Three.Vector3[] = [],
      lines: Three.Vector3[] = [],
      labels: [string, Three.Vector3][] = [],
      luminance: number[] = []
    for (const [id, ra, dec, mag] of stars) {
      const vec = fromEQJ(
        new Astro.Vector(
          Math.cos(ra * rad) * Math.cos(dec * rad),
          Math.sin(ra * rad) * Math.cos(dec * rad),
          Math.sin(dec * rad),
          epoch,
        ),
      )
      const point = vec.multiplyScalar(radius)
      visible.set(id, point)
      points.push(point)
      luminance.push(Three.MathUtils.clamp(1.1 - 0.15 * mag, 0.28, 1))
      if (names[id] && (below || mag < 1.2)) labels.push([names[id], point])
    }
    for (const [name, ids] of constellations) {
      const middle = visible.get(ids[Math.floor(ids.length / 2)])
      if (name && middle) labels.push([name, middle])
      for (let index = 1; index < ids.length; index++) {
        const first = visible.get(ids[index - 1]),
          last = visible.get(ids[index])
        if (first && last) lines.push(first, last)
      }
    }
    return {
      points: new Three.BufferGeometry()
        .setFromPoints(points)
        .setAttribute('intensity', new Three.Float32BufferAttribute(luminance, 1)),
      lines,
      labels,
    }
  }, [below])
  useEffect(() => () => points.dispose(), [points])
  const opacity = below ? 1 : Three.MathUtils.clamp((-sky.sun.altitude - 2) / 12, 0, 1)
  const rotation = horizonRotation(sky.time, sky.site)
  const visibleLines = useMemo(() => {
    if (!guide) return []
    const segments = []
    for (let index = 0; index < lines.length; index += 2) {
      const first = lines[index].clone().applyQuaternion(rotation),
        last = lines[index + 1].clone().applyQuaternion(rotation)
      if (below || Math.min(first.y, last.y) >= 0) segments.push(first, last)
    }
    return segments
  }, [lines, below, guide, sky])
  return (
    <>
      <points geometry={points} quaternion={rotation}>
        <shaderMaterial
          depthWrite={false}
          transparent
          uniforms={{ fade: { value: opacity }, below: { value: below } }}
          vertexShader="uniform bool below;attribute float intensity;varying float power;void main(){power=below||(modelMatrix*vec4(position,1.)).y>=0.?intensity:0.;gl_PointSize=1.+3.*intensity;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          fragmentShader="varying float power;uniform float fade;void main(){float spot=1.-smoothstep(.12,.52,distance(gl_PointCoord,vec2(.5)));gl_FragColor=vec4(.91,.96,1.,power*fade*spot);}"
        />
      </points>
      {guide && <Segments points={visibleLines} color="#9dc6ff" opacity={opacity * 0.7} />}
      {guide &&
        opacity > 0.5 &&
        labels.map(([title, point]) => {
          const local = point.clone().applyQuaternion(rotation)
          return (
            (below || local.y >= 0) && (
              <Label key={title} point={local} tone="constellation">
                {title}
              </Label>
            )
          )
        })}
    </>
  )
}
function Tracks({ daily, below }: { daily: Daily; below: boolean }) {
  const points = useMemo(
    () =>
      (['solar', 'lunar'] as const).map((key) =>
        connect(
          daily.path.map((row) => horizontal(row[key].altitude, row[key].azimuth).multiplyScalar(radius)),
          below,
        ),
      ),
    [daily, below],
  )
  return (
    <>
      <Segments points={points[0]} color="#ffce38" opacity={1} />
      <Segments points={points[1]} color="#e9eaff" opacity={0.94} />
    </>
  )
}
export function Panorama({
  sky,
  daily,
  cover,
  reset,
  active,
}: {
  sky: Sky
  daily: Daily
  cover: number
  reset: number
  active: boolean
}) {
  const { below, guide, paths, stars: showStars, clouds, place } = useSky()
  const { camera, invalidate, gl } = useThree()
  const clock = React.useContext(FrameClock)
  const zoomTarget = React.useRef(86)
  const solar = React.useRef<Three.Group>(null!),
    lunar = React.useRef<Three.Group>(null!)
  const sun = useMemo(() => new Three.Vector3(), []),
    light = useMemo(() => new Three.Vector3(), [])
  useFrame((_, delta) => {
    if (!active) return
    const lens = camera as Three.PerspectiveCamera
    if (lens.fov !== zoomTarget.current) {
      lens.fov = Three.MathUtils.damp(lens.fov, zoomTarget.current, 14, Math.min(delta, 0.1))
      if (Math.abs(lens.fov - zoomTarget.current) < 0.02) lens.fov = zoomTarget.current
      lens.updateProjectionMatrix()
      invalidate()
    }
    const time = new Astro.AstroTime(new Date(clock.ms))
    const view = lunarView(time, sky.site)
    const sunlight = apparent(Astro.Body.Sun, time, sky.site),
      moonlight = apparent(Astro.Body.Moon, time, sky.site)
    sun.copy(horizontal(sunlight.altitude, sunlight.azimuth))
    solar.current.visible = below || sunlight.altitude >= 0
    solar.current.position.copy(sun).multiplyScalar(radius)
    solar.current.quaternion.copy(view.toLocal).multiply(orientation('Sun', time)!)
    lunar.current.visible = below || moonlight.altitude >= 0
    lunar.current.position.copy(horizontal(moonlight.altitude, moonlight.azimuth)).multiplyScalar(radius)
    lunar.current.quaternion.copy(view.spin)
    light.copy(view.sun)
  }, -0.5)
  useLayoutEffect(() => {
    if (!active) return
    const lens = camera as Three.PerspectiveCamera
    const target =
      sky.sun.altitude >= 0
        ? sky.sun
        : sky.moon.altitude >= 0
          ? sky.moon
          : daily.path.reduce(
              (highest, row) => (row.solar.altitude > highest.altitude ? row.solar : highest),
              daily.path[0].solar,
            )
    lens.fov = Math.max(86, target.altitude + 28)
    zoomTarget.current = lens.fov
    lens.updateProjectionMatrix()
    lens.position.copy(horizontal(Math.max(17, target.altitude * 0.5), target.azimuth)).multiplyScalar(-0.008)
    lens.lookAt(0, 0, 0)
    invalidate()
    const zoom = (event: WheelEvent) => {
      event.preventDefault()
      zoomTarget.current = Three.MathUtils.clamp(zoomTarget.current + event.deltaY * 0.055, 28, 118)
      invalidate()
    }
    const canvas = gl.domElement
    canvas.addEventListener('wheel', zoom, { passive: false })
    return () => canvas.removeEventListener('wheel', zoom)
  }, [reset, place, camera, active])
  return (
    <group visible={active}>
      {active && (
        <OrbitControls
          makeDefault
          enablePan={false}
          enableZoom={false}
          minDistance={0.008}
          maxDistance={0.008}
          minPolarAngle={below ? 0.01 : Math.PI / 2}
          maxPolarAngle={Math.PI - 0.01}
          rotateSpeed={-0.36}
        />
      )}
      <AtmosphericSky sun={sun} cover={clouds ? cover : 0} />
      <ambientLight intensity={0.48} />
      <Segments points={baseline} color="#e4f3ff" opacity={0.48} />
      {active &&
        ['N', 'E', 'S', 'O'].map((title, index) => (
          <Label key={title} point={horizontal(2, index * 90).multiplyScalar(radius)}>
            {title}
          </Label>
        ))}
      {active && paths && <Tracks daily={daily} below={below} />}
      {active && guide && <References sky={sky} below={below} />}
      {active && showStars && (below || sky.sun.altitude < -2) && (
        <Catalog sky={sky} below={below} guide={guide} />
      )}
      <group ref={solar} scale={0.23}>
        <SunModel bands={12} />
      </group>
      <group ref={lunar} scale={0.215}>
        <MoonModel rotation={identity} light={light} />
      </group>
    </group>
  )
}
const identity = new Three.Quaternion()
