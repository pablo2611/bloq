import {
  AstroTime,
  Body,
  GeoMoon,
  GeoMoonState,
  HelioDistance,
  HelioState,
  HelioVector,
  Illumination,
  JupiterMoons,
  LagrangePoint,
  MoonPhase,
  StateVector,
  Vector,
} from 'astronomy-engine'
import { Vector3 } from 'three'
import { catalog, type Entry } from './celestialCatalog'
import { interpolate } from './horizonsVectors'
import { fromEQJ, AU } from '../utils/coordinateTransforms'
import { smallBody, secondary, approximateState } from '../utils/orbitalCalculations'

const small = catalog.map((item) => (item.minor ? smallBody(item.minor) : null))
const velocity = (state: StateVector) => fromEQJ(new Vector(state.vx, state.vy, state.vz, state.t))
function galilean(time: AstroTime) {
  const { io, europa, ganymede, callisto } = JupiterMoons(time)
  return [io, europa, ganymede, callisto]
}
export function frame(time: AstroTime) {
  const moons = galilean(time)
  const points: Vector3[] = []
  for (const item of catalog) {
    const { index, id, satellite, parent } = item
    let point: Vector3
    if (index < 10) point = fromEQJ(HelioVector(id as Body, time))
    else if (index === 10) point = fromEQJ(GeoMoon(time))
    else if (index < 15) point = fromEQJ(moons[index - 11])
    else if (satellite) point = secondary(satellite, time, id)(time.tt)
    else if (small[index]) point = interpolate(id, time)?.position ?? small[index]!(time.tt)
    else point = fromEQJ(LagrangePoint(index - 27, time, Body.Sun, Body.Earth))
    if (parent >= 0) point.add(points[parent])
    points.push(point)
  }
  return points
}
export function readings(item: Entry, time: AstroTime) {
  const { id, index, satellite } = item,
    body = id as Body
  const points = frame(time),
    position = points[index]
  let speed: Vector3
  if (index < 10) speed = velocity(HelioState(body, time))
  else if (satellite) {
    speed =
      index === 10
        ? velocity(GeoMoonState(time))
        : index < 15
          ? velocity(galilean(time)[index - 11])
          : approximateState(secondary(satellite, time, id), time.tt).velocity
    speed.add(velocity(HelioState(satellite.parent as Body, time)))
  } else if (small[index])
    speed = interpolate(id, time)?.velocity ?? approximateState(small[index]!, time.tt).velocity
  else speed = velocity(LagrangePoint(index - 27, time, Body.Sun, Body.Earth))
  const light = index <= 10 && id !== 'Earth' ? Illumination(body, time) : null
  return {
    position,
    speed: (speed.length() * AU) / 86400,
    earth: position.distanceTo(points[2]) * AU,
    sun: index <= 10 ? HelioDistance(body, time) : position.length(),
    light,
    phase: MoonPhase(time),
    lunar: Illumination(Body.Moon, time).phase_fraction,
  }
}
export function compress(distance: number) {
  const anchors = [
    [0, 0],
    [0.387, 4.4],
    [0.723, 7.5],
    [1, 10.8],
    [1.524, 14],
    [3.3, 17.7],
    [5.203, 19.5],
    [9.537, 25.5],
    [19.19, 31.5],
    [30.07, 37],
    [50, 46],
    [110, 54],
  ]
  const high = Math.max(
    1,
    anchors.findIndex((pair) => pair[0] >= distance),
  )
  const [lo, left] = anchors[high - 1],
    [hi, right] = anchors[high]
  return left + ((distance - lo) * (right - left)) / (hi - lo)
}
export function display(point: Vector3, item: Entry, real: boolean, parent?: Vector3) {
  if (real) return point.clone()
  if (item.satellite && parent)
    return point
      .clone()
      .sub(parent)
      .multiplyScalar((item.distance * AU) / item.satellite.axis)
      .add(parent.clone().setLength(compress(parent.length())))
  return point.clone().setLength(compress(point.length()))
}
export const radius = (item: Entry, real: boolean) => (real ? item.physical.radius / AU : item.size)
