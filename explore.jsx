import React, { useEffect, useState } from 'react'
import { SceneButton } from './animations.jsx'
import seismicFault from './studio/seismic-fault.webp'
const Globe = React.lazy(() => import('./Globe'))
const Observatory = React.lazy(() => import('./Horizon'))
import { ArrowUpRight, ChevronDown } from 'lucide-react'
const colors = {
  home: '#2765f7',
  favorites: '#f3a412',
  coins: '#fa8c17',
  rates: '#17af80',
  weather: '#2a9deb',
  clock: '#665ade',
  quakes: '#ec5937',
  tools: '#fa5163',
  atlas: '#1c96e2',
  air: '#f5a008',
  space: '#8650df',
  settings: '#697a98',
}
export function Tile({ name, Icon }) {
  return (
    <span aria-hidden="true" className="tile" style={{ '--plastic': colors[name] || '#3876f8' }}>
      <Icon size={16} />
    </span>
  )
}
export const collection = ['atlas', 'space', 'air', 'quakes', 'weather']
export const setImage = (name) => name === 'quakes' ? seismicFault : `/${name}.webp`
export function Preparing({ name }) {
  return (
    <div role="status" className="box preparing">
      <img src={setImage(name)} alt="" />
      <span className="assembly" /> Preparando la escena 3D…
    </div>
  )
}
export function Discover({ navigate, pages, city, count, temperature }) {
  const labels = {
    atlas: 'Países y territorios',
    space: 'Planetas y órbitas',
    air: 'Fases y trayectorias',
    quakes: count == null ? 'Últimas 24 h' : `${count} eventos · 24 h`,
    weather: Number.isFinite(temperature) ? `${city.name} · ${Math.round(temperature)} °C` : city.name,
  }
  return (
    <section className="collection">
      <h2>Explorar el mundo</h2>
      <div className="discover">
        {collection.map((key) => (
          <SceneButton
            key={key}
            src={setImage(key)}
            className={'scene ' + key}
            onClick={() => navigate(key)}
          >
            <div>
              <b>{pages[key][0]}</b>
              <span title={labels[key]}>{labels[key]}</span>
            </div>
            <ArrowUpRight size={16} />
          </SceneButton>
        ))}
      </div>
    </section>
  )
}
const regions = {
  Africa: 'África',
  Americas: 'América',
  Asia: 'Asia',
  Europe: 'Europa',
  Oceania: 'Oceanía',
  Antarctic: 'Antártida',
}
const languages = new Intl.DisplayNames('es', { type: 'language' })
const normalize = (value) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
export function Atlas() {
  const [countries, set] = useState([]),
    [region, filter] = useState(''),
    [query, search] = useState(''),
    [error, fail] = useState(false)
  useEffect(() => {
    fetch('/atlas.json')
      .then((response) => response.json())
      .then(set)
      .catch(() => fail(true))
  }, [])
  const matches = countries.filter(
    (place) =>
      (!region || place.region === region) &&
      normalize(`${place.name} ${place.capital} ${place.code}`).includes(normalize(query.trim())),
  )
  return (
    <>
      <div className="box pad filters">
        <input
          placeholder="Buscar país o capital…"
          value={query}
          onChange={(event) => search(event.target.value)}
        />
        <select value={region} aria-label="Continente" onChange={(event) => filter(event.target.value)}>
          <option value="">Todos los continentes</option>
          {Object.entries(regions).map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
        <small>
          {error ? 'Atlas no disponible' : `${matches.length} resultado${matches.length === 1 ? '' : 's'}`}
        </small>
      </div>
      <React.Suspense fallback={<Preparing name="atlas" />}>
        <Globe places={matches} />
      </React.Suspense>
      <div className="places">
        {matches.map((place) => (
          <details className="box" key={place.code}>
            <summary>
              <img loading="lazy" width="44" height="30" src={`/flags/${place.code}.svg`} alt={place.code} />
              <div>
                <b>{place.name}</b>
                <small>{place.capital || 'Sin capital'}</small>
              </div>
              <ChevronDown size={16} />
            </summary>
            <div className="pad">
              <div className="line">
                Región <b>{regions[place.region]}</b>
              </div>
              <div className="line">
                Superficie <b>{place.area.toLocaleString('es')} km²</b>
              </div>
              <div className="line">
                Moneda <b>{place.currency || '—'}</b>
              </div>
              <p>{place.languages.map((code) => languages.of(code)).join(', ')}</p>
              <a
                href={`https://www.openstreetmap.org/#map=5/${place.latlng.join('/')}`}
                className="link"
                target="_blank"
                rel="noreferrer"
              >
                Ver en el mapa <ArrowUpRight size={16} />
              </a>
            </div>
          </details>
        ))}
      </div>
      <p>
        Datos adaptados de{' '}
        <a className="link" href="https://github.com/mledoze/countries">
          World Countries · ODbL
        </a>
        <a className="link" href="/atlas.json" download>
          Descargar datos del atlas
        </a>
      </p>
    </>
  )
}
const Solar = React.lazy(() => import('./Solar.tsx'))
export function Space() {
  return (
    <React.Suspense fallback={<Preparing name="space" />}>
      <Solar />
    </React.Suspense>
  )
}
export function Sky(props) {
  return (
    <React.Suspense fallback={<Preparing name="air" />}>
      <Observatory {...props} />
    </React.Suspense>
  )
}
