import express from 'express'

const SOURCES = {
  coins: ['https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&sparkline=true', 60],
  rates: ['https://api.frankfurter.app/latest', 3600],
  fear: ['https://api.alternative.me/fng/', 1800],
  quakes: ['https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson', 300],
}
const coordinate = (value, limit) => typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)) && Math.abs(Number(value)) <= limit
export function sourceFor(name, query = {}) {
  if (Object.hasOwn(SOURCES, name)) return SOURCES[name]
  if (name === 'weather' && coordinate(query.lat, 90) && coordinate(query.lon, 180)) return [
    `https://api.open-meteo.com/v1/forecast?latitude=${Number(query.lat)}&longitude=${Number(query.lon)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=5`, 600]
  if (name === 'cities' && typeof query.city === 'string' && query.city.trim().length >= 2 && query.city.length <= 80) return [
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.city.trim())}&count=6&language=es`, 3600]
  return null
}
export function createApp({ fetchSource = globalThis.fetch, now = Date.now } = {}) {
  const app = express()
  app.disable('x-powered-by')
  const cache = new Map(), pending = new Map()
  async function load(url, seconds) {
    const previous = cache.get(url)
    if (previous && now() - previous.time < seconds * 1000) return previous
    if (pending.has(url)) return pending.get(url)
    const task = fetchSource(url, { signal: AbortSignal.timeout(10000) })
      .then(async response => {
        if (!response.ok) throw Error('Source unavailable')
        const data = await response.json()
        if (url === SOURCES.coins[0] && (!Array.isArray(data) || !data.length)) throw Error('No market data')
        const entry = { data, time: now() }
        cache.set(url, entry)
        if (cache.size > 300) cache.delete(cache.keys().next().value)
        return entry
      })
      .catch(() => previous && now() - previous.time <= 86400000 ? { ...previous, stale: true } : null)
      .finally(() => pending.delete(url))
    pending.set(url, task)
    return task
  }
  app.get('/api/:name', async (req, res) => {
    const config = sourceFor(req.params.name, req.query)
    if (!config) return res.status(400).json({ error: 'Consulta no válida' })
    const result = await load(...config)
    res.set('Cache-Control', 'no-store')
    return res.status(result ? 200 : 503).json(result)
  })
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error)
    res.status(503).json({ error: 'Fuente temporalmente no disponible' })
  })
  return app
}
export default createApp()
