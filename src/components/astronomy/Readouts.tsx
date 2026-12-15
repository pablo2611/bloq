import React, { useMemo } from 'react'
import { SearchMoonPhase } from 'astronomy-engine'
import { Moon, Sun } from 'lucide-react'
import { local, useSky, seek } from '../../store/observatoryStore'
import {
  apsides,
  day,
  duration,
  nextCrossing,
  observer,
  quarters,
  seasons,
  type Sky,
  type Daily,
} from '../../services/astronomyService'
export function pretty(value: number, precision = 0) {
  return value.toLocaleString('es-ES', { maximumFractionDigits: precision })
}
export const degrees = (value: number) => pretty(value, 2) + '°'
type Value = number | null | string
function Data({ rows }: { rows: Record<string, Value> }) {
  const place = useSky((state) => state.place)
  return (
    <>
      {Object.entries(rows).map(([name, value]) => (
        <div className="line" key={name}>
          <span>{name}</span>
          {typeof value === 'number' ? (
            <button onClick={() => seek(value)}>{local(value, place).toFormat('dd LLL yyyy · HH:mm')}</button>
          ) : (
            <b>{value ?? 'Sin evento este día'}</b>
          )}
        </div>
      ))}
    </>
  )
}
export function Readouts({ sky, daily }: { sky: Sky; daily: Daily }) {
  const { ms, place } = useSky()
  const { start, end, rise, set, moonrise, moonset, noon, twilight, daylight, intervals } = daily
  const events = useMemo(() => {
    const site = observer(place)
    const previous = SearchMoonPhase(0, new Date(start), -32)!.date.getTime()
    return {
      previous,
      quarters: quarters(start, 5),
      apsides: apsides(start),
      seasons: seasons(local(start, place).year),
      next: [1, -1].map((sign) => nextCrossing(end, site, sign)),
    }
  }, [start, end, place])
  const age =
    ms -
    (events.quarters.find((row) => row.title === 'Luna nueva' && row.stamp <= ms)?.stamp ?? events.previous)
  const remaining = intervals.reduce(
    (sum, [begin, finish]) => sum + Math.max(0, finish - Math.max(ms, begin)),
    0,
  )
  const phaseRows = Object.fromEntries(
    [...events.quarters.filter((row) => row.stamp > ms)].reverse().map((row) => [row.title, row.stamp]),
  )
  const lunarApsides = events.apsides.filter(
    (row, index, all) =>
      row.stamp > ms && all.findIndex((item) => item.title === row.title && item.stamp > ms) === index,
  )
  const solarRows = Object.fromEntries(
    events.seasons
      .filter((row) => row.stamp > ms)
      .slice(0, 4)
      .map((row) => [row.title + ' · ' + local(row.stamp, place).toFormat('LLL'), row.stamp]),
  )
  const clock = (value: number | null) => (value === null ? '—' : local(value, place).toFormat('HH:mm'))
  return (
    <div className="obs-pair">
      <section className="box pad">
        <h2 className="row">
          <Sun color="#eda21c" />
          Sol
        </h2>
        <Data
          rows={{
            Amanecer: rise,
            Atardecer: set,
            'Mediodía solar': noon,
            'Luz diurna': duration(daylight),
            'Noche · entre puestas y salidas': duration(end - start - daylight),
            'Luz restante hoy': duration(remaining),
            'Próximo amanecer': rise !== null && rise > ms ? rise : events.next[0],
            'Próximo atardecer': set !== null && set > ms ? set : events.next[1],
            Altitud: degrees(sky.sun.altitude),
            Azimut: degrees(sky.sun.azimuth),
            'Distancia a la Tierra': pretty(sky.sunDistance) + ' km',
            'Diámetro aparente': pretty(sky.sun.diameter, 2) + '′',
          }}
        />
        <details open>
          <summary>Crepúsculos · alba / ocaso</summary>
          <Data
            rows={Object.fromEntries(
              twilight.map(([morning, evening], index) => [
                ['Civil −6°', 'Náutico −12°', 'Astronómico −18°'][index],
                clock(morning) + ' / ' + clock(evening),
              ]),
            )}
          />
          <small>— Sin cruce. Hora dorada: −4° a 6°. Hora azul: −6° a −4°.</small>
        </details>
        <details>
          <summary>Equinoccios y solsticios</summary>
          <Data rows={solarRows} />
        </details>
      </section>
      <section className="box pad">
        <h2 className="row">
          <Moon color="#8398e3" />
          Luna
        </h2>
        <Data
          rows={{
            Fase: sky.phaseName,
            Iluminación: pretty(sky.illumination, 2) + ' %',
            'Edad desde luna nueva': pretty(age / day, 3) + ' días',
            'Distancia a la Tierra': pretty(sky.lib.dist_km) + ' km',
            Altitud: degrees(sky.moon.altitude),
            Azimut: degrees(sky.moon.azimuth),
            Salida: moonrise,
            Puesta: moonset,
            'Diámetro aparente': pretty(sky.moon.diameter, 2) + '′',
            'Libración · lon / lat': degrees(sky.lib.elon) + ' / ' + degrees(sky.lib.elat),
          }}
        />
        <details open>
          <summary>Próximas fases</summary>
          <Data rows={phaseRows} />
        </details>
        <details open>
          <summary>Extremos orbitales</summary>
          <Data
            rows={Object.fromEntries(
              lunarApsides.map((row) => [row.title + ' · ' + pretty(row.km) + ' km', row.stamp]),
            )}
          />
        </details>
      </section>
    </div>
  )
}
