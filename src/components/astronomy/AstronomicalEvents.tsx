import React, { useState, useEffect } from 'react'
import { CalendarDays, ChevronRight } from 'lucide-react'
import type { Phenomenon } from '../../workers/astronomy.worker'
import { local, seek, useSky } from '../../store/observatoryStore'
import { duration, day } from '../../services/astronomyService'
export function AstronomicalEvents() {
  const { place, ms } = useSky()
  const start = local(ms, place).startOf('month').toMillis()
  const [rows, setRows] = useState<Phenomenon[] | null>(null),
    [filter, setFilter] = useState('Todos'),
    [more, expand] = useState(false)
  useEffect(() => {
    setRows(null)
    const worker = new Worker(new URL('../../workers/astronomy.worker.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = (event) => setRows(event.data.rows)
    worker.onerror = () => setRows([])
    const timer = setTimeout(() => worker.postMessage({ start, place }), 180)
    return () => {
      clearTimeout(timer)
      worker.terminate()
    }
  }, [place, start])
  const events = rows?.filter(
    (event) =>
      event.stamp > ms &&
      local(event.stamp, place).year <= 2100 &&
      (filter === 'Todos' || event.category === filter),
  )
  const nextEclipses = events?.filter((event) => event.category === 'Eclipses')
  return (
    <section className="box pad obs-events">
      <div className="between">
        <h2 className="row">
          <CalendarDays />
          Fenómenos próximos
        </h2>
        <select
          aria-label="Tipo de fenómeno"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value)
            expand(false)
          }}
        >
          {[
            'Todos',
            'Eclipses',
            'Superlunas',
            'Fases',
            'Estaciones',
            'Ápsides',
            'Meteoros',
            'Conjunciones',
          ].map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      <p>
        Hora local · {place.timezone} · Alturas teóricas, sin meteorología. Selecciona un evento para viajar a
        su fecha.
      </p>
      {filter === 'Todos' && (
        <div className="eclipse-shortcuts">
          {['solar', 'lunar'].map((kind) => {
            const row = nextEclipses?.find((entry) => entry.title.includes(kind))
            return (
              row && (
                <button key={kind} onClick={() => seek(row.stamp)}>
                  {row.title} · {local(row.stamp, place).toFormat('dd LLL yyyy')}
                </button>
              )
            )
          })}
        </div>
      )}
      {!rows
        ? 'Calculando efemérides…'
        : !events?.length
          ? 'Sin predicción disponible en el intervalo.'
          : events.slice(0, more ? events.length : 6).map((event) => {
              const date = local(event.stamp, place),
                remaining = event.stamp - ms
              return (
                <button
                  className="obs-event"
                  key={event.stamp + event.title}
                  onClick={() => seek(event.stamp)}
                >
                  <span className="obs-date">
                    <b>{date.toFormat('dd')}</b>
                    {date.toFormat('LLL')}
                  </span>
                  <span>
                    <strong>
                      {event.title} · {date.toFormat('HH:mm · yyyy')}
                    </strong>
                    <small>{event.detail}</small>
                    <small>{event.conditions}</small>
                  </span>
                  <span>
                    En {remaining >= day ? Math.floor(remaining / day) + ' d ' : ''}
                    {duration(remaining % day)}
                  </span>
                  <ChevronRight size={16} />
                </button>
              )
            })}
      {!!events && events.length > 6 && (
        <button className="link" onClick={() => expand(!more)}>
          {more ? 'Mostrar menos' : 'Más fenómenos'}
        </button>
      )}
    </section>
  )
}
