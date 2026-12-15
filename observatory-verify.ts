import assert from 'node:assert/strict'
import { DateTime } from 'luxon'
import { AstroTime, Body, Illumination, Libration, MoonPhase } from 'astronomy-engine'
import { explore, useSky, simulationTime, seek, changePace } from './src/store/observatoryStore'
import { compareObservatory } from './src/services/usnoService'
import { civilDay, day } from './src/services/astronomyService'
import { cities } from './src/services/geocodingService'
import svs from './src/data/svs.json'
const instant = Date.UTC(2025, 5, 21, 13)
for (const pace of [0.5, 1, 2]) {
  explore(pace, 1, instant)
  const earth = useSky.getState()
  assert.equal(simulationTime(earth.anchor + earth.tour!.duration), instant + day)
  assert.equal(simulationTime(earth.anchor + earth.tour!.duration / 2), instant + day / 2)
  explore(pace, 2, instant)
  const moon = useSky.getState()
  const end = simulationTime(moon.anchor + moon.tour!.duration + 2000)
  assert.ok(end - instant > 29 * day && end - instant < 30 * day)
  assert.ok(Math.abs(MoonPhase(new Date(end)) - MoonPhase(new Date(instant))) < 0.001)
  changePace(pace * 2)
  assert.equal(useSky.getState().rate, moon.rate * 2)
  seek(instant)
  assert.equal(useSky.getState().tour, null)
}
for (const result of compareObservatory()) {
  console.log(
    result.name,
    result.date,
    result.differences.map((value) => (value === null ? '—' : value.toFixed(1))).join(' / '),
    result.altitudes.map((value) => value.toFixed(5)),
  )
  assert.ok(result.offsetValid)
  assert.ok(result.differences.every((value) => value === null || Math.abs(value) < 90))
  assert.ok(result.altitudes.every((angle) => Math.abs(angle) < 0.02))
  if (result.name === 'Longyearbyen') {
    assert.ok(result.differences.slice(0, 4).every((value) => value === null))
    assert.equal(result.daylight, result.date.includes('-06-') ? day : 0)
  }
}
for (const [date, hours] of [
  ['2025-03-30', 23],
  ['2025-10-26', 25],
] as const) {
  const place = cities[1]
  const start = DateTime.fromISO(date, { zone: place.timezone }).toMillis()
  assert.equal(civilDay(start, place).end - start, hours * 3600000)
}
for (const row of svs) {
  const time = new AstroTime(new Date(row.time.replace(' UT', ' GMT')))
  const lib = Libration(time),
    light = Illumination(Body.Moon, time).phase_fraction * 100
  const errors = [
    light - row.phase,
    lib.dist_km - row.distance,
    lib.elon - row.subearth.lon,
    lib.elat - row.subearth.lat,
  ]
  console.log(
    row.time,
    errors.map((value) => value.toFixed(4)),
  )
  assert.ok(errors.every((value, index) => Math.abs(value) < [0.1, 50, 0.1, 0.1][index]))
}
