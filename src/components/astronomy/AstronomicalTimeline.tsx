import React, { useState, useMemo } from 'react'
import { DateTime } from 'luxon'
import { ArrowLeft, ArrowRight, Pause, Play, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { local, play, seek, useSky } from '../../store/observatoryStore'
import { type Daily, quarters, nextCrossing, observer } from '../../services/astronomyService'
import { Body } from 'astronomy-engine'
export function AstronomicalTimeline({ daily }: { daily: Daily }) {
  const { place, ms, rate, tour } = useSky(),
    [speed, setSpeed] = useState(60),
    [unit, setUnit] = useState('hours'),
    [reverse, invert] = useState(false)
  const date = local(ms, place)
  const jumps = useMemo(() => {
    const site = observer(place)
    return [
      daily.rise ?? nextCrossing(daily.end, site, 1),
      daily.set ?? nextCrossing(daily.end, site, -1),
      daily.moonrise ?? nextCrossing(daily.end, site, 1, Body.Moon),
      ...quarters(daily.start).map((row) => row.stamp),
    ]
  }, [daily, place])
  const targets = [...jumps.slice(0, 3), jumps.slice(3).find((value) => value !== null && value > ms)]
  const scale = rate ? Math.abs(rate) : speed
  const sign = rate ? Math.sign(rate) : reverse ? -1 : 1
  return (
    <div className="obs-time">
      <div className="obs-slider">
        <small>00:00</small>
        <input
          type="range"
          min={daily.start}
          max={daily.end - 1000}
          value={ms}
          step={1000}
          aria-label="Hora local"
          onChange={(event) => seek(event.target.valueAsNumber)}
        />
        <small>24:00</small>
      </div>
      <div className="obs-playback">
        <button
          className="obs-primary"
          aria-label={rate ? 'Pausar' : 'Reproducir'}
          onClick={() => {
            if (rate) {
              if (!tour) setSpeed(scale)
              invert(rate < 0)
              play(0)
            } else play(sign * scale)
          }}
        >
          {rate ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button
          title="Invertir tiempo"
          aria-label="Invertir tiempo"
          onClick={() => {
            invert(sign > 0)
            play(-sign * (tour ? speed : scale))
          }}
        >
          {sign > 0 ? <ArrowRight size={17} /> : <ArrowLeft size={17} />}
        </button>
        <select
          value={scale}
          aria-label="Velocidad"
          onChange={(event) => {
            const next = +event.target.value
            setSpeed(next)
            if (rate) play(sign * next)
          }}
        >
          {tour && <option value={scale}>Demo · {Math.round(scale).toLocaleString('es')}×</option>}
          {[
            [1, 'Tiempo real'],
            [60, '1 min/s'],
            [600, '10 min/s'],
            [3600, '1 h/s'],
            [86400, '1 día/s'],
          ].map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
        <input
          type="datetime-local"
          aria-label="Fecha y hora local"
          min="1900-01-01T00:00"
          max="2100-12-31T23:59"
          value={date.toFormat("yyyy-MM-dd'T'HH:mm")}
          onFocus={() => play(0)}
          onChange={(event) =>
            seek(DateTime.fromISO(event.target.value, { zone: place.timezone }).toMillis())
          }
        />
        <div className="row">
          <button aria-label="Retroceder" onClick={() => seek(date.minus({ [unit]: 1 }).toMillis())}>
            <ChevronLeft size={15} />
          </button>
          <select aria-label="Paso" value={unit} onChange={(event) => setUnit(event.target.value)}>
            {['minutes', 'hours', 'days', 'months'].map((key, index) => (
              <option value={key} key={key}>
                {['Minuto', 'Hora', 'Día', 'Mes'][index]}
              </option>
            ))}
          </select>
          <button aria-label="Avanzar" onClick={() => seek(date.plus({ [unit]: 1 }).toMillis())}>
            <ChevronRight size={15} />
          </button>
        </div>
        <button
          aria-label="Ahora"
          onClick={() => {
            setSpeed(1)
            invert(false)
            play(1, Date.now())
          }}
        >
          <RotateCcw size={15} />
          Ahora
        </button>
        <select aria-label="Saltar a" value="" onChange={(event) => seek(+event.target.value)}>
          <option disabled value="">
            Saltar a…
          </option>
          {targets.map((value, index) => (
            <option key={index} disabled={value == null} value={value ?? ''}>
              {['Amanecer', 'Atardecer', 'Salida lunar', 'Próxima fase'][index]}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
