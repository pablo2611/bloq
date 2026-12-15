import { Vector3 } from 'three'
import type { AstroTime } from 'astronomy-engine'
import { AU, poleFrame, rad } from './coordinateTransforms'
import data from '../data/planetaryConstants.json'

export type Elements = typeof data.minor.Ceres
export type Satellite = typeof data.moons.Moon
export const meanMotion = (axis: number) => 0.01720209895 / axis ** 1.5
const up = new Vector3(0, 1, 0),
  zero = new Vector3(1, 0, 0)
export function ellipse(
  axis: number,
  e: number,
  inc: number,
  arg: number,
  node: number,
  normal = up,
  reference = zero,
) {
  const first = reference.clone().applyAxisAngle(normal, node * rad)
  const pole = normal.clone().applyAxisAngle(first, inc * rad)
  first.applyAxisAngle(pole, arg * rad).multiplyScalar(axis)
  const second = pole.cross(first).multiplyScalar(Math.sqrt(1 - e * e))
  return (mean: number, result = new Vector3()) => {
    const angle = mean % (2 * Math.PI)
    let anomaly = e > 0.8 ? Math.sign(angle) * Math.PI : angle
    for (let iteration = 0; iteration < 14; iteration++) {
      const diff = (anomaly - e * Math.sin(anomaly) - angle) / (1 - e * Math.cos(anomaly))
      anomaly -= diff
      if (Math.abs(diff) < 1e-13) break
    }
    return result
      .copy(first)
      .multiplyScalar(Math.cos(anomaly) - e)
      .addScaledVector(second, Math.sin(anomaly))
  }
}
export function smallBody(elements: Elements) {
  const { axis, e, i, arg, node, mean, epoch } = elements
  const position = ellipse(axis, e, i, arg, node),
    rate = meanMotion(axis)
  return (tt: number, result?: Vector3) => position(mean * rad + rate * (tt - epoch), result)
}
export function secondary(elements: Satellite, time: AstroTime, id: string) {
  const { axis, e, i, arg, node, mean, ra, dec, pre, aps, code } = elements
  const retro = code === '801'
  const frame = retro ? poleFrame(299.36, 43.46, time) : poleFrame(ra, dec, time)
  const rate = Math.abs(data.poles[id as keyof typeof data.poles][5])
  return (tt: number) => {
    const regression = pre ? (360 * tt) / (365.25 * pre) : 0
    const advance = aps ? (360 * tt) / (365.25 * aps) : 0
    return ellipse(
      axis / AU,
      e,
      i,
      arg + advance + regression,
      node + (retro ? regression : -regression),
      frame.north,
      frame.node,
    )((mean + rate * tt - advance) * rad)
  }
}
export function approximateState(position: (tt: number) => Vector3, tt: number) {
  const half = 0.0001
  return {
    position: position(tt),
    velocity: position(tt + half)
      .sub(position(tt - half))
      .multiplyScalar(0.5 / half),
  }
}
