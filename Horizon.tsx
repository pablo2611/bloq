import React, { useEffect, useMemo, useLayoutEffect } from 'react'
import { Sunrise, Sunset, Sun, Moon } from 'lucide-react'
import { Location } from './src/components/astronomy/Location'
import { SpaceExplorer } from './src/components/astronomy/SpaceExplorer'
import { SolarElevationChart } from './src/components/astronomy/SolarElevationChart'
import { LunarCalendar } from './src/components/astronomy/LunarCalendar'
import { ObservationConditions } from './src/components/astronomy/ObservationConditions'
import { AstronomicalEvents } from './src/components/astronomy/AstronomicalEvents'
import { Readouts, degrees } from './src/components/astronomy/Readouts'
import { locate, type City, type Place } from './src/services/geocodingService'
import { civilDay, snapshot, type Daily } from './src/services/astronomyService'
import { useForecast } from './src/services/weatherService'
import { local, patch, tick, useSky } from './src/store/observatoryStore'
import './observatory.css'
export default function Observatory({ city, change }: { city: City; change: (place: Place) => void }) {
  const { ms, place, rate } = useSky()
  useLayoutEffect(() => {
    patch({ place: locate(city) })
  }, [city])
  useEffect(() => {
    if (!rate) return
    tick()
    const timer = setInterval(tick, Math.abs(rate) === 1 ? 1000 : Math.abs(rate) > 3600 ? 220 : 400)
    return () => clearInterval(timer)
  }, [rate])
  const start = local(ms, place).startOf('day').toMillis()
  const days = useMemo(() => new Map<number, Daily>(), [place])
  const daily = useMemo(() => days.get(start) ?? civilDay(start, place), [place, start, days])
  useEffect(() => {
    if (Math.abs(rate) < 3600) return
    const worker = new Worker(new URL('./src/workers/paths.worker.ts', import.meta.url), { type: 'module' })
    const queued = new Set<number>()
    worker.onmessage = ({ data }: { data: Daily }) => {
      days.set(data.start, data)
      queued.delete(data.start)
      if (days.size > 10) days.delete(days.keys().next().value!)
    }
    function preload() {
      const date = local(useSky.getState().ms, place).startOf('day')
      for (let offset = 1; offset <= 3; offset++) {
        const next = date.plus({ days: offset * Math.sign(rate) }).toMillis()
        if (days.has(next) || queued.has(next)) continue
        queued.add(next)
        worker.postMessage({ start: next, place })
      }
    }
    preload()
    const unsubscribe = useSky.subscribe((state, previous) => {
      if (
        Math.abs(state.ms - previous.ms) > 0 &&
        local(state.ms, place).ordinal !== local(previous.ms, place).ordinal
      )
        preload()
    })
    return () => {
      unsubscribe()
      worker.terminate()
    }
  }, [rate, place, days])
  const sky = useMemo(() => snapshot(ms, place), [ms, place])
  const forecast = useForecast(place, ms)
  const clock = (value: number | null) =>
    value === null ? 'Sin cruce' : local(value, place).toFormat('HH:mm')
  return (
    <div className="observatory">
      <Location choose={change} />
      <section className="box obs-main">
        <SpaceExplorer sky={sky} daily={daily} cover={(forecast?.cloud_cover ?? 0) / 100} />
      </section>
      <div className="box obs-metrics">
        {[Sunrise, Sunset, Sun, Moon].map((Icon, index) => (
          <div key={index}>
            <Icon />
            <div>
              <small>
                {['Amanecer', 'Atardecer', 'Sol · altitud / azimut', 'Luna · altitud / azimut'][index]}
              </small>
              <b>
                {
                  [
                    clock(daily.rise),
                    clock(daily.set),
                    degrees(sky.sun.altitude) + ' / ' + degrees(sky.sun.azimuth),
                    degrees(sky.moon.altitude) + ' / ' + degrees(sky.moon.azimuth),
                  ][index]
                }
              </b>
            </div>
          </div>
        ))}
      </div>
      <SolarElevationChart daily={daily} />
      <Readouts daily={daily} sky={sky} />
      <div className="obs-pair">
        <LunarCalendar />
        <ObservationConditions weather={forecast} sun={sky.sun.geometric} />
      </div>
      <AstronomicalEvents />
      <details className="box pad">
        <summary>Método y fuentes científicas</summary>
        <p>
          Posiciones topocéntricas con paralaje y refracción estándar. Distancias y libración geocéntricas.
          Horizonte ideal, sin obstáculos ni relieve real. Trayectorias muestreadas cada 10 minutos. El Sol y
          la Luna están ampliados. Órbita conserva las direcciones geocéntricas, con distancias comprimidas.
          Restablece la cámara en Luna para recuperar la orientación local. La corona y la actividad solar son
          ilustrativas.
        </p>
        <p>
          En Horizonte, «Bajo cero» permite explorar altitudes negativas y estrellas diurnas. Catálogo
          Hipparcos J2000, magnitud ≤ 5,25, sin movimiento propio. Relieve lunar esquemático y cráteres
          ampliados. Los eventos no garantizan visibilidad. Nunca mires directamente al Sol.
        </p>
        <div className="sourceLinks">
          {Object.entries({
            'Astronomy Engine': 'https://github.com/cosinekitty/astronomy/tree/master/source/js',
            USNO: 'https://aa.usno.navy.mil/data/api',
            'NASA SVS': 'https://svs.gsfc.nasa.gov/5587/',
            'JPL Horizons': 'https://ssd.jpl.nasa.gov/horizons/',
            IMO: 'https://www.imo.net/files/meteor-shower/cal2025.pdf',
            'Hipparcos · D3 Celestial': '/hipparcos-license.txt',
            'Open-Meteo': 'https://open-meteo.com/en/docs',
            GeoNames: 'https://www.geonames.org/',
          }).map(([name, url]) => (
            <a target="_blank" rel="noreferrer" href={url} key={url}>
              {name} ↗
            </a>
          ))}
        </div>
      </details>
    </div>
  )
}
