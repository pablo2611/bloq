import React, { useEffect, useMemo, useState } from 'react'
import { Orbit } from 'lucide-react'
import { AstroTime } from 'astronomy-engine'
import { AU, xyz } from './utils/coordinateTransforms'
import type { Entry } from './services/celestialCatalog'
import { readings } from './services/astronomyEngine'
import { compare, upcoming } from './services/jplHorizons'
import { interpolate } from './services/horizonsVectors'
import { photo, references } from './services/nasaService'
import type { EventRow } from './workers/ephemeris.worker'
const none = 'No disponible'
const fmt = (number?: number, unit = '', digits = 4) =>
  number == null || !Number.isFinite(number)
    ? none
    : number.toLocaleString('es-ES', { maximumFractionDigits: digits }) + ' ' + unit
const dateText = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace('T', ' · ') + ' UTC'
function Rows({ rows }: { rows: Record<string, string | null | undefined> }) {
  return (
    <>
      {Object.entries(rows).map(([label, value]) => (
        <div className="line" key={label}>
          {label}
          <b>{value ?? none}</b>
        </div>
      ))}
    </>
  )
}
function Events({ year, seek }: { year: number; seek: (ms: number) => void }) {
  const [events, setEvents] = useState<EventRow[]>([])
  useEffect(() => {
    setEvents([])
    const worker = new Worker(new URL('./workers/ephemeris.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => setEvents(data.events)
    const timer = setTimeout(() => worker.postMessage(year), 180)
    return () => {
      clearTimeout(timer)
      worker.terminate()
    }
  }, [year])
  return (
    <details>
      <summary>Calendario astronómico · {year}</summary>
      {events.map((event) => (
        <button className="line" key={event.stamp} onClick={() => seek(event.stamp)}>
          {event.title}
          <b>{dateText(event.stamp)}</b>
        </button>
      ))}
      <small>
        Astronomy Engine · Máximos globales, no visibilidad local. Pulsa una fecha para ir al evento.
      </small>
    </details>
  )
}
export function Encyclopedia({
  item,
  stamp,
  fact,
  color,
  seek,
}: {
  item: Entry
  stamp: number
  fact?: string
  color?: string
  seek: (ms: number) => void
}) {
  const { physical: body, id, axis, e, satellite } = item
  const time = new AstroTime(new Date(stamp)),
    state = readings(item, time),
    image = photo(id)
  const results = useMemo(() => compare(id), [id])
  const visits = upcoming(time)
  const units = xyz(state.position).map((value) => fmt(value, '', 9))
  const phase = [
    'Nueva',
    'Creciente',
    'Cuarto creciente',
    'Gibosa creciente',
    'Llena',
    'Gibosa menguante',
    'Cuarto menguante',
    'Menguante',
  ][Math.round(state.phase / 45) % 8]
  const marker = item.index >= 28
  return (
    <section className="box pad planetInfo">
      <div className="scienceIntro">
        <div>
          <small>
            {item.kind} · {interpolate(id, time) ? 'Horizons · interpolación cúbica' : item.model}
          </small>
          <h2 className="row">
            <Orbit color={color ?? 'var(--blue)'} />
            {item.name}
          </h2>
          <p>
            {fact ??
              (
                {
                  Moon: 'Su rotación síncrona permite ver casi siempre la misma cara desde la Tierra.',
                  Sun: 'La fusión del hidrógeno en su núcleo alimenta la radiación solar.',
                  Pluto: 'Plutón y Caronte giran alrededor de un centro de masas exterior a Plutón.',
                  Ceres: 'Dawn detectó depósitos ricos en sales en el cráter Occator.',
                  Titan: 'En su superficie hay lagos de hidrocarburos líquidos.',
                  Europa: 'Hay indicios de un océano bajo la corteza de hielo.',
                } as Record<string, string>
              )[id] ??
              (marker
                ? 'Punto matemático, no un cuerpo físico. El marcador no está a escala.'
                : 'Curiosidad: ' + none)}
          </p>
          <small>
            {dateText(stamp)} ·{' '}
            {id === 'Pluto' ? 'Baricentro del sistema de Plutón' : 'Marco heliocéntrico · ECL J2000'}
          </small>
        </div>
        {image ? (
          <a href={image.source} target="_blank" rel="noreferrer">
            <img src={image.src} alt={item.name + ' · NASA'} />
            Imagen NASA ↗
          </a>
        ) : (
          !marker && <small>Imagen NASA: {none}</small>
        )}
      </div>
      <div className="scienceGrid">
        <div>
          <h3>Estado orbital</h3>
          <Rows
            rows={{
              'Distancia al Sol': fmt(state.sun, 'UA', 8),
              'Distancia a la Tierra': fmt(state.earth, 'km', 1),
              'Velocidad heliocéntrica': fmt(state.speed, 'km/s', 5),
              'Luz hasta la Tierra': fmt(state.earth / 299792.458, 's', 3),
              'Magnitud aparente': fmt(state.light?.mag, 'mag', 2),
              'Fracción iluminada':
                state.light && id !== 'Sun' ? fmt(state.light.phase_fraction * 100, '%', 2) : none,
            }}
          />
        </div>
        <div>
          <h3>Coordenadas · UA</h3>
          <Rows
            rows={{
              X: units[0],
              Y: units[1],
              Z: units[2],
              'Fase lunar': phase,
              'Elongación lunar': fmt(state.phase, '°', 2),
              'Luna iluminada': fmt(state.lunar * 100, '%', 2),
            }}
          />
        </div>
      </div>
      {!marker && (
        <details open>
          <summary>Propiedades físicas y órbita</summary>
          <div className="scienceGrid">
            <div>
              <Rows
                rows={{
                  Masa: body.mass ? body.mass.toExponential(5) + ' kg' : none,
                  'Radio medio': fmt(body.radius, 'km'),
                  'Radio ecuatorial': fmt(body.equator, 'km'),
                  'Diámetro medio': fmt(body.radius * 2, 'km'),
                  Densidad: fmt(body.density, 'g/cm³'),
                  Gravedad: fmt(body.gravity, 'm/s²', 6),
                  Escape: fmt(body.escape, 'km/s'),
                  [id === 'Mars' ? 'Temperatura mediana' : id === 'Sun' ? 'Fotosfera' : 'Temperatura media']:
                    fmt(item.temperature, '°C'),
                  Atmósfera: item.atmosphere,
                }}
              />
            </div>
            <div>
              <Rows
                rows={{
                  'Rotación sideral': fmt(body.spin, 'd', 7),
                  'Período orbital': fmt(body.period, 'd', 6),
                  'Inclinación axial': fmt(item.tilt, '°'),
                  'Inclinación orbital': fmt(item.i, '°', 5),
                  Excentricidad: fmt(e, '', 8),
                  Perihelio: fmt(axis * (1 - e), 'UA', 6),
                  Afelio: fmt(axis * (1 + e), 'UA', 6),
                  'Satélites · catálogo JPL': fmt(body.moons),
                  Misiones: item.mission,
                }}
              />
            </div>
          </div>
          <small>
            JPL ·{' '}
            {satellite
              ? `Órbita relativa a ${satellite.parent}, plano ${id === 'Moon' ? 'eclíptico' : id === 'Triton' ? 'ecuatorial' : 'de Laplace'}.`
              : item.minor
                ? `Elementos osculantes ${item.minor.id}. ${interpolate(id, time) ? 'Posición interpolada entre estados JPL.' : 'Propagación sin perturbaciones.'}`
                : 'Elementos medios J2000.'}{' '}
            Signo negativo: rotación retrógrada. Atmósfera, misiones y temperaturas de referencia: NASA.{' '}
            {item.index > 10 && (item.index < 21 || id === 'Vesta' || id === 'Pallas')
              ? 'Orientación lineal NAIF.'
              : item.index > 10
                ? 'Orientación no disponible; figura fija.'
                : ''}
          </small>
        </details>
      )}
      <Events year={time.date.getUTCFullYear()} seek={seek} />
      <details>
        <summary>Aproximaciones a la Tierra · JPL CAD</summary>
        {visits.length
          ? visits.map((visit) => (
              <button className="line" key={visit.stamp} onClick={() => seek(visit.stamp)}>
                {visit.id} · {fmt(visit.km, 'km', 0)} · {fmt(visit.velocity, 'km/s', 2)}
                <b>{dateText(visit.stamp)}</b>
              </button>
            ))
          : none}
        <small>
          Distancias nominales de la copia local de CAD · umbral de una distancia lunar. Pulsa para ajustar la
          fecha. No es un servicio de alertas.
        </small>
      </details>
      <details>
        <summary>Precisión y fuentes científicas</summary>
        <p>
          1 UA = {fmt(AU, 'km', 1)}. Tiempo de luz geométrico. Las diferencias con Horizons son muestras
          puntuales, no límites de error.
        </p>
        {results.length
          ? results.map((row) => (
              <div className="line" key={row.jd}>
                JD {row.jd} TDB
                <b>
                  {fmt(row.km, 'km', 1)} · {fmt(row.arcsec, '″', 3)}
                </b>
              </div>
            ))
          : 'Comparación: ' + none}
        <p>
          Posiciones y fotometría: Astronomy Engine. Polos: IAU y NAIF. Masa y radios: JPL, SBDB y NASA
          Science. Órbitas menores y satélites no galileanos salvo la Luna: aproximación, no apta para
          navegación ni para predecir ocultaciones.
        </p>
        <div className="sourceLinks">
          {Object.entries(references).map(([label, url]) => (
            <a key={url} href={url} target="_blank" rel="noreferrer">
              {label} ↗
            </a>
          ))}
        </div>
      </details>
    </section>
  )
}
