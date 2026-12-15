import React, { useEffect, useRef, useState } from 'react'
import { IANAZone } from 'luxon'
import { MapPin, ChevronDown, LocateFixed, Star, X } from 'lucide-react'
import { get, set } from 'idb-keyval'
import { motion } from 'motion/react'
import { country } from '../../../blocks'
import { cities, locate, geocode, type Place } from '../../services/geocodingService'
import { local, useSky } from '../../store/observatoryStore'
function Places({ choose, close }: { choose: (place: Place) => void; close: () => void }) {
  const current = useSky((state) => state.place)
  const [text, search] = useState(''),
    [list, show] = useState(cities),
    [error, warn] = useState(''),
    [draft, edit] = useState(current),
    [favorites, save] = useState<Place[]>([])
  const map = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    get<Place[]>('sky:favorites')
      .then((saved) => save(saved ?? []))
      .catch(() => warn('Almacenamiento no disponible'))
    const context = map.current?.getContext('2d')
    if (!context) return
    context.fillStyle = '#a5c6ff'
    for (let row = 0; row < 180; row++)
      for (let col = 0; col < 360; col++)
        if (country(89.5 - row, col - 179.5)) context.fillRect(col * 2, row * 2, 2, 2)
  }, [])
  useEffect(() => {
    if (text.trim().length < 2) {
      show(cities)
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      const result = await geocode(text.trim(), controller.signal)
      if (!controller.signal.aborted) show(result)
    }, 350)
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [text])
  const update = (latitude: number, longitude: number, elevation = 0) => {
    warn('')
    edit(locate({ latitude, longitude, elevation, name: 'Ubicación manual' }))
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!IANAZone.isValidZone(draft.timezone)) return warn('Indica una zona IANA válida.')
    choose(draft)
  }
  const saved = favorites.some(
    (place) => place.latitude === current.latitude && place.longitude === current.longitude,
  )
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="box pad obs-places">
      <div>
        <div className="between">
          <h2>Ubicación</h2>
          <button onClick={close} aria-label="Cerrar ubicación">
            <X />
          </button>
        </div>
        <input
          placeholder="Busca una ciudad…"
          aria-label="Buscar ciudad"
          maxLength={80}
          value={text}
          onChange={(event) => search(event.target.value)}
        />
        <div className="place-options">
          {!list.length && 'Sin resultados o sin conexión'}
          {list.map((place, index) => (
            <button key={index} onClick={() => choose(place)}>
              {place.name}
              {place.country ? ', ' + place.country : ''}
            </button>
          ))}
        </div>
        <button
          className="link"
          onClick={() => {
            if (!navigator.geolocation) return warn('Geolocalización no disponible')
            navigator.geolocation.getCurrentPosition(
              ({ coords }) => update(+coords.latitude.toFixed(5), +coords.longitude.toFixed(5)),
              () => warn('No se obtuvo permiso o ubicación.'),
              { timeout: 10000 },
            )
          }}
        >
          <LocateFixed size={17} />
          Detectar coordenadas
        </button>
        <button
          className="link"
          onClick={() => {
            const next = saved
              ? favorites.filter(
                  (place) => place.latitude !== current.latitude || place.longitude !== current.longitude,
                )
              : [...favorites, current]
            save(next)
            set('sky:favorites', next).catch(() => warn('No se pudieron guardar los favoritos.'))
          }}
        >
          <Star size={17} fill={saved ? 'currentColor' : 'none'} />
          {saved ? 'Quitar de favoritos' : 'Guardar ' + current.name}
        </button>
        <div className="place-options">
          {favorites.map((place, index) => (
            <button key={index} onClick={() => choose(place)}>
              {place.name} · {place.latitude.toFixed(2)}°
            </button>
          ))}
        </div>
        <small>Geocodificación: Open-Meteo · GeoNames</small>
      </div>
      <form onSubmit={submit}>
        <div className="obs-map">
          <canvas
            width={720}
            height={360}
            ref={map}
            aria-label="Mapa de coordenadas"
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect()
              update(
                +(90 - ((event.clientY - rect.top) / rect.height) * 180).toFixed(3),
                +(((event.clientX - rect.left) / rect.width) * 360 - 180).toFixed(3),
              )
            }}
          />
          <MapPin
            size={20}
            fill="#ffce48"
            style={{ left: `${(draft.longitude + 180) / 3.6}%`, top: `${(90 - draft.latitude) / 1.8}%` }}
          />
        </div>
        <div className="obs-fields">
          {(['latitude', 'longitude', 'elevation'] as const).map((key, index) => (
            <label key={key}>
              {['Latitud', 'Longitud', 'Altitud (m)'][index]}
              <input
                type="number"
                step="any"
                required
                min={[-90, -180, -500][index]}
                max={[90, 180, 10000][index]}
                value={Number.isFinite(draft[key]) ? draft[key] : ''}
                onChange={(event) => {
                  const next = { ...draft, [key]: event.target.valueAsNumber }
                  if (key !== 'elevation' && Math.abs(next.latitude) <= 90 && Math.abs(next.longitude) <= 180)
                    update(next.latitude, next.longitude, next.elevation)
                  else edit(next)
                }}
              />
            </label>
          ))}
        </div>
        <label>
          Zona IANA · revisa la detección automática
          <input
            required
            value={draft.timezone}
            onChange={(event) => edit({ ...draft, timezone: event.target.value })}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="obs-primary">Aplicar ubicación</button>
      </form>
    </motion.div>
  )
}
export function Location({ choose }: { choose: (place: Place) => void }) {
  const { place, ms } = useSky(),
    [open, toggle] = useState(false)
  const now = local(ms, place)
  return (
    <>
      <div className="obs-location">
        <button onClick={() => toggle(!open)}>
          <MapPin size={18} />
          {place.name}
          <ChevronDown size={15} />
        </button>
        <small>
          {place.latitude.toFixed(2)}°, {place.longitude.toFixed(2)}° · {place.elevation} m
        </small>
        <span className="spacer" />
        <b>{now.toFormat('dd LLL yyyy · HH:mm:ss')}</b>
        <small>
          {place.timezone} · {now.toUTC().toFormat('dd LLL HH:mm')} UTC
        </small>
      </div>
      {open && (
        <Places
          choose={(place) => {
            choose(place)
            toggle(false)
          }}
          close={() => toggle(false)}
        />
      )}
    </>
  )
}
