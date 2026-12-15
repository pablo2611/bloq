import React, { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Detailed, OrbitControls } from '@react-three/drei'
import type { OrbitControls as Controls } from 'three-stdlib'
import { country, direction, radians, SphereBlocks, Stage, Stars } from './blocks'

type Country = { name: string; code: string; capital: string; latlng: [number, number] }
type Quake = {
  id: string
  geometry: { coordinates: [number, number, number] }
  properties: { place: string; mag: number; time: number; url: string }
}
type Props = { places?: Country[]; events?: Quake[] }
type Site = {
  code: string
  label: string
  lat: number
  lon: number
  detail: string
  magnitude?: number
  url?: string
}
function globeSites({ places, events }: Props): Site[] {
  if (events)
    return events.map(({ id, geometry, properties }) => ({
      code: id,
      label: `M${properties.mag} · ${properties.place}`,
      lat: geometry.coordinates[1],
      lon: geometry.coordinates[0],
      detail: `${new Date(properties.time).toLocaleString('es')} · ${geometry.coordinates[2].toFixed(1)} km de profundidad`,
      magnitude: properties.mag,
      url: properties.url,
    }))
  return (places ?? []).map((place) => ({
    code: place.code,
    label: place.name,
    lat: place.latlng[0],
    lon: place.latlng[1],
    detail: place.capital ? `Capital: ${place.capital}` : 'Sin capital',
  }))
}
function Earth({
  sites,
  seismic,
  active,
  choose,
  version,
}: {
  sites: Site[]
  seismic: boolean
  active?: Site
  choose: (site: Site) => void
  version: number
}) {
  const controls = useRef<Controls>(null!),
    markers = useRef<THREE.InstancedMesh>(null!)
  const flight = useRef<{
    start: THREE.Vector3
    turn: THREE.Quaternion
    time: number
    distance: number
    end: number
  } | null>(null)
  const temp = useMemo(() => new THREE.Quaternion(), [])
  const pins = useMemo(() => sites.map((site) => direction(site.lat, site.lon)), [sites])
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => {
    if (!controls.current) return
    const camera = controls.current.object,
      initial = camera.position.clone().normalize(),
      dest = active ? direction(active.lat, active.lon) : direction(16, -18)
    flight.current = {
      start: initial,
      turn: new THREE.Quaternion().setFromUnitVectors(initial, dest),
      time: 0,
      distance: camera.position.length(),
      end: active ? 2.34 : 3.48,
    }
    invalidate()
  }, [active?.code, version, invalidate])
  useFrame(({ camera }, delta) => {
    const trip = flight.current
    if (!trip) return
    trip.time += Math.min(0.1, delta)
    const progress = Math.min(1, trip.time / 0.95),
      weight = progress * progress * (3 - 2 * progress)
    temp.identity().slerp(trip.turn, weight)
    camera.position
      .copy(trip.start)
      .applyQuaternion(temp)
      .multiplyScalar(THREE.MathUtils.lerp(trip.distance, trip.end, weight))
    controls.current.update()
    if (progress === 1) flight.current = null
    else invalidate()
  })
  React.useLayoutEffect(() => {
    if (!markers.current) return
    const matrix = new THREE.Object3D(),
      color = new THREE.Color()
    pins.forEach((pin, index) => {
      const site = sites[index],
        selected = site.code === active?.code,
        mag = site.magnitude ?? 0
      matrix.position.copy(pin).multiplyScalar(1.065)
      matrix.scale.setScalar(selected ? 0.034 : seismic ? 0.012 + mag * 0.0028 : 0.0105)
      matrix.updateMatrix()
      markers.current.setMatrixAt(index, matrix.matrix)
      markers.current.setColorAt(
        index,
        color.set(
          selected
            ? '#fff652'
            : seismic
              ? mag >= 5
                ? '#ff364c'
                : mag >= 4
                  ? '#ff782a'
                  : '#ffca56'
              : '#f2fbff',
        ),
      )
    })
    markers.current.instanceMatrix.needsUpdate = true
    if (markers.current.instanceColor) markers.current.instanceColor.needsUpdate = true
    markers.current.computeBoundingSphere()
  }, [pins, active, seismic, sites])
  return (
    <>
      <OrbitControls
        ref={controls}
        makeDefault
        enablePan={false}
        minDistance={1.35}
        maxDistance={5.7}
        onStart={() => (flight.current = null)}
      />
      <Stars count={2800} />
      <hemisphereLight intensity={2} groundColor="#8397cc" />
      <directionalLight position={[3, 5, 6]} intensity={2.1} />
      <directionalLight position={[-5, 1, -3]} color="#8dbeff" intensity={1.8} />
      <Detailed distances={[0, 4.4]} hysteresis={0.08}>
        <group>
          <SphereBlocks body="Earth" bands={44} highlight={seismic ? undefined : active?.code} />
        </group>
        <group>
          <SphereBlocks body="Earth" bands={30} highlight={seismic ? undefined : active?.code} />
        </group>
      </Detailed>
      <mesh
        onClick={(event) => {
          event.stopPropagation()
          if (event.delta > 5) return
          const normal = event.point.clone().normalize(),
            lat = Math.asin(normal.y) / radians,
            lon = Math.atan2(normal.x, normal.z) / radians
          const code = country(lat, lon)
          let site = sites.find((item) => item.code === code)
          if (!site) {
            let best = seismic ? 0.975 : 0.997
            pins.forEach((point, index) => {
              const dot = point.dot(normal)
              if (dot > best) {
                site = sites[index]
                best = dot
              }
            })
          }
          if (site) choose(site)
        }}
      >
        <sphereGeometry args={[1.025, 48, 32]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {sites.length > 0 && (
        <instancedMesh
          ref={markers}
          args={[undefined, undefined, sites.length]}
          onClick={(event) => {
            event.stopPropagation()
            if (event.delta < 5 && event.instanceId !== undefined) choose(sites[event.instanceId])
          }}
        >
          <sphereGeometry args={[1, 8, 6]} />
          <meshBasicMaterial toneMapped={false} />
        </instancedMesh>
      )}
      {active && (
        <mesh
          position={direction(active.lat, active.lon).multiplyScalar(1.064)}
          quaternion={new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            direction(active.lat, active.lon),
          )}
        >
          <ringGeometry args={[0.047, 0.054, 32]} />
          <meshBasicMaterial color="#fff4a1" side={THREE.DoubleSide} />
        </mesh>
      )}
    </>
  )
}
export default function Globe({ places, events }: Props) {
  const sites = useMemo(() => globeSites({ places, events }), [places, events])
  const [code, set] = useState(''),
    [version, reset] = useState(0)
  const active = sites.find((site) => site.code === code) ?? (sites.length === 1 ? sites[0] : undefined)
  const focus = (id: string) => {
    set(id)
    reset((value) => value + 1)
  }
  return (
    <div className={events ? 'geoPanel seismic' : 'geoPanel'}>
      <div className="globeView">
        <Stage label={events ? 'Epicentros sobre el globo' : 'Atlas terrestre 3D'} position={[0, 1, 3.33]}>
          <Earth {...{ sites, active, version }} seismic={!!events} choose={(site) => focus(site.code)} />
        </Stage>
        <div className="gesture">Arrastra para girar · Pellizca o usa la rueda para acercar</div>
      </div>
      <div className="geoInfo">
        <h2>{events ? 'Epicentros' : 'Explorar el globo'}</h2>
        <select
          aria-label={events ? 'Elegir sismo' : 'Elegir territorio'}
          value={active?.code ?? ''}
          onChange={(event) => focus(event.target.value)}
        >
          <option value="">Vista general</option>
          {sites.map((site) => (
            <option value={site.code} key={site.code}>
              {site.label}
            </option>
          ))}
        </select>
        {active ? (
          <>
            <b>{active.label}</b>
            <p>
              {active.detail}
              <br />
              {active.lat.toFixed(2)}°, {active.lon.toFixed(2)}°
            </p>
            {active.url && (
              <a className="link" href={active.url} target="_blank" rel="noreferrer">
                Ver ficha USGS ↗
              </a>
            )}
          </>
        ) : (
          <p>
            {events
              ? 'Cada punto indica un sismo. El tamaño representa la magnitud.'
              : 'Selecciona un país o un punto blanco para acercar el globo. Usa el buscador para filtrar los territorios.'}
          </p>
        )}
        {events && (
          <div className="magnitudeKey" aria-label="Magnitud">
            {['2,5–3,9', '4–4,9', '5 o más'].map((range, index) => (
              <span
                key={range}
                style={{ '--level': ['#ffca56', '#ff782a', '#ff364c'][index] } as React.CSSProperties}
              >
                M {range}
              </span>
            ))}
          </div>
        )}
        <button className="link" onClick={() => focus('')}>
          Restablecer vista
        </button>
      </div>
    </div>
  )
}
