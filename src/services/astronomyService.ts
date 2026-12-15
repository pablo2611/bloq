import * as Astro from 'astronomy-engine'
import { DateTime } from 'luxon'
import type { Place } from './geocodingService'
import { AU, rad } from '../utils/coordinateTransforms'
export const day = 86400000
export const phases = [
  'Luna nueva',
  'Creciente',
  'Cuarto creciente',
  'Gibosa creciente',
  'Luna llena',
  'Gibosa menguante',
  'Cuarto menguante',
  'Menguante',
]
export const observer = (place: Place) => new Astro.Observer(place.latitude, place.longitude, place.elevation)
export function apparent(body: Astro.Body, time: Astro.AstroTime, site: Astro.Observer) {
  const eq = Astro.Equator(body, time, site, true, true)
  const { altitude, azimuth } = Astro.Horizon(time, site, eq.ra, eq.dec, 'normal')
  const geometric = Astro.Horizon(time, site, eq.ra, eq.dec).altitude
  return {
    altitude,
    azimuth,
    geometric,
    diameter: (120 * Math.asin((body === Astro.Body.Sun ? 695700 : 1737.4) / (eq.dist * AU))) / rad,
  }
}
export function snapshot(ms: number, place: Place) {
  const time = new Astro.AstroTime(new Date(ms)),
    site = observer(place)
  const sun = apparent(Astro.Body.Sun, time, site),
    moon = apparent(Astro.Body.Moon, time, site)
  const altitude = sun.geometric
  const rising = Astro.HourAngle(Astro.Body.Sun, time, site) > 12
  const stage =
    altitude >= 6
      ? 'Día'
      : altitude > -0.833
        ? rising
          ? 'Amanecer'
          : 'Atardecer'
        : altitude >= -6
          ? 'Crepúsculo civil'
          : altitude >= -12
            ? 'Crepúsculo náutico'
            : altitude >= -18
              ? 'Crepúsculo astronómico'
              : 'Noche'
  const colorHour =
    altitude >= -4 && altitude < 6 ? 'Hora dorada' : altitude >= -6 && altitude < -4 ? 'Hora azul' : ''
  const phase = Astro.MoonPhase(time)
  return {
    time,
    site,
    sun,
    moon,
    stage,
    colorHour,
    phase,
    phaseName: phases[Math.round(phase / 45) % 8],
    illumination: Astro.Illumination(Astro.Body.Moon, time).phase_fraction * 100,
    lib: Astro.Libration(time),
    sunDistance: Astro.HelioDistance(Astro.Body.Earth, time) * AU,
  }
}
export type Sky = ReturnType<typeof snapshot>
export function civilDay(start: number, place: Place) {
  const site = observer(place),
    date = new Date(start)
  const end = DateTime.fromMillis(start, { zone: place.timezone }).plus({ days: 1 }).startOf('day').toMillis()
  const within = (instant: Astro.AstroTime | null) =>
    instant && instant.date.getTime() < end ? instant.date.getTime() : null
  const crossings = (body: Astro.Body) =>
    [1, -1].map((sign) => within(Astro.SearchRiseSet(body, site, sign, date, 1.2)))
  const [rise, set] = crossings(Astro.Body.Sun),
    [moonrise, moonset] = crossings(Astro.Body.Moon)
  const noon = within(Astro.SearchHourAngle(Astro.Body.Sun, site, 0, date).time)
  const twilight = [-6, -12, -18].map((angle) =>
    [1, -1].map((sign) => within(Astro.SearchAltitude(Astro.Body.Sun, site, sign, date, 1.2, angle))),
  )
  const path = Array.from({ length: Math.round((end - start) / 600000) + 1 }, (_, index) => {
    const ms = Math.min(start + index * 600000, end),
      time = new Astro.AstroTime(new Date(ms))
    const solar = apparent(Astro.Body.Sun, time, site),
      lunar = apparent(Astro.Body.Moon, time, site)
    return { ms, solar, lunar, height: solar.geometric }
  })
  const firstLit =
    rise === null && set === null ? path[0].height > -0.833 : set !== null && (rise === null || set < rise)
  const cuts = [
    start,
    ...[rise, set].filter((value): value is number => value !== null).sort((left, right) => left - right),
    end,
  ]
  const intervals = cuts
    .slice(1)
    .map((finish, index) => [cuts[index], finish])
    .filter((_, index) => index % 2 === (firstLit ? 0 : 1))
  const daylight = intervals.reduce((sum, [begin, finish]) => sum + finish - begin, 0)
  return { start, end, rise, set, moonrise, moonset, noon, twilight, path, intervals, daylight }
}
export type Daily = ReturnType<typeof civilDay>
export const duration = (ms: number) => `${Math.floor(ms / 3600000)} h ${Math.floor(ms / 60000) % 60} min`
export function nextCrossing(start: number, site: Astro.Observer, sign: number, body = Astro.Body.Sun) {
  return Astro.SearchRiseSet(body, site, sign, new Date(start), 370)?.date.getTime() ?? null
}
export function quarters(ms: number, count = 4) {
  let quarter = Astro.SearchMoonQuarter(new Date(ms))
  return Array.from({ length: count }, () => {
    const result = { title: phases[quarter.quarter * 2], stamp: quarter.time.date.getTime() }
    quarter = Astro.NextMoonQuarter(quarter)
    return result
  })
}
export function apsides(ms: number) {
  const first = Astro.SearchLunarApsis(new Date(ms))
  const second = Astro.NextLunarApsis(first)
  return [first, second, Astro.NextLunarApsis(second)].map((event) => ({
    title: event.kind === 0 ? 'Perigeo' : 'Apogeo',
    stamp: event.time.date.getTime(),
    km: Math.round(event.dist_km),
  }))
}
export function seasons(year: number) {
  return [year, year + 1].flatMap((current) => {
    const { mar_equinox, jun_solstice, sep_equinox, dec_solstice } = Astro.Seasons(current)
    return [mar_equinox, jun_solstice, sep_equinox, dec_solstice].map((date, index) => ({
      title: index % 2 ? 'Solsticio' : 'Equinoccio',
      stamp: date.date.getTime(),
    }))
  })
}
