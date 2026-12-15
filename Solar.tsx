import React, { useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import type { BloomEffect } from 'postprocessing'
import type { OrbitControls as Controls } from 'three-stdlib'
import { Body, AstroTime, HelioVector } from 'astronomy-engine'
import { Pause, Play, Scan, RotateCcw, Orbit, ArrowLeft, ArrowRight } from 'lucide-react'
import { Bricks, brick, Piece, SphereBlocks, Stage, Stars } from './blocks'
import { catalog } from './src/services/celestialCatalog'
import { frame, display, radius, compress } from './src/services/astronomyEngine'
import { interpolate } from './src/services/horizonsVectors'
import { fromEQJ, orientation } from './src/utils/coordinateTransforms'
import { smallBody } from './src/utils/orbitalCalculations'
import { SimulationClock, day, start, end } from './src/store/simulationStore'
import beltData from './src/data/belt.json'
import { Encyclopedia } from './src/Encyclopedia'

const origin = new THREE.Vector3()
function SolarBloom() {
  const bloom = useRef<BloomEffect>(null!)
  const { size, viewport } = useThree()
  const low = viewport.dpr < 1 || size.width < 600
  React.useLayoutEffect(() => {
    bloom.current.luminancePass.resolution.scale = low ? 0.5 : 0.75
  }, [low])
  return (
    <Bloom
      ref={bloom}
      mipmapBlur
      levels={low ? 5 : 7}
      intensity={0.43}
      luminanceThreshold={1.08}
      luminanceSmoothing={0.27}
      radius={0.76}
    />
  )
}
function Trajectory({ index, physical, epoch }: { index: number; physical: boolean; epoch: number }) {
  const orbit = useMemo(() => {
    const item = catalog[index]
    const points = Array.from({ length: 256 }, (_, sample) =>
      display(
        fromEQJ(
          HelioVector(item.id as Body, new Date(epoch + (sample / 256 - 0.5) * item.physical.period! * day)),
        ),
        item,
        physical,
      ),
    )
    return new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({
        color: index < 4 ? '#ffce94' : '#94bdff',
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      }),
    )
  }, [index, physical, epoch])
  React.useEffect(
    () => () => {
      orbit.geometry.dispose()
      orbit.material.dispose()
    },
    [orbit],
  )
  return <primitive object={orbit} />
}
function Rings({ shadow }: { shadow: boolean }) {
  const pieces = useMemo(() => {
    const parts: Piece[] = []
    for (const [band, color] of [
      '#b37958',
      '#ffd890',
      '#e9b664',
      '#ffe4ac',
      '#9969bd',
      '#dbb3e7',
    ].entries()) {
      const distance = 1.28 + 0.125 * band + (band > 3 ? 0.1 : 0),
        count = Math.floor(distance * 48)
      for (let index = 0; index < count; index++) {
        const angle = (index / count) * 2 * Math.PI
        parts.push({
          ...brick(
            [distance * Math.sin(angle), 0, distance * Math.cos(angle)],
            [0.127, 0.065, 0.118],
            color,
            band % 2 === 0,
          ),
          rotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle),
        })
      }
    }
    return parts
  }, [])
  return <Bricks pieces={pieces} shadow={shadow} />
}
function Belts({ physical, instant }: { physical: boolean; instant: React.RefObject<number> }) {
  const mesh = useRef<THREE.InstancedMesh>(null!)
  const objects = useMemo(
    () =>
      beltData.map(([number, axis, e, i, arg, node, mean, epoch]) =>
        smallBody({ id: String(number), axis, e, i, arg, node, mean, epoch }),
      ),
    [],
  )
  const matrix = useMemo(() => new THREE.Matrix4(), []),
    point = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    const tt = instant.current
    objects.forEach((position, index) => {
      position(tt, point)
      if (!physical) point.setLength(compress(point.length()))
      matrix.makeTranslation(point)
      mesh.current.setMatrixAt(index, matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, objects.length]} frustumCulled={false}>
      <boxGeometry args={[0.065, 0.05, 0.065]} />
      <meshStandardMaterial color="#b8aec8" />
    </instancedMesh>
  )
}
function Sun({ halo }: { halo: boolean }) {
  const material = useMemo(
    () => new THREE.MeshStandardMaterial({ emissive: '#ff9126', emissiveIntensity: 1.42, roughness: 0.68 }),
    [],
  )
  React.useEffect(() => () => material.dispose(), [material])
  return (
    <>
      <SphereBlocks body="Sun" bands={16} material={material} />
      {halo && (
        <mesh raycast={() => null}>
          <planeGeometry args={[1, 1]} />
          <shaderMaterial
            depthWrite={false}
            transparent
            blending={THREE.AdditiveBlending}
            vertexShader={`varying vec2 radial;
          void main(){
            radial=position.xy*6.;
            vec4 center=modelViewMatrix[3];
            center.xy+=radial*length(modelViewMatrix[0].xyz);
            gl_Position=projectionMatrix*center;
          }`}
            fragmentShader={`varying vec2 radial;
          void main(){
            float edge=max(0.,length(radial)-1.);
            float glow=.55*exp(-edge*6.)+.16*exp(-edge*1.9);
            gl_FragColor=vec4(1.,.40,.07,glow*(1.-smoothstep(1.5,2.,edge)));
          }`}
          />
        </mesh>
      )}
    </>
  )
}
type Flight = { from: THREE.Vector3; target: THREE.Vector3; started: number }
type SceneProps = {
  explore: boolean
  focus: number
  select: (index: number) => void
  physical: boolean
  clock: SimulationClock
  timeLabel: React.RefObject<HTMLTimeElement | null>
  stamp: number
  epoch: number
  reset: number
  labels: React.RefObject<(HTMLButtonElement | null)[]>
}
function System({
  explore,
  focus,
  select,
  physical,
  stamp,
  timeLabel,
  clock,
  epoch,
  reset,
  labels,
}: SceneProps) {
  const { camera, size, gl, invalidate, viewport } = useThree()
  const controls = useRef<Controls>(null!),
    bodies = useRef<THREE.Group[]>([]),
    spinners = useRef<THREE.Group[]>([]),
    instant = useRef(0)
  const flight = useRef<Flight | null>(null),
    lastCenter = useRef(new THREE.Vector3())
  useLayoutEffect(() => {
    if (Math.abs(clock.rate) <= 1) invalidate()
  }, [stamp, clock, invalidate])
  const overview = useMemo(() => {
    const aspect = size.width / size.height
    const distance = physical ? Math.max(101, 142 / aspect) : Math.max(79, 125 / aspect)
    return new THREE.Vector3(0.14, physical ? 0.58 : 0.46, physical ? 0.81 : 0.88)
      .normalize()
      .multiplyScalar(distance)
  }, [size.width, size.height, physical])
  const first = useRef(true)
  useLayoutEffect(() => {
    const orbit = controls.current
    if (!orbit) return
    if (first.current) {
      camera.position.copy(overview)
      camera.lookAt(0, 0, 0)
      first.current = false
    }
    flight.current = { from: camera.position.clone(), target: orbit.target.clone(), started: 0 }
    invalidate()
  }, [focus, explore, physical, overview, reset, camera])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    const orbit = controls.current
    if (!orbit) return
    const ms = clock.read(),
      time = new AstroTime(new Date(ms))
    instant.current = time.tt
    if (timeLabel.current) {
      const text = time.date.toISOString().slice(0, 19).replace('T', ' · ') + ' UTC'
      if (timeLabel.current.textContent !== text) timeLabel.current.textContent = text
    }
    const points = frame(time)
    for (const item of catalog) {
      const { index, id, parent } = item
      const group = bodies.current[index]
      group.position.copy(display(points[index], item, physical, points[parent]))
      const rotation = orientation(id, time)
      if (rotation) spinners.current[index].quaternion.copy(rotation)
    }
    const target = focus < 0 ? origin : bodies.current[focus].position
    const trip = flight.current
    const focusRadius = focus < 0 ? 1 : radius(catalog[focus], physical) || (physical ? 0.00012 : 0.055)
    const near = physical && focus >= 0 ? focusRadius * 0.05 : 0.005
    if (camera.near !== near) {
      camera.near = near
      camera.updateProjectionMatrix()
    }
    orbit.minDistance = focus < 0 ? 0.5 : focusRadius * 1.38
    if (trip) {
      const now = performance.now()
      if (!trip.started) trip.started = now
      const progress = Math.min(1, (now - trip.started) / 1180),
        blend = progress * progress * (3 - 2 * progress)
      const distance =
        (focus === 5 ? (explore ? 6.9 : 9) : explore ? 4.15 : 6) *
        focusRadius *
        Math.max(1, size.height / size.width)
      const destination =
        focus < 0
          ? overview
          : (focus === 9
              ? tmp.set(0.3, 0.32, 1)
              : tmp
                  .copy(target)
                  .normalize()
                  .negate()
                  .add(new THREE.Vector3(0.36, 0.29, 0.17))
            )
              .normalize()
              .multiplyScalar(distance)
              .add(target)
      orbit.target.lerpVectors(trip.target, target, blend)
      camera.position.lerpVectors(trip.from, destination, blend)
      camera.position.y += Math.sin(progress * Math.PI) * Math.min(6, trip.from.distanceTo(destination) * 0.1)
      if (progress === 1) flight.current = null
      else invalidate()
    } else if (focus >= 0) {
      tmp.subVectors(target, lastCenter.current)
      camera.position.add(tmp)
      orbit.target.add(tmp)
    }
    lastCenter.current.copy(target)
    orbit.update()
    camera.updateMatrixWorld()
    const used: number[][] = []
    for (let index = 9; index >= 0; index--) {
      const node = labels.current[index]
      if (!node) continue
      tmp.copy(bodies.current[index].position).project(camera)
      const left = (tmp.x * 0.5 + 0.5) * size.width,
        top = (0.5 - tmp.y * 0.5) * size.height
      const offset =
        (radius(catalog[index], physical) * size.height * 1.38) /
          camera.position.distanceTo(bodies.current[index].position) +
        5
      let labelY = top + offset
      for (let pass = 0; pass < 4; pass++)
        if (used.some(([otherX, otherY]) => Math.abs(otherX - left) < 60 && Math.abs(otherY - labelY) < 17))
          labelY += 17
      const visible =
        focus < 0 &&
        tmp.z < 1 &&
        tmp.z > 0 &&
        left > 12 &&
        left < size.width - 12 &&
        labelY < size.height - 20
      node.style.visibility = visible ? 'visible' : 'hidden'
      if (visible) {
        node.style.transform = `translate3d(${left}px,${labelY}px,0) translateX(-50%)`
        used.push([left, labelY])
      }
    }
  })
  return (
    <>
      <OrbitControls
        ref={controls}
        makeDefault
        enablePan
        enableZoom
        enableRotate
        enableDamping
        dampingFactor={0.12}
        maxDistance={Math.max(180, overview.length() * 1.5)}
        onStart={() => {
          flight.current = null
        }}
      />
      <color attach="background" args={['#101836']} />
      <Stars count={viewport.dpr < 1 ? 5400 : 7400} />
      <ambientLight intensity={0.46} />
      <pointLight
        intensity={4.3}
        decay={0}
        color="#fff6e7"
        castShadow={!physical && focus === 5}
        shadow-mapSize={[512, 512]}
        shadow-camera-near={1.9}
        shadow-camera-far={59}
        shadow-bias={-0.00035}
      />
      {!physical && <Belts physical={physical} instant={instant} />}
      {catalog.map((item) => {
        const { name, id, index } = item
        const marker = index >= 28
        const visible = marker ? focus === index : physical || !(focus === 28 || focus === 29) || index !== 2
        return (
          <React.Fragment key={id}>
            {index < 9 && <Trajectory index={index} physical={physical} epoch={epoch} />}
            <group
              visible={visible}
              ref={(node) => {
                if (node) bodies.current[index] = node
              }}
            >
              <group
                scale={radius(item, physical) || (physical ? 0.00012 : 0.055)}
                ref={(node) => {
                  if (node) spinners.current[index] = node
                }}
              >
                {marker ? (
                  <mesh>
                    <octahedronGeometry />
                    <meshBasicMaterial color="#f6bf52" wireframe />
                  </mesh>
                ) : index === 9 ? (
                  <Sun halo={viewport.dpr < 1 || !gl.extensions.has('EXT_color_buffer_float')} />
                ) : (
                  <SphereBlocks
                    body={id}
                    bands={focus === index ? 22 : index === 2 ? 14 : index < 9 ? 10 : 7}
                    shadow={!physical && index === 5 && focus === 5}
                  />
                )}
                {index === 5 && <Rings shadow={!physical && focus === 5} />}
                <mesh
                  name={name}
                  onClick={(event) => {
                    event.stopPropagation()
                    if (event.delta < 5) select(index)
                  }}
                >
                  <sphereGeometry args={[1.13, 20, 14]} />
                  <meshBasicMaterial visible={false} />
                </mesh>
              </group>
            </group>
          </React.Fragment>
        )
      })}
      {viewport.dpr >= 1 && gl.extensions.has('EXT_color_buffer_float') && (
        <EffectComposer multisampling={0} enableNormalPass={false}>
          <SolarBloom />
        </EffectComposer>
      )}
    </>
  )
}

export default function Solar() {
  const [clock] = useState(() => new SimulationClock())
  const [stamp, publish] = useState(() => clock.read()),
    [focus, setFocus] = useState(-1),
    [picked, pick] = useState(5)
  const [mode, setMode] = useState('visual'),
    [speed, setSpeed] = useState(1),
    [direction, reverse] = useState(1),
    [paused, pause] = useState(false),
    [reset, reroute] = useState(0)
  const timeLabel = useRef<HTMLTimeElement>(null)
  const labels = useRef<(HTMLButtonElement | null)[]>([])
  const physical = mode === 'au',
    explore = mode === 'explore'
  const date = new Date(stamp),
    iso = date.toISOString().slice(0, 19),
    year = date.getUTCFullYear()
  useLayoutEffect(() => {
    if (paused && timeLabel.current) timeLabel.current.textContent = iso.replace('T', ' · ') + ' UTC'
  }, [iso, paused])
  const epoch = Date.UTC(Math.floor(year / 10) * 10 + 5, 0, 1)
  function play(rate: number, ms?: number) {
    clock.set(rate, ms)
    pause(!rate)
    publish(clock.read())
  }
  function seek(ms: number) {
    if (ms >= start && ms <= end) play(0, ms)
  }
  React.useEffect(() => {
    if (paused) return
    const timer = setInterval(() => publish(clock.read()), speed === 1 ? 1000 : 200)
    return () => clearInterval(timer)
  }, [paused, clock, speed])
  React.useEffect(() => {
    if ((stamp === end && clock.rate > 0) || (stamp === start && clock.rate < 0)) play(0, stamp)
  }, [stamp])
  function select(index: number) {
    setFocus(index)
    if (index >= 0) pick(index)
    else if (explore) setMode('visual')
    reroute((value) => value + 1)
  }
  return (
    <>
      <section className="box solarBox">
        <div className="universe">
          <Stage
            animated={!paused && speed > 1}
            label="Simulación orbital tridimensional"
            position={[12, 46, 66]}
            shadows
          >
            <System
              {...{ focus, select, physical, explore, clock, epoch, reset, labels, stamp, timeLabel }}
            />
          </Stage>
          {catalog.slice(0, 10).map(({ name }, index) => (
            <button
              className="bodyLabel"
              key={name}
              ref={(node) => {
                labels.current[index] = node
              }}
              onClick={() => select(index)}
            >
              {name}
            </button>
          ))}
          <div className="universeTop">
            <div>
              <b>{focus < 0 ? 'Sistema solar' : catalog[focus].name}</b>
              <time ref={timeLabel} />
            </div>
            <button onClick={() => select(-1)}>
              <Scan size={16} />
              Vista general
            </button>
          </div>
          <div className="gesture">
            Arrastra para girar · Rueda o pellizco para zoom · Dos dedos o botón derecho para desplazar
          </div>
        </div>
        <div className="simulationBar">
          <button
            className="playTime"
            aria-label={paused ? 'Reanudar' : 'Pausar'}
            onClick={() => play(paused ? direction * speed : 0)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
          <button
            aria-label="Invertir tiempo"
            title="Invertir tiempo"
            onClick={() => {
              reverse(-direction)
              play(-direction * speed)
            }}
          >
            {direction > 0 ? <ArrowRight size={17} /> : <ArrowLeft size={17} />}
          </button>
          <select
            aria-label="Velocidad temporal"
            value={speed}
            onChange={(event) => {
              const value = +event.target.value
              setSpeed(value)
              if (!paused) play(value * direction)
            }}
          >
            {[
              [1, '1 segundo/s'],
              [60, '1 minuto/s'],
              [3600, '1 hora/s'],
              [86400, '1 día/s'],
              [604800, '7 días/s'],
              [2592000, '1 mes/s · 30 d'],
              [31557600, '1 año/s · 365,25 d'],
            ].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <button
            aria-label="Ahora"
            onClick={() => {
              setSpeed(1)
              reverse(1)
              play(1, Date.now())
            }}
          >
            <RotateCcw size={16} />
            Ahora
          </button>
          <span className="spacer" />
          <select
            aria-label="Escala orbital"
            value={mode}
            onChange={(event) => {
              setMode(event.target.value)
              if (event.target.value === 'explore' && focus < 0) select(picked)
            }}
          >
            <option value="visual">Escala visual</option>
            <option value="au">Escala científica</option>
            <option value="explore">Exploración planetaria</option>
          </select>
          <select
            aria-label="Enfocar planeta"
            value={focus}
            onChange={(event) => select(+event.target.value)}
          >
            <option value={-1}>Todos los planetas</option>
            {catalog.map(({ name, index }) => (
              <option key={index} value={index}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className="simulationBar chronology">
          <label>
            UTC{' '}
            <input
              aria-label="Fecha UTC"
              type="datetime-local"
              step="1"
              min="1900-01-01T00:00:00"
              max="2100-12-31T23:59:59"
              value={iso}
              onFocus={() => play(0)}
              onChange={(event) => seek(event.target.valueAsNumber)}
            />
          </label>
          <span>ene</span>
          <input
            type="range"
            aria-label="Línea temporal anual"
            min={Date.UTC(year, 0, 1)}
            max={Date.UTC(year + 1, 0, 1) - 1000}
            step={1000}
            value={stamp}
            onChange={(event) => seek(+event.target.value)}
          />
          <span>dic</span>
        </div>
        <small className="scaleNote">
          <Orbit size={16} />
          {physical
            ? '1 unidad = 1 UA. Radios medios a escala; usa el selector para ver cuerpos subpíxel.'
            : (explore ? 'Cámara cercana · ' : '') +
              'Radios ampliados y órbitas comprimidas. Cinturones: muestras JPL con propagación kepleriana.'}{' '}
          {focus < 0
            ? 'Planetas y Luna: Astronomy Engine.'
            : interpolate(catalog[focus].id, new AstroTime(date))
              ? 'Horizons · interpolación cúbica'
              : catalog[focus].model}
        </small>
      </section>
      <Encyclopedia
        item={catalog[picked]}
        stamp={stamp}
        fact={catalog[picked].fact}
        color={catalog[picked].color}
        seek={seek}
      />
    </>
  )
}
