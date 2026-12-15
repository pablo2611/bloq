import * as Astro from 'astronomy-engine'
import { get, set } from 'idb-keyval'
import { observer, apparent, phases, seasons } from '../services/astronomyService'
import type { Place } from '../services/geocodingService'
export type Phenomenon = {
  title: string
  stamp: number
  detail: string
  conditions: string
  category: string
}
const kind: Record<string, string> = {
  partial: 'parcial',
  annular: 'anular',
  total: 'total',
  penumbral: 'penumbral',
}
function calculate(start: number, place: Place) {
  const site = observer(place),
    date = new Date(start),
    rows: Phenomenon[] = []
  function add(
    category: string,
    title: string,
    stamp: number,
    detail: string,
    body?: Astro.Body,
    local = false,
  ) {
    const instant = new Astro.AstroTime(new Date(stamp)),
      alt = body ? apparent(body, instant, site).altitude : null
    const conditions =
      alt === null
        ? 'Global · sin predicción de visibilidad'
        : `${local ? 'Local' : 'Global'} · ${alt < 0 ? 'Bajo el horizonte' : `Altura ${alt.toFixed(1)}°`}${body !== Astro.Body.Sun && apparent(Astro.Body.Sun, instant, site).geometric > -6 ? ' · cielo claro de día o crepúsculo' : ''}`
    rows.push({ title, category, stamp, detail, conditions })
  }
  for (const season of seasons(date.getUTCFullYear()))
    add(
      'Estaciones',
      season.title,
      season.stamp,
      season.title === 'Solsticio' ? 'Extremo anual de declinación solar.' : 'Cruce del ecuador celeste.',
    )
  let localStart = date
  for (let index = 0; index < 2; index++) {
    const localSolar = Astro.SearchLocalSolarEclipse(localStart, site)
    add(
      'Eclipses',
      'Eclipse solar ' + kind[localSolar.kind],
      localSolar.peak.time.date.getTime(),
      'Máximo local. Usar protección solar certificada.',
      Astro.Body.Sun,
      true,
    )
    localStart = localSolar.peak.time.AddDays(2).date
  }
  let cursor = date
  for (let index = 0; index < 3; index++) {
    const solar = Astro.SearchGlobalSolarEclipse(cursor)
    add(
      'Eclipses',
      'Eclipse solar ' + kind[solar.kind],
      solar.peak.date.getTime(),
      'Máximo mundial. La trayectoria puede no pasar por tu ubicación.',
    )
    cursor = solar.peak.AddDays(2).date
  }
  cursor = date
  for (let index = 0; index < 3; index++) {
    const lunar = Astro.SearchLunarEclipse(cursor)
    add(
      'Eclipses',
      'Eclipse lunar ' + kind[lunar.kind],
      lunar.peak.date.getTime(),
      'Máximo del paso de la Luna por la sombra terrestre.',
      Astro.Body.Moon,
    )
    cursor = lunar.peak.AddDays(2).date
  }
  let quarter = Astro.SearchMoonQuarter(date)
  for (let index = 0; index < 64; index++) {
    if (quarter.quarter === 0 || quarter.quarter === 2) {
      const distance = Astro.Libration(quarter.time).dist_km
      const close = quarter.quarter === 2 && distance <= 360000
      if (close || index < 12)
        add(
          close ? 'Superlunas' : 'Fases',
          close ? 'Superluna' : phases[2 * quarter.quarter],
          quarter.time.date.getTime(),
          close
            ? `Luna llena a ${Math.round(distance)} km. Umbral elegido: ≤ 360 000 km.`
            : quarter.quarter
              ? 'Oposición en longitud eclíptica.'
              : 'Conjunción con el Sol; disco normalmente invisible.',
          Astro.Body.Moon,
        )
    }
    quarter = Astro.NextMoonQuarter(quarter)
  }
  let apsis = Astro.SearchLunarApsis(date)
  for (let index = 0; index < 6; index++) {
    add(
      'Ápsides',
      apsis.kind ? 'Apogeo' : 'Perigeo',
      apsis.time.date.getTime(),
      `Extremo de distancia geocéntrica: ${Math.round(apsis.dist_km)} km.`,
      Astro.Body.Moon,
    )
    apsis = Astro.NextLunarApsis(apsis)
  }
  for (const [title, longitude] of [
    ['Perseidas', 140],
    ['Gemínidas', 262.2],
  ] as const) {
    for (let year = date.getUTCFullYear(); year <= date.getUTCFullYear() + 1; year++) {
      const peak = Astro.SearchSunLongitude(
        longitude,
        new Date(Date.UTC(year, longitude === 140 ? 7 : 11, 1)),
        29,
      )
      if (peak)
        add(
          'Meteoros',
          title,
          peak.date.getTime(),
          `Referencia anual IMO · longitud solar ${longitude}°. Máximo aproximado, no puntual. Buscar cielos oscuros.`,
        )
    }
  }
  const offset = (time: Astro.AstroTime) =>
    ((Astro.PairLongitude(Astro.Body.Venus, Astro.Body.Jupiter, time) + 180) % 360) - 180
  let left = new Astro.AstroTime(date),
    prev = offset(left)
  for (let index = 0; index < 470; index++) {
    const right = left.AddDays(2),
      next = offset(right)
    if (prev * next <= 0 && Math.abs(prev - next) < 90) {
      const instant = Astro.Search((time) => offset(time) * (next > prev ? 1 : -1), left, right)
      if (instant) {
        const other = apparent(Astro.Body.Jupiter, instant, site).altitude
        add(
          'Conjunciones',
          'Venus · Júpiter',
          instant.date.getTime(),
          `Igual longitud eclíptica geocéntrica. Altura de Júpiter ${other.toFixed(1)}°. La altura indicada abajo es la de Venus.`,
          Astro.Body.Venus,
        )
      }
    }
    left = right
    prev = next
  }
  return rows.filter((row) => row.stamp >= start).sort((first, last) => first.stamp - last.stamp)
}
self.onmessage = async ({ data }: { data: { place: Place; start: number } }) => {
  const { place, start } = data,
    key = `sky:v2:${place.latitude}:${place.longitude}:${place.elevation}:${start}`
  try {
    let rows = await get<Phenomenon[]>(key).catch(() => null)
    if (!rows) {
      rows = calculate(start, place)
      set(key, rows).catch(() => {})
    }
    self.postMessage({ rows, start })
  } catch {
    self.postMessage({ rows: [], start })
  }
}
