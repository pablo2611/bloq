import React, { useEffect, useMemo } from 'react'
import * as Three from 'three'
import * as Astro from 'astronomy-engine'
import { shell, direction, type Piece } from '../../../blocks'
import { orientation, rad, fromEQJ } from '../../utils/coordinateTransforms'
import { BrickShell, brickVertex } from './BrickShell'

export const regions: [string, number, number, number, string][] = [
  ['Mare Imbrium', 32.8, -15.6, 19, 'Cuenca basáltica · Mar de las Lluvias'],
  ['Mare Serenitatis', 28, 17.5, 11, 'Llanura volcánica · Mar de la Serenidad'],
  ['Mare Tranquillitatis', 8.5, 31.4, 14, 'Región del alunizaje de Apollo 11'],
  ['Oceanus Procellarum', 18, -57, 27, 'Gran llanura de basaltos en el oeste'],
  ['Mare Crisium', 17, 59, 10, 'Cuenca de impacto · Mar de las Crisis'],
  ['Mare Nubium', -21, -17, 10, 'Llanura al sur del ecuador lunar'],
  ['Mare Fecunditatis', -8, 51, 12, 'Mar de la Fecundidad'],
  ['Tycho', -43.3, -11.2, 1.41, 'Cráter con un extenso sistema de rayos'],
  ['Copérnico', 9.6, -20.1, 1.54, 'Cráter de impacto con picos centrales'],
  ['Clavius', -58.8, -14.1, 3.8, 'Gran cráter de las tierras altas del sur'],
  ['Platón', 51.6, -9.3, 1.65, 'Cráter de fondo oscuro'],
  ['Grimaldi', -5.2, -68.6, 2.85, 'Cuenca cercana al limbo occidental'],
]
const centers = regions.map(([, lat, lon]) => direction(lat, lon))
type Tile = Piece & { regions?: number }
function craterRims() {
  const tiles: Tile[] = []
  for (let slot = 7; slot < regions.length; slot++) {
    const center = centers[slot]
    const radius = Math.sin(regions[slot][3] * 2.1 * rad)
    const east = direction(0, regions[slot][2] + 90)
    const count = Math.max(12, Math.round(radius * 130))
    for (let step = 0; step < count; step++) {
      const radial = east.clone().applyAxisAngle(center, (step * Math.PI * 2) / count)
      const normal = center.clone().addScaledVector(radial, radius).normalize()
      const tangent = center.clone().cross(radial)
      const frame = new Three.Matrix4().makeBasis(tangent, normal, tangent.clone().cross(normal))
      tiles.push({
        at: normal.multiplyScalar(1.012 + (step % 3) * 0.003).toArray(),
        size: [(radius * 6.15) / count, 0.05, 0.034],
        rotation: new Three.Quaternion().setFromRotationMatrix(frame),
        color: step % 2 ? '#edeaea' : '#c4c5d2',
        regions: 1 << slot,
        stud: step % 2 === 0,
      })
    }
  }
  return tiles
}
export function horizontal(alt: number, az: number) {
  return new Three.Vector3(
    Math.cos(alt * rad) * Math.sin(az * rad),
    Math.sin(alt * rad),
    -Math.cos(alt * rad) * Math.cos(az * rad),
  )
}
export function horizonRotation(time: Astro.AstroTime, site: Astro.Observer) {
  const rotation = Astro.Rotation_ECL_HOR(time, site)
  function transform(x: number, y: number, z: number) {
    const point = Astro.RotateVector(rotation, new Astro.Vector(x, y, z, time))
    return new Three.Vector3(-point.y, point.z, -point.x)
  }
  return new Three.Quaternion().setFromRotationMatrix(
    new Three.Matrix4().makeBasis(transform(1, 0, 0), transform(0, 0, 1), transform(0, -1, 0)),
  )
}
export function lunarView(time: Astro.AstroTime, site: Astro.Observer) {
  const toLocal = horizonRotation(time, site)
  const moon = fromEQJ(Astro.GeoMoon(time))
  const sight = moon
    .clone()
    .sub(fromEQJ(Astro.ObserverVector(time, site, false)))
    .applyQuaternion(toLocal)
    .normalize()
  const facing = new Three.Quaternion()
    .setFromRotationMatrix(new Three.Matrix4().lookAt(new Three.Vector3(), sight, new Three.Vector3(0, 1, 0)))
    .invert()
  const sun = fromEQJ(Astro.GeoVector(Astro.Body.Sun, time, true))
    .sub(moon)
    .normalize()
    .applyQuaternion(toLocal)
  return {
    sight,
    sun,
    toLocal,
    faceLight: sun.clone().applyQuaternion(facing),
    spin: toLocal.clone().multiply(orientation('Moon', time)!),
    face: facing.multiply(toLocal.clone()).multiply(orientation('Moon', time)!),
  }
}
export function lunarTiles(bands: number) {
  return shell('Moon', bands)
    .map((piece: Tile, index) => {
      const vector = new Three.Vector3(...piece.at),
        normal = vector.clone().normalize()
      let raised = 0
      centers.forEach((center, slot) => {
        const angle = normal.angleTo(center) / rad
        const crater = slot >= 7
        const ratio = angle / (regions[slot][3] * (crater ? 2.1 : 1))
        if (ratio < 1) {
          piece.color = crater ? '#858493' : index % 3 ? '#666c81' : '#767986'
          raised = crater ? -0.048 : -0.018
        } else if (bands < 24 && crater && ratio < 1.55) {
          piece.color = '#edeaea'
          raised = 0.039
        }
        if (ratio < 1.12) piece.regions = (piece.regions ?? 0) | (1 << slot)
      })
      piece.at = vector.addScaledVector(normal, raised).toArray()
      return piece
    })
    .concat(bands >= 24 ? craterRims() : [])
}
export function MoonModel({
  rotation,
  bands = 15,
  onSelect,
  light,
  selected = -1,
}: {
  rotation: Three.Quaternion
  bands?: number
  onSelect?: (index: number) => void
  light?: Three.Vector3
  selected?: number
}) {
  const pieces = useMemo(() => lunarTiles(bands), [bands])
  const shader = useMemo(
    () =>
      new Three.ShaderMaterial({
        uniforms: { sun: { value: new Three.Vector3() } },
        vertexShader:
          brickVertex +
          `varying vec3 rgb;varying vec3 norm;void main(){rgb=instanceColor;norm=mat3(modelMatrix)*normalize(mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(brickPosition(),1.);}`,
        fragmentShader: `varying vec3 rgb;varying vec3 norm;uniform vec3 sun;void main(){gl_FragColor=vec4(rgb*(.075+1.15*max(0.,dot(normalize(norm),sun))),1.);
 #include <colorspace_fragment>
 }`,
      }),
    [bands],
  )
  useEffect(() => () => shader.dispose(), [shader])
  if (light) shader.uniforms.sun.value = light
  return (
    <group quaternion={rotation}>
      <mesh>
        <sphereGeometry args={[1 - 1.26 / bands, 32, 24]} />
        <meshStandardMaterial color="#606579" />
      </mesh>
      <BrickShell
        pieces={pieces}
        selected={selected}
        core={1 - 1.26 / bands - 0.01}
        material={light ? shader : undefined}
      />
      {onSelect && (
        <mesh
          onClick={(event) => {
            if (event.delta > 4) return
            const point = event.object.worldToLocal(event.point.clone()).normalize()
            const angles = centers.map((center) => point.angleTo(center) / rad)
            const index = angles.indexOf(Math.min(...angles))
            onSelect(angles[index] < Math.max(6, regions[index][3]) ? index : -1)
          }}
        >
          <sphereGeometry args={[1.08, 48, 32]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      )}
    </group>
  )
}
