import React from 'react'
import { CloudSun } from 'lucide-react'
import type { useForecast } from '../../services/weatherService'
import { useSky, local } from '../../store/observatoryStore'
export function ObservationConditions({
  weather,
  sun,
}: {
  weather: ReturnType<typeof useForecast>
  sun: number
}) {
  const place = useSky((state) => state.place)
  const format = (value: number | null, unit: string) => (value === null ? '—' : value + unit)
  return (
    <section className="box pad">
      <h2 className="row">
        <CloudSun />
        Condiciones de observación
      </h2>
      <p>
        {sun <= -18
          ? 'Oscuridad astronómica'
          : sun <= -0.833
            ? 'Crepúsculo · luz solar residual'
            : 'Luz del día · no apta para cielo profundo'}
      </p>
      {weather ? (
        <>
          <div className="obs-score">
            <b>{weather.score ?? '—'} / 100</b> Índice meteorológico
          </div>
          {Object.entries({
            Nubosidad: format(weather.cloud_cover, ' %'),
            'Baja · media · alta': [
              weather.cloud_cover_low,
              weather.cloud_cover_mid,
              weather.cloud_cover_high,
            ]
              .map((value) => format(value, '%'))
              .join(' · '),
            Visibilidad: format(weather.visibility === null ? null : weather.visibility / 1000, ' km'),
            Humedad: format(weather.relative_humidity_2m, ' %'),
            Temperatura: format(weather.temperature_2m, ' °C'),
            Precipitación: format(weather.precipitation, ' mm'),
          }).map(([name, value]) => (
            <div key={name} className="line">
              {name}
              <b>{value}</b>
            </div>
          ))}
          <small>Previsión horaria · Descarga {local(weather.fetched, place).toFormat('dd LLL HH:mm')}</small>
        </>
      ) : (
        <p>Sin previsión para esta hora o sin conexión. Las nubes se omiten.</p>
      )}
      <details>
        <summary>Cómo se calcula</summary>
        <p>
          55 puntos por cielo despejado, 25 por visibilidad hasta 20 km, 10 por aire seco y 10 por ausencia de
          precipitación (0 desde 1 mm). Escalas lineales. No mide turbulencia, luz artificial ni oscuridad.
        </p>
      </details>
      <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
        Open-Meteo · CC BY 4.0 ↗
      </a>
    </section>
  )
}
