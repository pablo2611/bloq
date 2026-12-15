import { Matrix4, Quaternion, Vector3 } from 'three'
import {
  AstroTime,
  Body,
  RotateVector,
  RotationAxis,
  Rotation_EQD_EQJ,
  Rotation_EQJ_ECL,
  SiderealTime,
  Vector,
} from 'astronomy-engine'
import data from '../data/planetaryConstants.json'

export const AU = 149597870.7,
  rad = Math.PI / 180
const ecliptic = Rotation_EQJ_ECL()
export function fromEQJ(vector: Pick<Vector, 'x' | 'y' | 'z' | 't'>) {
  const result = RotateVector(ecliptic, new Vector(vector.x, vector.y, vector.z, vector.t))
  return new Vector3(result.x, result.z, -result.y)
}
export const xyz = (point: Vector3) => [point.x, -point.z, point.y]
export function poleFrame(ra: number, dec: number, time: AstroTime) {
  const alpha = ra * rad,
    delta = dec * rad
  const north = fromEQJ(
    new Vector(Math.cos(alpha) * Math.cos(delta), Math.sin(alpha) * Math.cos(delta), Math.sin(delta), time),
  )
  const node = fromEQJ(new Vector(-Math.sin(alpha), Math.cos(alpha), 0, time))
  return { north, node }
}
export function orientation(id: string, time: AstroTime) {
  const terms = (data.poles as Record<string, number[]>)[id]
  let north: Vector3, meridian: Vector3
  if (terms) {
    const [ra, dra, dec, ddec, w0, rate] = terms
    const frame = poleFrame(ra + (dra * time.tt) / 36525, dec + (ddec * time.tt) / 36525, time)
    north = frame.north
    meridian = frame.node.applyAxisAngle(north, ((w0 + rate * time.tt) % 360) * rad)
  } else if (Object.hasOwn(data.planets, id) || id === 'Moon' || id === 'Sun') {
    const axis = RotationAxis(id as Body, time)
    north = fromEQJ(axis.north).normalize()
    if (id === 'Earth') {
      const greenwich = SiderealTime(time) * 15 * rad
      meridian = fromEQJ(
        RotateVector(Rotation_EQD_EQJ(time), new Vector(Math.cos(greenwich), Math.sin(greenwich), 0, time)),
      )
    } else
      meridian = poleFrame(axis.ra * 15, axis.dec, time).node.applyAxisAngle(north, (axis.spin % 360) * rad)
  } else return null
  return new Quaternion()
    .setFromRotationMatrix(new Matrix4().makeBasis(north.clone().cross(meridian), north, meridian))
    .normalize()
}
