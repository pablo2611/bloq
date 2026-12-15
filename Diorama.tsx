import React, { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Body, Equator, Horizon, Observer } from 'astronomy-engine'
import { useReducedMotion } from 'motion/react'
import * as THREE from 'three'
import { brick, Bricks, Piece, randomSequence, Stage } from './blocks'

function Studio({ width, height, shadow = false }: { width: number; height: number; shadow?: boolean }) {
  const { size, camera } = useThree()
  useLayoutEffect(() => {
    camera.zoom = Math.min(size.width / width, size.height / height)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
  }, [width, height, size, camera])
  return (
    <>
      <hemisphereLight intensity={1.8} color="#ffffff" groundColor="#b3d1ff" />
      <directionalLight
        castShadow={shadow}
        position={[-5, 11, 6]}
        intensity={2.45}
        shadow-mapSize={[512, 512]}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0006}
      />
      <directionalLight position={[6, 6, -5]} intensity={1.2} color="#ffedce" />
    </>
  )
}
const white = '#f4faff',
  blue = '#2468f2',
  navy = '#193682',
  gold = '#ffab18',
  green = '#44ae40'
function town() {
  const blocks: Piece[] = []
  const add = (
    left: number,
    up: number,
    front: number,
    width: number,
    height: number,
    depth: number,
    tint: string,
    stud = false,
  ) => blocks.push(brick([left, up, front], [width, height, depth], tint, stud))
  add(0, -0.46, 0, 16, 0.52, 6, blue)
  for (let col = 0; col < 32; col++)
    for (let row = 0; row < 12; row++) {
      const water = col > 20 && col < 29
      add(
        col * 0.5 - 7.75,
        -0.12,
        row * 0.5 - 2.75,
        0.497,
        0.22,
        0.497,
        water ? ((col + row) % 3 ? '#25b5e6' : '#53cbef') : row === 11 ? '#a8d654' : '#74bf4b',
        true,
      )
    }
  add(0, 0.12, 1.64, 16, 0.18, 1.38, '#4e6892')
  add(0, 0.16, 2.35, 16, 0.17, 0.13, white)
  add(0, 0.16, 0.93, 16, 0.17, 0.13, white)
  for (let index = -15; index < 16; index += 2) add(index * 0.5, 0.22, 1.64, 0.49, 0.025, 0.055, white)
  function building(left: number, front: number, floors: number, tint: string, glass: string, width = 1.62) {
    for (let level = 0; level < floors; level++) {
      const up = level * 0.62
      add(left, up + 0.32, front, width, 0.52, 1.4, tint)
      add(left, up + 0.61, front, width + 0.07, 0.12, 1.48, white)
      for (let pane = -1; pane <= 1; pane++)
        add(left + pane * width * 0.292, up + 0.33, front + 0.72, width * 0.225, 0.34, 0.065, glass)
      for (const side of [-0.28, 0.28])
        add(left + width / 2, up + 0.34, front + side, 0.07, 0.34, 0.39, glass)
    }
    for (let row = -1; row <= 1; row++)
      for (let col = -1; col <= 1; col++)
        add(
          left + col * width * 0.31,
          floors * 0.62 + 0.12,
          front + row * 0.42,
          width * 0.306,
          0.15,
          0.416,
          tint,
          true,
        )
    add(left, floors * 0.62 + 0.31, front, 0.58, 0.21, 0.61, white, true)
  }
  building(-5.9, -0.75, 3, gold, '#263f95')
  building(-4.3, -1.83, 6, '#79ceff', blue, 1.35)
  building(-2.36, -1.46, 9, blue, '#7ddaef', 1.86)
  building(-0.35, -1.65, 7, white, '#246ded', 1.65)
  building(1.42, -1.53, 4, '#fb6940', navy, 1.48)
  building(-3.7, 0.02, 3, white, '#05a9e4', 1.23)
  building(-1.42, 0.02, 4, '#24bebe', navy, 1.55)
  building(0.32, 0.04, 2, gold, blue, 1.45)
  add(-2.36, 6.48, -1.46, 0.1, 1.12, 0.1, white)
  add(-2.36, 7.04, -1.46, 0.16, 0.18, 0.16, '#ff3832')
  for (const [left, front] of [
    [-7.4, 0.1],
    [-7.1, -1.67],
    [-5.13, 0.3],
    [-2.8, 0.12],
    [1.7, 0.1],
    [2.45, -1],
    [7.34, -1.75],
    [6.74, 0.18],
    [7.61, 0.24],
  ]) {
    add(left, 0.45, front, 0.2, 0.85, 0.2, '#a95728')
    add(left, 0.98, front, 0.76, 0.51, 0.74, green, true)
    add(left, 1.42, front, 0.51, 0.46, 0.5, '#8bd335', true)
  }
  for (const front of [0.96, 2.31]) {
    for (const left of [3, 6]) {
      add(left, 1.28, front, 0.21, 2.72, 0.22, '#eb352d', true)
      add(left, 2.44, 1.63, 0.22, 0.18, 1.57, '#e52a32')
    }
    for (let index = 0; index <= 28; index++) {
      const left = 1 + index * 0.25,
        up =
          left < 3
            ? (left - 1) * 0.95 + 0.5
            : left > 6
              ? (8 - left) * 0.95 + 0.5
              : 1.11 + 0.57 * (left - 4.5) ** 2
      add(left, up, front, 0.252, 0.18, 0.16, '#fa4730')
      if (index % 2 === 0) add(left, (up + 0.23) / 2, front, 0.061, up - 0.23, 0.06, '#e82a25')
    }
  }
  return blocks
}
function cloud(tint: string) {
  const blocks: Piece[] = []
  for (const [row, count] of [7, 9, 7, 4, 2].entries())
    for (let col = 0; col < count; col++)
      blocks.push(brick([(col - (count - 1) / 2) * 0.37, row * 0.28, 0], [0.368, 0.277, 0.63], tint))
  return blocks
}
function CityScene() {
  const reduced = useReducedMotion(),
    elapsed = useRef(0)
  const fixed = useMemo(town, []),
    clouds = useMemo(() => cloud(white), [])
  const cars = useMemo(
    () =>
      [gold, '#fa5b47', white].map((tint) => [
        brick([0, 0, 0], [0.79, 0.23, 0.35], tint, false),
        brick([-0.06, 0.18, 0], [0.42, 0.18, 0.33], navy),
        ...[-0.25, 0.25].map((left) => brick([left, -0.13, 0.14], [0.16, 0.16, 0.12], '#1b2145', false)),
      ]),
    [],
  )
  const jet = useMemo(
    () => [
      brick([0, 0, 0], [2.25, 0.35, 0.38], white, false),
      brick([0.92, 0.13, 0], [0.36, 0.18, 0.34], blue, false),
      brick([-0.14, 0.06, 0], [0.5, 0.13, 2.45], white, false),
      brick([-1, 0.28, 0], [0.39, 0.4, 0.28], blue),
      brick([-1, 0.1, 0], [0.35, 0.13, 1.08], blue, false),
    ],
    [],
  )
  const traffic = useRef<THREE.Group[]>([]),
    plane = useRef<THREE.Group>(null!),
    mist = useRef<THREE.Group>(null!)
  useFrame((_, delta) => {
    if (!reduced) elapsed.current += Math.min(delta, 0.25)
    const time = elapsed.current
    traffic.current.forEach((car, index) => {
      car.position.x =
        (((time * (0.82 + index * 0.22) + index * 5.1 + 2) % 15.2) - 7.6) * (index === 1 ? -1 : 1)
    })
    plane.current.position.x = ((time * 0.47 + 3.5) % 28) - 10
    plane.current.position.y = 4.6 + 0.34 * Math.sin(time * 0.45)
    mist.current.position.x = 0.72 * Math.sin(time * 0.2)
  })
  return (
    <>
      <Studio width={17.8} height={10.3} shadow />
      <group position={[0, -1.75, 0]}>
        <Bricks pieces={fixed} shadow />
        {cars.map((parts, index) => (
          <group
            key={index}
            position={[0, 0.47, index === 1 ? 1.31 : 1.92]}
            ref={(node) => {
              if (node) traffic.current[index] = node
            }}
          >
            <Bricks pieces={parts} shadow />
          </group>
        ))}
        <group ref={plane} rotation={[0.08, -0.36, 0.1]}>
          <Bricks pieces={jet} />
        </group>
        <group ref={mist}>
          {[
            [-9, 2.14, -2],
            [4, 4, -3],
            [8, 2.3, -3],
          ].map(([left, up, front]) => (
            <group key={left} position={[left, up, front]} scale={0.68}>
              <Bricks pieces={clouds} />
            </group>
          ))}
        </group>
      </group>
    </>
  )
}
export function City() {
  const reduced = useReducedMotion()
  return (
    <Stage
      animated={!reduced}
      label="Ciudad de bloques"
      position={[7, 9, 21]}
      orthographic
      shadows
      interactive={false}
    >
      <CityScene />
    </Stage>
  )
}

type Forecast = {
  current: { weather_code: number; wind_speed_10m: number; time: string }
  latitude: number
  longitude: number
  utc_offset_seconds: number
}
function WeatherScene({ data }: { data: Forecast }) {
  const reduced = useReducedMotion(),
    clock = useRef(0)
  const { weather_code: code, wind_speed_10m: wind } = data.current
  const snow = (code >= 70 && code < 80) || code === 85 || code === 86,
    wet = code >= 50,
    storm = code >= 95
  const observer = new Observer(data.latitude, data.longitude, 0),
    date = new Date(Date.parse(data.current.time + 'Z') - data.utc_offset_seconds * 1000)
  const axis = Equator(Body.Sun, date, observer, true, true)
  const night = Horizon(date, observer, axis.ra, axis.dec).altitude < 0
  const sky = useMemo(() => cloud(wet ? '#91a5c6' : code === 3 ? '#c7d5e6' : white), [wet, code])
  const light = useMemo(() => {
    const parts: Piece[] = []
    for (let col = -4; col <= 4; col++)
      for (let row = -4; row <= 4; row++) {
        const distance = Math.hypot(col, row)
        if (
          (distance <= 3.3 && (!night || Math.hypot(col - 1.8, row - 1) > 2.75)) ||
          (!night && distance >= 4 && distance <= 4.3 && (col * row === 0 || Math.abs(col) === Math.abs(row)))
        )
          parts.push(
            brick(
              [col * 0.31, row * 0.31, 0],
              [0.308, 0.308, 0.51],
              night ? '#c0d3ff' : distance > 3 ? '#ff9d13' : '#ffd225',
            ),
          )
      }
    return parts
  }, [night])
  const drift = useRef<THREE.Group>(null!),
    drops = useRef<THREE.InstancedMesh>(null!),
    drop = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, delta) => {
    if (!reduced) clock.current += Math.min(0.25, delta)
    const time = clock.current
    drift.current.position.x = 0.14 * Math.sin(time * (0.4 + Math.min(wind, 60) / 50))
    if (!drops.current) return
    drop.rotation.z = 0.2
    for (let index = 0; index < drops.current.count; index++) {
      const amount = (time * (snow ? 0.54 : 1.32) + index * 0.37) % 1
      drop.position.set((index % 6) * 0.42 - 1.06 - amount * 0.22, -0.27 - amount * 1.34, 0.43)
      drop.scale.setScalar(Math.sin(Math.PI * amount))
      drop.updateMatrix()
      drops.current.setMatrixAt(index, drop.matrix)
    }
    drops.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <Studio height={4.5} width={4.8} />
      {code <= 2 && (
        <group position={code ? [0.63, 0.57, -0.44] : [0, 0, 0]} scale={code ? 1 : 1.29}>
          <Bricks pieces={light} />
        </group>
      )}
      <group ref={drift}>
        {code > 0 && (
          <group position={[-0.18, wet ? -0.1 : -0.79, 0.1]}>
            <Bricks pieces={sky} />
          </group>
        )}
      </group>
      {code === 45 || code === 48
        ? [0, 1, 2].map((index) => (
            <mesh key={index} position={[0, -1.1 - index * 0.25, 0.32]}>
              <boxGeometry args={[2.6 - index * 0.4, 0.12, 0.24]} />
              <meshStandardMaterial color="#9ab4c8" />
            </mesh>
          ))
        : null}
      {wet && (
        <instancedMesh ref={drops} args={[undefined, undefined, 12]}>
          <boxGeometry args={[0.11, snow ? 0.12 : 0.35, 0.11]} />
          <meshStandardMaterial color={snow ? '#acdbff' : '#3285ea'} />
        </instancedMesh>
      )}
      {storm && (
        <group rotation-z={-0.4} position={[0.2, -0.69, 0.68]}>
          <mesh>
            <boxGeometry args={[0.33, 1.2, 0.2]} />
            <meshStandardMaterial color="#ffbd12" />
          </mesh>
        </group>
      )}
    </>
  )
}
export function WeatherModel({ data }: { data: Forecast }) {
  const reduced = useReducedMotion()
  return (
    <div className="weatherModel">
      <Stage
        animated={!reduced && data.current.weather_code !== 0}
        position={[2, 3, 10]}
        label="Tiempo actual en bloques 3D"
        orthographic
        interactive={false}
      >
        <WeatherScene data={data} />
      </Stage>
    </div>
  )
}
