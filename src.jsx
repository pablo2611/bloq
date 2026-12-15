import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { Hero, useTransitions } from './animations.jsx'
import './scenes.css'
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const controlled = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    const build = document.querySelector('meta[name=bloq-build]')?.content
    if (controlled && build && !(await caches.has(`bloq-${build}`))) location.reload()
  })
  navigator.serviceWorker
    .register('/offline.js', { updateViaCache: 'none' })
    .catch(() => console.warn('Caché sin conexión no disponible'))
}
const WeatherModel = React.lazy(() =>
  import('./Diorama').then((module) => ({ default: module.WeatherModel })),
)
const Globe = React.lazy(() => import('./Globe'))
import {
  LayoutDashboard,
  Bitcoin,
  ArrowLeftRight,
  CloudSun,
  Clock3,
  Activity,
  Star,
  Settings,
  Search,
  Dice5,
  Moon,
  Sun,
  Menu,
  X,
  ChevronDown,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  SlidersHorizontal,
  CalendarDays,
  MapPin,
  Wind,
  Droplets,
  Gauge,
  Blocks,
  Orbit,
  Sunrise,
  Check,
  Globe2,
  Info,
  ArrowDownUp,
  CloudRain,
  Snowflake,
  Cloud,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import Tools, { tools } from './tools.jsx'

import { Tile, Discover, Atlas, Space, Sky, Preparing, collection, setImage } from './explore.jsx'
import './bricks.css'
import './studio/theme.css'
const pages = {
  home: ['Panel general', LayoutDashboard],
  favorites: ['Favoritos', Star],
  atlas: ['Atlas mundial', Globe2],
  space: ['Sistema solar', Orbit],
  air: ['Sol y Luna', Sunrise],
  coins: ['Criptomonedas', Bitcoin],
  rates: ['Divisas', ArrowLeftRight],
  weather: ['Clima', CloudSun],
  clock: ['Reloj mundial', Clock3],
  quakes: ['Sismos', Activity],
  tools: ['Herramientas', Blocks],
  settings: ['Configuración', Settings],
}
const sources = {
  coins: 'CoinGecko',
  fear: 'Alternative.me',
  rates: 'Frankfurter · BCE',
  weather: 'Open-Meteo',
  quakes: 'USGS',
}
const sections = {
  explore: 'Explorar el mundo',
  quick: 'Vista rápida',
  market: 'Mercado cripto',
  weather: 'Clima',
  converter: 'Conversor de divisas',
  clock: 'Reloj mundial',
}
const currencies = ['USD', 'EUR', 'MXN', 'GBP', 'BRL', 'JPY', 'CAD', 'CHF', 'AUD', 'INR']
const madrid = { name: 'Madrid', country: 'España', latitude: 40.42, longitude: -3.7 }
const format = (value, digits = 2) =>
  Number(value).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const stamp = (time) => new Date(time).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' })
const match = (text, query) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .includes(
      query
        .trim()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase(),
    )
function stored(key, initial) {
  const [value, set] = useState(() => JSON.parse(localStorage.getItem(key) ?? 'null') ?? initial)
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value))
  }, [key, value])
  return [value, set]
}
function useSource(path, refresh, delay) {
  const [state, set] = useState({})
  useEffect(() => {
    let active = true
    function update() {
      set((old) => ({ ...old, loading: true }))
      fetch('/api/' + path)
        .then((response) => response.json())
        .then((result) => {
          if (!result) throw Error()
          if (active) set({ ...result, path })
        })
        .catch(() => active && set((old) => ({ ...old, loading: false, stale: true })))
    }
    update()
    const timer = setInterval(update, delay * 1000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [path, refresh, delay])
  return state.path === path ? state : { loading: state.loading, stale: state.stale }
}
function Cities({ choose }) {
  const [text, set] = useState(''),
    [results, list] = useState([]),
    [message, notify] = useState('')
  useEffect(() => {
    list([])
    notify('')
    if (text.trim().length < 2) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      notify('Buscando…')
      try {
        const response = await fetch('/api/cities?city=' + encodeURIComponent(text.trim()), {
          signal: controller.signal,
        })
        const { data } = await response.json()
        list(data.results || [])
        notify(data.results?.length ? '' : 'Sin resultados')
      } catch {
        if (!controller.signal.aborted) notify('No se pudo buscar. Prueba de nuevo.')
      }
    }, 350)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [text])
  return (
    <>
      <h2>Cambiar ciudad</h2>
      <input
        autoFocus
        maxLength={80}
        placeholder="Escribe una ciudad…"
        value={text}
        onChange={(event) => set(event.target.value)}
      />
      <p>{message}</p>
      {(text
        ? results
        : [
            madrid,
            { name: 'Ciudad de México', latitude: 19.43, longitude: -99.13, country: 'México' },
            { name: 'Buenos Aires', latitude: -34.6, longitude: -58.38, country: 'Argentina' },
          ]
      ).map((place) => (
        <button key={place.id || place.name} className="result" onClick={() => choose(place)}>
          <MapPin />
          {[place.name, place.admin1, place.country].filter(Boolean).join(', ')}
        </button>
      ))}
    </>
  )
}
function Weather({ data, home, expand }) {
  const { current, daily } = data
  const describe = (code) =>
    code === 0
      ? 'Despejado'
      : code < 3
        ? 'Parcialmente nublado'
        : code === 3
          ? 'Nublado'
          : code < 50
            ? 'Niebla'
            : code < 60
              ? 'Llovizna'
              : code < 70
                ? 'Lluvia'
                : code < 80
                  ? 'Nieve'
                  : code < 85
                    ? 'Chubascos'
                    : code < 90
                      ? 'Nieve'
                      : 'Tormenta'
  const code = current.weather_code
  const [light, setLight] = useState(null)
  useEffect(() => {
    if (!home || code > 2) return
    let valid = true
    import('astronomy-engine')
      .then(({ Observer, Equator, Body, Horizon }) => {
        if (!valid) return
        const place = new Observer(data.latitude, data.longitude, 0)
        const instant = new Date(Date.parse(current.time + 'Z') - data.utc_offset_seconds * 1000)
        const axis = Equator(Body.Sun, instant, place, true, true)
        setLight({ data, day: Horizon(instant, place, axis.ra, axis.dec).altitude >= 0 })
      })
      .catch(() => {})
    return () => {
      valid = false
    }
  }, [home, code, data, current.time])
  const day = light?.data === data ? light.day : undefined
  const model =
    code === 0
      ? day
        ? 'clear'
        : 'night'
      : code < 3
        ? day
          ? 'partly'
          : 'evening'
        : code < 50
          ? 'overcast'
          : describe(code) === 'Nieve'
            ? 'snow'
            : 'rain'
  const icon = (code) =>
    code === 0
      ? Sun
      : code < 3
        ? CloudSun
        : code < 50
          ? Cloud
          : describe(code) === 'Nieve'
            ? Snowflake
            : CloudRain
  return (
    <>
      <div className="sky">
        <div>
          <strong>{Math.round(current.temperature_2m)}°C</strong>
          <div>{describe(current.weather_code)}</div>
        </div>
        {home && code < 3 && day === undefined ? (
          <div className="forecastSet" />
        ) : home ? (
          <img className="forecastSet" loading="lazy" src={`/${model}.webp`} alt="" />
        ) : (
          <React.Suspense fallback={<img className="forecastSet" src="/weather.webp" alt="" />}>
            <WeatherModel data={data} />
          </React.Suspense>
        )}
      </div>
      <div className="conditions">
        <span>
          <Droplets />
          {current.relative_humidity_2m}%
        </span>
        <span>
          <Wind />
          {Math.round(current.wind_speed_10m)} km/h
        </span>
      </div>
      {home ? (
        <button className="forecast" onClick={expand}>
          Ver pronóstico <ArrowRight size={16} />
        </button>
      ) : (
        <div className="pad outlook">
          <h2>Pronóstico de 5 días</h2>
          {daily.time.map((day, index) => {
            const Icon = icon(daily.weather_code[index])
            return (
              <div className="line" key={day}>
                <b>
                  {new Date(day + 'T12:00').toLocaleDateString('es', { weekday: 'short', day: 'numeric' })}
                </b>
                <span className="row">
                  <Tile name={daily.weather_code[index] === 0 ? 'air' : 'weather'} Icon={Icon} />
                  {describe(daily.weather_code[index])}
                </span>
                <span>
                  <span className="muted">{Math.round(daily.temperature_2m_min[index])}°</span> /{' '}
                  {Math.round(daily.temperature_2m_max[index])}°
                </span>
              </div>
            )
          })}
        </div>
      )}
      <small className="foot">Open-Meteo · {current.time.replace('T', ' ')} local</small>
    </>
  )
}
const currencyNames = new Intl.DisplayNames('es', { type: 'currency' })
function Convert({ rates, date, full }) {
  const [from, setFrom] = useState('USD'),
    [to, setTo] = useState('EUR'),
    [amount, set] = useState('100')
  const select = (value, setter) => (
    <select value={value} onChange={(event) => setter(event.target.value)}>
      {Object.keys(rates)
        .sort()
        .map((code) => (
          <option key={code}>{code}</option>
        ))}
    </select>
  )
  return (
    <div className="pad convert">
      <div className="row">
        <input
          aria-label="Importe"
          type="number"
          value={amount}
          onChange={(event) => set(event.target.value)}
        />
        {select(from, setFrom)}
      </div>
      <button
        className="link"
        onClick={() => {
          setFrom(to)
          setTo(from)
        }}
      >
        <ArrowDownUp />
        Intercambiar
      </button>
      <div className="row">
        <strong>{format((amount * rates[to]) / rates[from], 4)}</strong>
        {select(to, setTo)}
      </div>
      <p>
        1 {from} = {format(rates[to] / rates[from], 5)} {to} · Frankfurter · {date}
      </p>
      {full && (
        <div className="exchangeGrid">
          {Object.keys(rates)
            .sort()
            .map((code) => (
              <div key={code} className="line">
                <div>
                  <strong>{code}</strong>
                  <small>{currencyNames.of(code)}</small>
                </div>
                <b>{format((amount * rates[code]) / rates[from], 4)}</b>
              </div>
            ))}
        </div>
      )}
    </div>
  )
}
const cities = new Map([
  ['Europe/Madrid', 'Madrid'],
  ['America/New_York', 'Nueva York'],
  ['Asia/Tokyo', 'Tokio'],
  ['Europe/London', 'Londres'],
  ['America/Mexico_City', 'Ciudad de México'],
  ['America/Bogota', 'Bogotá'],
])
function ClockTile({ time }) {
  const [hours, minutes] = time.split(':').map(Number)
  return (
    <svg className="clockTile" viewBox="0 0 44 44" aria-hidden="true">
      <rect x="6" y="0" width="11" height="6" rx="2" fill="currentColor" />
      <rect x="27" y="0" width="11" height="6" rx="2" fill="currentColor" />
      <rect y="4" width="44" height="40" rx="8" fill="currentColor" />
      <path
        d="M0 34 Q0 40 8 40 H36 Q44 40 44 34 V36 Q44 44 36 44 H8 Q0 44 0 36Z"
        fill="#182556"
        opacity=".3"
      />
      <circle cx="22" cy="22" r="15" fill="white" />
      <path
        d="M22 22V14"
        stroke="#11244c"
        strokeWidth="3"
        strokeLinecap="round"
        transform={`rotate(${30 * hours + minutes / 2} 22 22)`}
      />
      <path
        d="M22 22V11"
        stroke="#11244c"
        strokeWidth="2"
        strokeLinecap="round"
        transform={`rotate(${6 * minutes} 22 22)`}
      />
      <circle cx="22" cy="22" r="2.5" fill="#fa513e" />
    </svg>
  )
}
function Clocks({ home }) {
  const [now, set] = useState(new Date()),
    [text, filter] = useState('')
  useEffect(() => {
    const timer = setInterval(() => set(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  const clocks = React.useMemo(() => {
    const featured = [...cities.keys()]
    const all = home
      ? featured.slice(0, 4)
      : [...new Set(featured.concat(Intl.supportedValuesOf('timeZone')))]
    return all.map((zone) => ({
      zone,
      name: cities.get(zone) || zone.replaceAll('_', ' '),
      formatter: new Intl.DateTimeFormat('es-ES', {
        timeZone: zone,
        timeStyle: home ? 'short' : 'medium',
        hourCycle: 'h23',
      }),
    }))
  }, [home])
  const filtered = React.useMemo(
    () => clocks.filter(({ zone, name }) => match(zone.replaceAll('_', ' ') + name, text)),
    [text, clocks],
  )
  return (
    <div className="pad clocks">
      {!home && (
        <input
          value={text}
          placeholder="Filtrar por ciudad o zona"
          onChange={(event) => filter(event.target.value)}
        />
      )}
      {!filtered.length && <p>No hay zonas horarias que coincidan.</p>}
      <div className={home ? 'compactClocks' : 'clockGrid'}>
        {filtered.map(({ zone, name, formatter }) => {
          const time = formatter.format(now)
          return (
            <div className="line" key={zone}>
              {cities.has(zone) && <ClockTile time={time} />}
              <span>{name}</span>
              <b>{time}</b>
            </div>
          )
        })}
      </div>
    </div>
  )
}
function Quakes({ data, empty }) {
  const [min, set] = useState(2.5)
  if (!data) return empty
  const events = data.features.filter((item) => item.properties.mag >= min)
  return (
    <section className="box pad">
      <h2>Sismos en las últimas 24 horas</h2>
      <p>
        USGS · {stamp(data.metadata.generated)} · {events.length} eventos
      </p>
      <select value={min} onChange={(event) => set(+event.target.value)}>
        {[2.5, 3, 4, 5, 6].map((value) => (
          <option key={value} value={value}>
            Magnitud ≥ {value}
          </option>
        ))}
      </select>
      <React.Suspense fallback={<Preparing name="quakes" />}>
        <Globe events={events} />
      </React.Suspense>
      {events.map(({ id, properties }) => (
        <a className="line" key={id} href={properties.url} target="_blank" rel="noreferrer">
          <b>M{properties.mag}</b>
          <div className="spacer">
            {properties.place}
            <br />
            <small>{stamp(properties.time)}</small>
          </div>
          <ArrowUpRight />
        </a>
      ))}
    </section>
  )
}
function Brick({ color = '#2865ff' }) {
  return (
    <svg width="42" height="44" viewBox="0 0 44 46" fill={color}>
      <path d="M2 14 22 4 42 14V33L22 44 2 33Z" />
      <path d="M22 24 42 14V33L22 44Z" fill="#071569" opacity=".33" />
      <path d="M2 14 22 4 42 14 22 24Z" fill="white" opacity=".28" />
      {[
        [22, 6],
        [12, 11],
        [32, 11],
        [22, 16],
      ].map(([left, top]) => (
        <g key={left + top} transform={`translate(${left} ${top})`}>
          <path d="M-4.5 0V4A4.5 2.5 0 0 0 4.5 4V0" />
          <ellipse rx="4.5" ry="2.5" />
          <ellipse rx="4.5" ry="2.5" fill="white" opacity=".45" />
        </g>
      ))}
    </svg>
  )
}
function Spark({ coin, large = false }) {
  const id = React.useId(),
    values = coin.sparkline_in_7d?.price?.slice(large ? 0 : -24) || []
  if (values.length < 2) return '—'
  const low = Math.min(...values),
    range = Math.max(...values) - low || 1
  const points = values
    .map((price, index) => `${(index * 120) / (values.length - 1)},${33 - (30 * (price - low)) / range}`)
    .join(' ')
  return (
    <svg
      className={'spark ' + (large ? 'large ' : '') + (coin.price_change_percentage_24h < 0 ? 'down' : 'up')}
      viewBox="0 0 120 38"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".19" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon fill={`url(#${id})`} points={`0,38 ${points} 120,38`} />
      <polyline
        points={points}
        stroke="currentColor"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}
function Change({ coin }) {
  const value = coin.price_change_percentage_24h,
    Direction = value < 0 ? ArrowDownRight : ArrowUpRight
  return value == null ? (
    '—'
  ) : (
    <span className={value < 0 ? 'down change' : 'up change'}>
      <Direction size={16} />
      {format(Math.abs(value))}%
    </span>
  )
}
function CoinIcon({ coin }) {
  return (
    <img
      className="coin"
      loading="lazy"
      src={coin.market_cap_rank <= 15 ? `/icons/${coin.id}.png` : coin.image}
      onError={(event) => {
        if (event.target.src !== coin.image) event.target.src = coin.image
      }}
      alt=""
    />
  )
}
function Feeling({ value }) {
  const label =
    value < 25
      ? 'Miedo extremo'
      : value < 45
        ? 'Miedo'
        : value < 55
          ? 'Neutral'
          : value < 75
            ? 'Codicia'
            : 'Codicia extrema'
  return (
    <>
      <div className="row">
        <span className="badge">
          <Gauge size={21} />
        </span>{' '}
        Miedo y codicia
      </div>
      <div className="between">
        <div>
          <strong>
            {value}
            <small> / 100</small>
          </strong>
          <div className="label">{label}</div>
        </div>
        <svg width="91" viewBox="0 0 106 60">
          {['#fa5362', '#ff9646', '#ffce44', '#96d654', '#10ba89'].map((color, index) => (
            <path
              key={color}
              transform={`rotate(${index * 36} 53 53)`}
              d="M9 53 A44 44 0 0 1 16 29"
              fill="none"
              stroke={color}
              strokeWidth="10"
            />
          ))}
          <g transform="translate(53 53)">
            <g transform={`rotate(${value * 1.8})`}>
              <path d="M-34 0 0 -5V5Z" fill="currentColor" />
              <circle r="6" fill="currentColor" />
            </g>
          </g>
        </svg>
      </div>
    </>
  )
}
function App() {
  const transitions = useTransitions()
  const [page, go] = useState('home'),
    [modal, show] = useState(''),
    [drawer, open] = useState(false),
    [query, search] = useState(''),
    [filter, setFilter] = useState(''),
    [refresh, reload] = useState(0),
    [order, sort] = useState(['market_cap_rank', 1])
  const [city, setCity] = stored('city', madrid),
    [currency, setCurrency] = stored('currency', 'USD'),
    [dark, theme] = stored('dark', false),
    [favs, star] = stored('favs', []),
    [hidden, hide] = stored('hidden', []),
    [picks, pick] = stored('picks', ['bitcoin', 'ethereum', 'solana'])
  const feeds = {
    coins: useSource('coins', refresh, 60),
    fear: useSource('fear', refresh, 1800),
    rates: useSource('rates', refresh, 3600),
    weather: useSource(`weather?lat=${city.latitude}&lon=${city.longitude}`, refresh, 600),
    quakes: useSource('quakes', refresh, 300),
  }
  const coins = feeds.coins.data || [],
    fear = feeds.fear.data?.data?.[0]?.value,
    rates = { EUR: 1, ...feeds.rates.data?.rates },
    weather = feeds.weather.data
  const unit = rates[currency] ? currency : 'USD',
    factor = unit === 'USD' ? 1 : rates[unit] / rates.USD
  const price = (value) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: unit,
      maximumFractionDigits: value * factor < 0.01 ? 8 : value * factor < 1 ? 5 : 2,
    }).format(value * factor)
  const current = coins.find((coin) => coin.id === modal) || (typeof modal === 'object' ? modal : null)
  const busy = Object.values(feeds).some((feed) => feed.loading),
    stale = Object.values(feeds).some((feed) => feed.stale)
  const toggle = (list, set, key) =>
    set(list.includes(key) ? list.filter((item) => item !== key) : [...list, key])
  const navigate = (key) => {
    go(key)
    open(false)
    show('')
    setFilter('')
    window.scrollTo(0, 0)
  }
  const lookup = () => {
    search('')
    show('search')
  }
  useEffect(() => {
    function handle(event) {
      if (event.key === 'Escape') {
        show('')
        open(false)
      }
      if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
        event.preventDefault()
        lookup()
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [])
  const home = page === 'home'
  const nav = (key) => {
    const [name, Icon] = pages[key]
    return (
      <button
        key={key}
        aria-current={page === key ? 'page' : undefined}
        className={page === key ? 'active' : ''}
        onClick={() => navigate(key)}
      >
        {page === key && <span aria-hidden="true" className="selection" />}
        <Tile name={key} Icon={Icon} />
        {name}
        {key === 'favorites' && favs.length > 0 && <small>{favs.length}</small>}
      </button>
    )
  }
  const status = (key) => (
    <p className="feedState" role="status">
      {feeds[key].loading && <span className="assembly" />}
      {feeds[key].loading ? 'Consultando…' : 'Sin datos disponibles. '}{' '}
      {!feeds[key].loading && (
        <button className="link" onClick={() => reload(refresh + 1)}>
          Reintentar
        </button>
      )}
    </p>
  )
  const favorite = (coin) => (
    <button
      title="Favorito"
      onClick={(event) => {
        event.stopPropagation()
        toggle(favs, star, coin.id)
      }}
    >
      <Star
        size={18}
        color={favs.includes(coin.id) ? '#ffb320' : '#a1aabc'}
        fill={favs.includes(coin.id) ? '#ffbf30' : 'none'}
      />
    </button>
  )
  const visible = coins
    .filter(
      (coin) =>
        (page !== 'favorites' || favs.includes(coin.id)) && match(coin.name + ' ' + coin.symbol, filter),
    )
    .sort((first, last) => (home ? 0 : (first[order[0]] - last[order[0]]) * order[1]))
    .slice(0, home ? 6 : 100)
  const more = (key) => (
    <button className="link" onClick={() => navigate(key)}>
      Ver todo <ArrowRight size={16} />
    </button>
  )
  const market = (
    <section className="box market">
      <div className="between heading">
        <h2 className="row">
          <Tile name="coins" Icon={pages.coins[1]} />
          {page === 'favorites' ? 'Mis favoritos' : 'Mercado cripto'}
        </h2>
        {home ? (
          more('coins')
        ) : (
          <input
            placeholder="Filtrar monedas…"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        )}
      </div>
      {!coins.length ? (
        status('coins')
      ) : !visible.length ? (
        <div className="emptyShelf">
          <Tile name={page} Icon={page === 'favorites' ? Star : Search} />
          {page === 'favorites' && !favs.length ? (
            <>
              <h2>Tu colección está vacía</h2>
              <p>Marca una estrella para seguir el precio de un activo.</p>
              <button className="primary" onClick={() => navigate('coins')}>
                Explorar criptomonedas <ArrowRight size={16} />
              </button>
            </>
          ) : (
            <>
              <p>No hay activos que coincidan con la búsqueda.</p>
              <button className="link" onClick={() => setFilter('')}>
                Limpiar filtro
              </button>
            </>
          )}
        </div>
      ) : (
        <table>
          <thead>
            <tr>
              {[
                ['Activo', 'market_cap_rank'],
                ['Precio', 'current_price'],
                ['24 h', 'price_change_percentage_24h'],
                ['Tendencia', ''],
              ].map(([title, key]) => (
                <th key={title}>
                  <button disabled={!key} onClick={() => sort([key, order[0] === key ? -order[1] : -1])}>
                    {title}
                    {key && !home && <ArrowDownUp size={12} />}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((coin) => (
              <tr key={coin.id} onClick={() => show(coin)}>
                <td>
                  <div className="row">
                    {favorite(coin)}
                    <CoinIcon coin={coin} />
                    <button>{coin.name}</button>
                    <small>{coin.symbol.toUpperCase()}</small>
                  </div>
                </td>
                <td>{price(coin.current_price)}</td>
                <td>
                  <Change coin={coin} />
                </td>
                <td>
                  <Spark coin={coin} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {coins.length > 0 && (
        <small className="foot">
          CoinGecko · {stamp(coins[0].last_updated)} · {unit}
        </small>
      )}
    </section>
  )
  const climate = (
    <section className={home ? 'box climate' : 'box climate expanded'}>
      <div className="between heading">
        <h2 className="row">
          <Tile name="weather" Icon={pages.weather[1]} />
          Clima
        </h2>
        <button className="location" onClick={() => show('city')}>
          <MapPin size={16} />
          {city.name}
          <ChevronDown size={14} />
        </button>
      </div>
      {weather ? (
        <Weather data={weather} home={home} expand={() => navigate('weather')} />
      ) : (
        status('weather')
      )}
    </section>
  )
  const converter = (
    <section className="box">
      <div className="between heading">
        <h2 className="row">
          <Tile name="rates" Icon={pages.rates[1]} />
          Conversor de divisas
        </h2>
        {home && more('rates')}
      </div>
      {rates.USD ? <Convert rates={rates} date={feeds.rates.data.date} full={!home} /> : status('rates')}
    </section>
  )
  const clocks = (
    <section className="box">
      <div className="between heading">
        <h2 className="row">
          <Tile name="clock" Icon={pages.clock[1]} />
          Reloj mundial
        </h2>
        {home && more('clock')}
      </div>
      <Clocks home={home} />
    </section>
  )
  const quick = (
    <>
      <div className="between quickTitle">
        <h2>Vista rápida</h2>
        <button className="muted" onClick={() => reload(refresh + 1)}>
          <RefreshCw size={15} className={busy ? 'refreshPending' : ''} />{' '}
          {busy ? 'Actualizando' : 'Actualizar'}
        </button>
      </div>
      <div className="quick">
        {picks.map((id, index) => {
          const coin = coins.find((item) => item.id === id)
          return coin ? (
            <button className="box" key={index} onClick={() => show(coin)}>
              <div className="row">
                <CoinIcon coin={coin} />
                {coin.name}
                <small>{coin.symbol.toUpperCase()}</small>
              </div>
              <div className="between">
                <div>
                  <strong>{price(coin.current_price)}</strong>
                  <Change coin={coin} />
                </div>
                <Spark coin={coin} />
              </div>
            </button>
          ) : (
            <div key={index} className="box">
              {coins.length ? 'Activo no disponible' : status('coins')}
            </div>
          )
        })}
        <button className="box" onClick={() => show('fear')}>
          {fear ? (
            <Feeling value={fear} />
          ) : (
            <span>Índice de sentimiento · {feeds.fear.loading ? '…' : 'Sin datos'}</span>
          )}
        </button>
      </div>
    </>
  )
  const config = (
    <>
      <h3>Bloques visibles</h3>
      {Object.entries(sections).map(([key, label]) => (
        <label className="line" key={key}>
          {label}
          <input type="checkbox" checked={!hidden.includes(key)} onChange={() => toggle(hidden, hide, key)} />
        </label>
      ))}
      <h3>Activos de vista rápida</h3>
      {picks.map((id, index) => (
        <select
          key={index}
          value={id}
          onChange={(event) => pick(picks.map((item, pos) => (pos === index ? event.target.value : item)))}
        >
          {coins.map((coin) => (
            <option key={coin.id} value={coin.id}>
              {coin.name}
            </option>
          ))}
        </select>
      ))}
    </>
  )
  const currencyPicker = (
    <label className="select">
      <select aria-label="Moneda" value={currency} onChange={(event) => setCurrency(event.target.value)}>
        {currencies.map((code) => (
          <option key={code}>{code}</option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
  )
  const dashboard = (
    <>
      <Hero>
        <h1>Panel general</h1>
        <span className="row">
          <CalendarDays size={17} />
          {new Date()
            .toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
            .replace(/^./, (letter) => letter.toUpperCase())}
        </span>
        <button className="primary" onClick={() => show('config')}>
          <SlidersHorizontal size={16} />
          Personalizar
        </button>
      </Hero>
      {!hidden.includes('explore') && (
        <Discover
          navigate={navigate}
          pages={pages}
          city={city}
          temperature={feeds.weather.data?.current?.temperature_2m}
          count={feeds.quakes.data?.features.filter((event) => event.properties.mag >= 2.5).length}
        />
      )}
      {!hidden.includes('quick') && quick}
      <div className="columns blocks">
        <div>
          {!hidden.includes('market') && market}
          {!hidden.includes('converter') && converter}
        </div>
        <div>
          {!hidden.includes('weather') && climate}
          {!hidden.includes('clock') && clocks}
        </div>
      </div>
    </>
  )
  const panels = {
    home: dashboard,
    atlas: <Atlas />,
    space: <Space />,
    air: <Sky city={city} change={setCity} />,
    coins: market,
    favorites: market,
    weather: climate,
    rates: converter,
    clock: clocks,
    quakes: <Quakes data={feeds.quakes.data} empty={status('quakes')} />,
    tools: <Tools />,
    settings: (
      <section className="box pad preferences">
        <div className="line">Moneda del mercado{currencyPicker}</div>
        <label className="line">
          Modo oscuro
          <input type="checkbox" checked={dark} onChange={() => theme(!dark)} />
        </label>
        {config}
        <p>Preferencias guardadas en este navegador, sin cuenta.</p>
      </section>
    ),
  }
  const detail = current && (
    <>
      <div className="row">
        <CoinIcon coin={current} />
        <h2>{current.name}</h2>
        {favorite(current)}
      </div>
      <h1>{price(current.current_price)}</h1>
      <Change coin={current} /> · 24 h<Spark coin={current} large />
      <small>Últimos 7 días · CoinGecko · {stamp(current.last_updated)}</small>
      {[
        ['Máximo 24 h', current.high_24h],
        ['Mínimo 24 h', current.low_24h],
        ['Capitalización', current.market_cap],
        ['Volumen 24 h', current.total_volume],
      ].map(([label, value]) => (
        <div className="line" key={label}>
          {label}
          <b>{price(value)}</b>
        </div>
      ))}
    </>
  )
  return (
    <div className={dark ? 'app dark' : 'app'}>
      <AnimatePresence>
        {drawer && <motion.div {...transitions.backdrop} className="overlay" onClick={() => open(false)} />}
      </AnimatePresence>
      <aside className={drawer ? 'opened' : ''}>
        <button className="brand" onClick={() => navigate('home')}>
          <Brick />
          <span>Bloq</span>
        </button>
        <nav>
          {nav('home')}
          {nav('favorites')}
          <h4>Explorar</h4>
          {['atlas', 'space', 'air', 'quakes', 'weather', 'clock', 'coins', 'rates'].map(nav)}
          <h4>Utilidades</h4>
          {nav('tools')}
        </nav>
        <div className="bottom">
          {nav('settings')}
          <button onClick={() => show('sources')}>
            <Tile name="settings" Icon={Info} />
            Fuentes de datos
          </button>
        </div>
      </aside>
      <main>
        <header>
          <button className="mobile" aria-label="Abrir navegación" onClick={() => open(true)}>
            <Menu />
          </button>
          <button className="search" onClick={lookup}>
            <Search size={19} />
            <span>Buscar secciones, herramientas, activos…</span>
            <kbd>⌘ K</kbd>
          </button>
          <div className="spacer" />
          <button className="live" onClick={() => show('sources')}>
            <i />
            {stale ? 'Datos parciales' : busy ? 'Conectando' : 'En línea'}
          </button>
          {currencyPicker}
          <button className="round" title="Cambiar tema" onClick={() => theme(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            className="surprise"
            title="Sorpréndeme"
            onClick={() => {
              const choices = ['atlas', 'air', 'space', 'weather', 'quakes', 'clock', 'tools'].filter(
                (key) => key !== page,
              )
              navigate(choices[Math.floor(Math.random() * choices.length)])
            }}
          >
            <Tile Icon={Dice5} name="tools" />
          </button>
        </header>

        <motion.article key={page} {...transitions.content}>
          {!home && (
            <div className="between pageTitle">
              <h1 className="row">
                {collection.includes(page) ? (
                  <img className="miniSet" src={setImage(page)} alt="" />
                ) : (
                  <Tile name={page} Icon={pages[page][1]} />
                )}
                {pages[page][0]}
              </h1>
              <button className="link" onClick={() => navigate('home')}>
                <ArrowLeft size={15} /> Volver al panel
              </button>
            </div>
          )}
          {stale && (
            <button className="warning" onClick={() => show('sources')}>
              Algunas fuentes no están disponibles o muestran datos guardados. Ver estado
            </button>
          )}
          {panels[page]}
        </motion.article>
      </main>
      <AnimatePresence>
        {modal && (
          <motion.div
            {...transitions.backdrop}
            className="overlay"
            onMouseDown={(event) => event.target === event.currentTarget && show('')}
          >
            <motion.section
              key={current?.id || modal}
              {...transitions.dialog}
              className="dialog box pad"
              role="dialog"
              aria-modal="true"
            >
              <button className="close" aria-label="Cerrar" onClick={() => show('')}>
                <X />
              </button>
              {detail}
              {modal === 'config' && (
                <>
                  <h2>Personalizar panel</h2>
                  {config}
                  <button className="primary" onClick={() => show('')}>
                    <Check />
                    Listo
                  </button>
                </>
              )}
              {modal === 'search' && (
                <>
                  <h2>Búsqueda global</h2>
                  <input
                    autoFocus
                    placeholder="Buscar secciones, herramientas y activos"
                    value={query}
                    onChange={(event) => search(event.target.value)}
                  />
                  {Object.entries(pages)
                    .filter(([key, [name]]) => match(name, query))
                    .map(([key, [name, Icon]]) => (
                      <button className="result" key={key} onClick={() => navigate(key)}>
                        <Tile name={key} Icon={Icon} />
                        {name}
                      </button>
                    ))}
                  {tools
                    .filter(([name]) => match(name, query))
                    .map(([name, Icon]) => (
                      <button className="result" key={name} onClick={() => show('tool:' + name)}>
                        <Tile name="tools" Icon={Icon} />
                        {name}
                      </button>
                    ))}
                  {coins
                    .filter((coin) => match(coin.name + ' ' + coin.symbol, query))
                    .map((coin) => (
                      <button className="result" key={coin.id} onClick={() => show(coin)}>
                        <CoinIcon coin={coin} />
                        {coin.name} · {coin.symbol.toUpperCase()}
                      </button>
                    ))}
                  <p className="empty">No hay coincidencias</p>
                </>
              )}
              {typeof modal === 'string' && modal.startsWith('tool:') && <Tools initial={modal.slice(5)} />}
              {modal === 'city' && (
                <Cities
                  choose={(place) => {
                    setCity(place)
                    show('')
                  }}
                />
              )}
              {modal === 'fear' && (
                <>
                  <h2>Sentimiento cripto</h2>
                  <p>
                    El índice de Alternative.me mide el sentimiento del mercado de Bitcoin, desde miedo
                    extremo (0) hasta codicia extrema (100).
                  </p>
                  {fear && (
                    <>
                      <Feeling value={fear} />
                      <p>{stamp(+feeds.fear.data.data[0].timestamp * 1000)}</p>
                    </>
                  )}
                </>
              )}
              {modal === 'sources' && (
                <>
                  <h2>Fuentes de datos</h2>
                  <p>
                    Última consulta al proveedor. Las cotizaciones son orientativas y pueden tener retrasos.
                  </p>
                  {Object.entries(feeds).map(([key, feed]) => (
                    <div key={key} className="line">
                      {sources[key]}
                      <small>
                        {feed.stale ? 'Sin conexión · ' : ''}
                        {feed.time ? stamp(feed.time) : '—'}
                      </small>
                    </div>
                  ))}
                  <button className="primary" onClick={() => reload(refresh + 1)}>
                    <RefreshCw className={busy ? 'refreshPending' : ''} />
                    Actualizar
                  </button>
                </>
              )}
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
createRoot(document.getElementById('root')).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>,
)
