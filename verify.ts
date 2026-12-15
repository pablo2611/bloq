import assert from 'node:assert/strict'
import { AstroTime, Body, GeoMoon, HelioVector, RotationAxis } from 'astronomy-engine'
import { Vector3 } from 'three'
import { frame, display, radius, readings } from './src/services/astronomyEngine'
import { catalog } from './src/services/celestialCatalog'
import { compare, upcoming } from './src/services/jplHorizons'
import { SimulationClock } from './src/store/simulationStore'
import { AU, fromEQJ, orientation, rad, xyz } from './src/utils/coordinateTransforms'
import samples from './src/data/horizons.json'

const instant = Date.UTC(2025, 0, 1)
const time = new AstroTime(new Date(instant)),
  points = frame(time)
for (const id of Object.keys(samples)) {
  const errors = compare(id)
  assert.equal(errors.length, 3)
  console.log(
    id,
    errors.map(({ jd, km, arcsec }) => `${jd}: ${km.toFixed(1)} km / ${arcsec.toFixed(3)}″`).join(' · '),
  )
  for (const error of errors) {
    assert.ok(error.arcsec < 20)
    assert.ok(error.km < (['Ceres', 'Vesta', 'Pallas'].includes(id) ? 200 : 350000))
  }
}
const prime = (id: string, when: AstroTime) => new Vector3(0, 0, 1).applyQuaternion(orientation(id, when)!)
const pole = (id: string) => new Vector3(0, 1, 0).applyQuaternion(orientation(id, time)!)
for (const body of [Body.Venus, Body.Uranus, Body.Mars]) {
  const later = time.AddDays(0.01),
    sign = body === Body.Mars ? 1 : -1
  assert.equal(Math.sign(RotationAxis(body, later).spin - RotationAxis(body, time).spin), sign)
  assert.equal(Math.sign(prime(body, time).cross(prime(body, later)).dot(pole(body))), sign)
}
const year = catalog[2].physical.period!
assert.ok(Math.abs(year - 365.25636) < 0.00001)
const annual = points[2].angleTo(frame(time.AddDays(year))[2]) / rad
assert.ok(annual < 0.01)
const rings = pole('Saturn').angleTo(points[5].clone().cross(frame(time.AddDays(0.01))[5])) / rad
assert.ok(Math.abs(rings - 26.73) < 0.1)
console.log('Tierra: retorno angular', annual, '°; Saturno: inclinación', rings, '°')
for (let day = 0; day < 30; day++) {
  const date = time.AddDays(day),
    state = frame(date),
    relative = state[10].clone().sub(state[2])
  assert.ok(relative.distanceTo(fromEQJ(GeoMoon(date))) < 1e-14)
  assert.ok(relative.length() * AU > 350000 && relative.length() * AU < 410000)
  assert.ok(prime('Moon', date).angleTo(relative.negate()) / rad < 12)
}
for (const item of catalog) {
  const position = points[item.index]
  assert.ok(Number.isFinite(readings(item, time).speed))
  assert.ok(position.equals(display(position, item, true)))
  assert.ok(Math.abs(radius(item, true) * AU - item.physical.radius) < 1e-8)
  if (item.index !== 9 && item.parent < 0) assert.ok(display(position, item, false).angleTo(position) < 1e-6)
}
assert.deepEqual(xyz(new Vector3(1, 3, -2)), [1, 2, 3])
assert.equal(AU, 149597870.7)
assert.ok(points[2].equals(fromEQJ(HelioVector(Body.Earth, new Date(instant)))))
const eclipse = readings(catalog[10], new AstroTime(new Date('2024-04-08T18:17:19Z')))
assert.ok(eclipse.lunar < 0.001)
assert.ok(upcoming(new AstroTime(new Date('2029-04-13'))).some((row) => row.id === '99942'))
for (const fps of [24, 30, 60, 144]) {
  const clock = new SimulationClock()
  clock.set(86400, instant, 0)
  for (let tick = 0; tick < fps; tick++) clock.read((1000 * tick) / fps)
  assert.deepEqual(frame(new AstroTime(new Date(clock.read(1000)))), frame(time.AddDays(1)))
  clock.set(-86400, undefined, 1000)
  assert.equal(clock.read(2000), instant)
  clock.set(0, undefined, 2000)
  assert.equal(clock.read(3000), instant)
}
console.log('OK · 39 referencias, 33 objetivos, 30 fechas lunares, 4 frecuencias')
