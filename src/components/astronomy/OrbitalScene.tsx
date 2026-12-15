import React, { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as Three from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as Astro from 'astronomy-engine'
import { shell, direction, randomSequence } from '../../../blocks'
import { BrickShell, Level, daylight } from './BrickShell'
import { FrameClock } from './RenderRuntime'
import { orientation, fromEQJ, rad } from '../../utils/coordinateTransforms'
import { useSky, patch, type Mode } from '../../store/observatoryStore'
import { observer, type Sky } from '../../services/astronomyService'
import { horizonRotation, lunarView, MoonModel, regions } from './MoonModel'
import { SunModel } from './SunModel'
import stars from '../../data/skyStars.json'

const zero = new Three.Vector3(),
  up = new Three.Vector3(0, 1, 0),
  front = new Three.Vector3(0, 0, 1)
const identity = new Three.Quaternion()
const look = (eye: Three.Vector3) =>
  new Three.Quaternion().setFromRotationMatrix(new Three.Matrix4().lookAt(eye, zero, up))
const moonScale = 2.85 / 0.00257
const tiers = [12, 26, 38, 50, 64]
function pose(time: Astro.AstroTime, site: Astro.Observer, mode: Mode) {
  const solar = fromEQJ(Astro.GeoVector(Astro.Body.Sun, time, true))
  const lunar = fromEQJ(Astro.GeoMoon(time))
  const light = solar
    .clone()
    .sub(mode === 'Luna' ? lunar : zero)
    .normalize()
  const spin = orientation('Moon', time)!
  const frame = new Three.Quaternion()
  if (useSky.getState().stabilized && (mode === 'Sol' || mode === 'Luna')) {
    const body = mode === 'Sol' ? solar : lunar
    frame.copy(look(fromEQJ(Astro.ObserverVector(time, site, false)).sub(body))).invert()
  } else if (mode === 'Luna') frame.copy(lunarView(time, site).face).multiply(spin.clone().invert())
  else if (mode === 'Sol') {
    const local = horizonRotation(time, site)
    frame
      .copy(look(solar.clone().negate().applyQuaternion(local)))
      .invert()
      .multiply(local)
  }
  const sun = solar.multiplyScalar(7.4),
    moon = lunar.multiplyScalar(moonScale)
  const focus =
    mode === 'Sol'
      ? sun
      : mode === 'Luna'
        ? moon
        : mode === 'Órbita'
          ? sun.clone().multiplyScalar(0.31)
          : zero
  return {
    sun,
    moon,
    light,
    frame,
    focus,
    spin,
    earth: orientation('Earth', time)!,
    solarSpin: orientation('Sun', time)!,
  }
}
function Background() {
  const data = useMemo(() => {
    const epoch = new Astro.AstroTime(0),
      positions: number[] = [],
      flux: number[] = []
    for (const [, ra, dec, mag] of stars) {
      const vector = fromEQJ(
        new Astro.Vector(
          Math.cos(ra * rad) * Math.cos(dec * rad),
          Math.sin(ra * rad) * Math.cos(dec * rad),
          Math.sin(dec * rad),
          epoch,
        ),
      )
      positions.push(...vector.multiplyScalar(245).toArray())
      flux.push(Math.min(1, 1.18 - mag * 0.17))
    }
    const random = randomSequence(854)
    for (let index = 0; index < 6200; index++) {
      const angle = random() * Math.PI * 2,
        latitude = Math.asin(2 * random() - 1),
        distance = 90 + random() * 180
      positions.push(
        distance * Math.cos(angle) * Math.cos(latitude),
        distance * Math.sin(latitude),
        distance * Math.sin(angle) * Math.cos(latitude),
      )
      flux.push(-random())
    }
    return { positions: new Float32Array(positions), flux: new Float32Array(flux) }
  }, [])
  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.positions, 3]} />
        <bufferAttribute attach="attributes-flux" args={[data.flux, 1]} />
      </bufferGeometry>
      <shaderMaterial
        transparent
        depthWrite={false}
        vertexShader={`attribute float flux; varying float power;
      void main(){power=flux;gl_PointSize=flux<0.?1.3:1.6+7.*flux*flux;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position-(flux<0.?cameraPosition:vec3(0.)),1.);}`}
        fragmentShader={`varying float power;void main(){float dist=length(gl_PointCoord-.5);float core=1.-smoothstep(.04,.28,dist);float glow=1.-smoothstep(.05,.5,dist);gl_FragColor=vec4(mix(vec3(.47,.7,1.),vec3(1.,.94,.84),max(0.,power)),(core+.32*glow)*(power<0.?.26:.46+.54*power));}`}
      />
    </points>
  )
}
function LunarPath({ day, visible }: { day: number; visible: boolean }) {
  const points = useMemo(() => new Float32Array(128 * 6), [])
  const path = useRef<Three.BufferAttribute>(null!)
  useLayoutEffect(() => {
    if (!visible) return
    const start = new Astro.AstroTime(day)
    for (let index = 0; index <= 128; index++) {
      const point = fromEQJ(Astro.GeoMoon(start.AddDays((index * 27.32166) / 128))).multiplyScalar(moonScale)
      if (index > 0) point.toArray(points, index * 6 - 3)
      if (index < 128) point.toArray(points, index * 6)
    }
    path.current.needsUpdate = true
  }, [day, visible, points])
  return (
    <lineSegments visible={visible} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute ref={path} attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#9ac6ff" transparent opacity={0.34} />
    </lineSegments>
  )
}
function Land({ bands }: { bands: number }) {
  const pieces = useMemo(() => shell('Earth', bands), [bands])
  const core = 1 - (0.43 * Math.PI) / bands
  return (
    <group>
      <mesh>
        <sphereGeometry args={[core, 28, 18]} />
        <meshStandardMaterial color="#1559aa" />
      </mesh>
      <BrickShell pieces={pieces} core={core - 0.012} />
    </group>
  )
}
function pin() {
  const outline = new Three.SphereGeometry(0.055, 20, 16).translate(0, 0.068, 0)
  outline.index!.array.reverse()
  const geometries = [
    new Three.CylinderGeometry(0.012, 0.012, 0.13, 12),
    new Three.SphereGeometry(0.044, 20, 16).translate(0, 0.068, 0),
    outline,
  ]
  geometries.forEach((geometry, index) => {
    const tint = new Three.Color(index === 1 ? '#ffb525' : 'white')
    const rgb = new Float32Array(geometry.getAttribute('position').count * 3)
    for (let offset = 0; offset < rgb.length; offset += 3) tint.toArray(rgb, offset)
    geometry.setAttribute('color', new Three.BufferAttribute(rgb, 3))
  })
  return mergeGeometries(geometries)
}
const marker = pin()
function Earth({ site }: { site: Three.Vector3 }) {
  return (
    <>
      <Level>
        {tiers.map((bands) => (
          <Land key={bands} bands={bands} />
        ))}
      </Level>
      <mesh>
        <sphereGeometry args={[1.065, 56, 36]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={Three.AdditiveBlending}
          side={Three.BackSide}
          vertexShader={`varying float edge;void main(){vec4 view=modelViewMatrix*vec4(position,1.);edge=abs(dot(normalize(view.xyz),normalize(normalMatrix*normal)));gl_Position=projectionMatrix*view;}`}
          fragmentShader={`varying float edge;void main(){gl_FragColor=vec4(.13,.58,1.,smoothstep(.0,.39,edge)*.87);}`}
        />
      </mesh>
      <mesh
        geometry={marker}
        position={site.clone().multiplyScalar(1.065)}
        quaternion={new Three.Quaternion().setFromUnitVectors(up, site)}
      >
        <meshBasicMaterial vertexColors />
      </mesh>
    </>
  )
}
function Target({ mode, radius }: { mode: Mode; radius: number }) {
  return (
    <mesh
      onClick={(event) => {
        event.stopPropagation()
        if (event.delta < 5) patch({ mode, stabilized: false })
      }}
    >
      <sphereGeometry args={[radius, 24, 16]} />
      <meshBasicMaterial visible={false} />
    </mesh>
  )
}
type Flight = {
  start: number
  rotation: Three.Quaternion
  goal: Three.Quaternion
  frame: Three.Quaternion
  focus: Three.Vector3
  distance: number
  fov: number
  end: number
  travel: boolean
  scales: number[]
}
export function OrbitalScene({
  sky,
  reset,
  selected,
  onSelect,
  mode,
}: {
  sky: Sky
  reset: number
  selected: number
  onSelect: (id: number) => void
  mode: Mode
}) {
  const place = useSky((state) => state.place)
  const clock = React.useContext(FrameClock)
  const active = mode !== 'Horizonte'
  const { camera, size, invalidate, gl } = useThree()
  const motion = useMemo(() => ({ yaw: 0, pitch: 0, zoom: 0, point: new Three.Spherical() }), []),
    frame = useRef<Three.Group>(null!),
    world = useRef<Three.Group>(null!),
    earth = useRef<Three.Group>(null!),
    sun = useRef<Three.Group>(null!),
    moon = useRef<Three.Group>(null!),
    light = useRef<Three.DirectionalLight>(null!)
  const flight = useRef<Flight | null>(null),
    previous = useRef<Mode | null>(null)
  const site = useMemo(() => direction(place.latitude, place.longitude), [place])
  const location = useMemo(() => observer(place), [place])
  const orbit = mode === 'Órbita',
    aspect = size.width / size.height
  const radius = mode === 'Sol' ? 1.55 : mode === 'Luna' ? 0.43 : 1
  const fov = mode === 'Luna' ? 14 : 40
  const magnification = Math.tan(20 * rad) / Math.tan(fov * rad * 0.5)
  const lens = camera as Three.PerspectiveCamera
  const cached = useRef<{
    ms: number
    mode: Mode
    place: typeof place
    value: ReturnType<typeof pose>
  } | null>(null)
  useLayoutEffect(() => {
    if (!active) return
    const canvas = gl.domElement,
      fingers = new Map<number, Three.Vector2>()
    function down(event: PointerEvent) {
      canvas.setPointerCapture(event.pointerId)
      fingers.set(event.pointerId, new Three.Vector2(event.clientX, event.clientY))
    }
    function up(event: PointerEvent) {
      fingers.delete(event.pointerId)
    }
    function move(event: PointerEvent) {
      const point = fingers.get(event.pointerId)
      if (!point) return
      const other = Array.from(fingers.values()).find((value) => value !== point)
      if (other) {
        const previous = point.distanceTo(other)
        point.set(event.clientX, event.clientY)
        motion.zoom += Math.log(Math.max(1, previous) / Math.max(1, point.distanceTo(other)))
      } else {
        motion.yaw += ((point.x - event.clientX) * 4) / canvas.clientHeight
        motion.pitch += ((point.y - event.clientY) * 4) / canvas.clientHeight
        point.set(event.clientX, event.clientY)
      }
      invalidate()
    }
    function wheel(event: WheelEvent) {
      event.preventDefault()
      motion.zoom = Three.MathUtils.clamp(
        motion.zoom + event.deltaY * (event.deltaMode ? 0.027 : 0.00135),
        -3,
        3,
      )
      invalidate()
    }
    canvas.addEventListener('wheel', wheel, { passive: false })
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('lostpointercapture', up)
    return () => {
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('lostpointercapture', up)
    }
  }, [active, gl, invalidate, motion])
  useLayoutEffect(() => {
    if (!active) {
      previous.current = null
      flight.current = null
      return
    }
    const current = pose(sky.time, location, mode)
    let aim = front,
      distance = radius * (mode === 'Sol' ? 3.72 : 3.44) * magnification * Math.max(1, 1.09 / aspect)
    if (mode === 'Tierra') {
      const localSun = current.light.clone().applyQuaternion(current.earth.clone().invert())
      const east = direction(0, place.longitude + 90)
      const offset = east.dot(localSun) > 0 ? 1 : -1
      aim = direction(place.latitude * 0.68, place.longitude + offset * 60).applyQuaternion(current.earth)
    } else if (orbit) {
      aim = current.sun.clone().cross(up).normalize().addScaledVector(up, 1.65).normalize()
      distance = Math.max(13, 21 / aspect)
    } else if (mode === 'Luna' && selected >= 0) {
      aim = direction(regions[selected][1], regions[selected][2])
        .applyQuaternion(current.spin)
        .applyQuaternion(current.frame)
      distance *= 0.59
    }
    const instant = !previous.current || matchMedia('(prefers-reduced-motion: reduce)').matches
    flight.current = {
      start: instant ? -Infinity : 0,
      rotation: camera.quaternion.clone(),
      goal: look(aim),
      frame: frame.current.quaternion.clone(),
      focus: world.current.position.clone().negate(),
      distance: camera.position.length(),
      fov: lens.fov,
      end: distance,
      travel: previous.current !== mode,
      scales: [sun, moon, earth].map((group) => group.current.scale.x),
    }
    previous.current = mode
    motion.pitch = motion.yaw = motion.zoom = 0
    cached.current = null
    invalidate()
  }, [mode, site, reset, selected, aspect])
  useFrame((_, delta) => {
    if (!active) return
    const ms = clock.ms
    if (cached.current?.ms !== ms || cached.current.mode !== mode || cached.current.place !== place)
      cached.current = { ms, mode, place, value: pose(new Astro.AstroTime(new Date(ms)), location, mode) }
    const data = cached.current.value
    const move = flight.current
    frame.current.quaternion.copy(data.frame)
    world.current.position.copy(data.focus).negate()
    let blend = 1
    if (move) {
      if (!move.start) move.start = clock.now
      const progress = Math.min(1, (clock.now - move.start) / (move.travel ? 1280 : 680))
      const ease = progress * progress * (3 - 2 * progress)
      blend = ease
      lens.fov = Three.MathUtils.lerp(move.fov, fov, ease)
      lens.updateProjectionMatrix()
      frame.current.quaternion.slerpQuaternions(move.frame, data.frame, ease)
      world.current.position.lerpVectors(move.focus, data.focus, ease).negate()
      camera.quaternion.slerpQuaternions(move.rotation, move.goal, ease)
      const distance =
        Three.MathUtils.lerp(move.distance, move.end, ease) +
        (move.travel ? (4.3 + Math.max(0, 1.8 / aspect - 1) * 6) * Math.sin(Math.PI * ease) : 0)
      camera.position.copy(front).applyQuaternion(camera.quaternion).multiplyScalar(distance)
      if (progress === 1) {
        flight.current = null
      } else invalidate()
    }
    const energy = Math.abs(motion.pitch) + Math.abs(motion.yaw) + Math.abs(motion.zoom)
    if (energy > 0.00005) {
      const fraction = 1 - Math.exp(-13 * Math.min(0.085, delta))
      const point = motion.point.setFromVector3(camera.position)
      point.theta += fraction * motion.yaw
      point.phi = Three.MathUtils.clamp(point.phi + fraction * motion.pitch, 0.012, Math.PI - 0.012)
      const near = orbit ? 10 : 1.45 * radius,
        far = orbit ? 85 : 30 * radius * magnification
      const scale = Math.exp(fraction * motion.zoom)
      point.radius = Three.MathUtils.clamp(
        point.radius * scale,
        Math.min(near, point.radius),
        Math.max(far, point.radius),
      )
      camera.position.setFromSpherical(point)
      camera.lookAt(zero)
      if (move) {
        move.goal.copy(camera.quaternion)
        move.rotation.copy(camera.quaternion)
        move.distance *= scale
        move.end = Three.MathUtils.clamp(move.end * scale, near, far)
      }
      motion.pitch *= 1 - fraction
      motion.yaw *= 1 - fraction
      motion.zoom *= 1 - fraction
      invalidate()
    }
    earth.current.quaternion.copy(data.earth)
    sun.current.position.copy(data.sun)
    sun.current.quaternion.copy(data.solarSpin)
    moon.current.position.copy(data.moon)
    moon.current.quaternion.copy(data.spin)
    daylight.copy(data.light).applyQuaternion(frame.current.quaternion)
    light.current.position.copy(daylight).multiplyScalar(10)
    const groups = [sun.current, moon.current, earth.current]
    const targets = [
      orbit || mode === 'Sol' ? 1.55 : 0,
      orbit || mode === 'Luna' ? 0.43 : 0,
      orbit || mode === 'Tierra' ? 1 : 0,
    ]
    groups.forEach((group, index) => {
      const gain = move && targets[index] > move.scales[index] ? 1 - (1 - blend) ** 2 : blend ** 2
      const scale = move ? Three.MathUtils.lerp(move.scales[index], targets[index], gain) : targets[index]
      group.visible = scale > 0.001
      group.scale.setScalar(Math.max(0.0001, scale))
    })
  }, -0.5)
  return (
    <group visible={active}>
      <ambientLight color="#cadbff" intensity={0.34} />
      <directionalLight ref={light} intensity={3.28} />
      <group ref={frame}>
        <Background />
        <group ref={world}>
          <group ref={sun}>
            <Level>
              {tiers.map((bands) => (
                <group key={bands}>
                  <SunModel bands={bands} />
                </group>
              ))}
            </Level>
            {orbit && <Target mode="Sol" radius={1.05} />}
          </group>
          <group ref={earth}>
            <Earth site={site} />
            {orbit && <Target mode="Tierra" radius={1.1} />}
          </group>
          <group ref={moon}>
            <Level>
              {tiers.map((bands) => (
                <MoonModel
                  key={bands}
                  bands={bands}
                  rotation={identity}
                  selected={selected}
                  onSelect={mode === 'Luna' ? onSelect : undefined}
                />
              ))}
            </Level>
            {orbit && <Target mode="Luna" radius={1.22} />}
          </group>
          <LunarPath day={Math.floor(sky.time.ut)} visible={orbit} />
        </group>
      </group>
    </group>
  )
}
