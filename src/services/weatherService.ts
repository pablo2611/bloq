import { get, set } from 'idb-keyval'
import { useEffect, useState } from 'react'
import type { Place } from './geocodingService'
const fields = [
  'cloud_cover',
  'cloud_cover_low',
  'cloud_cover_mid',
  'cloud_cover_high',
  'visibility',
  'relative_humidity_2m',
  'temperature_2m',
  'precipitation',
] as const
type Hourly = Record<(typeof fields)[number] | 'time', (number | null)[]>
type Forecast = { hourly: Hourly; fetched: number; key: string }
export function useForecast(place: Place, ms: number) {
  const key = `obs:forecast:${place.latitude}:${place.longitude}`
  const [forecast, update] = useState<Forecast>()
  useEffect(() => {
    const controller = new AbortController()
    async function refresh() {
      const cached = await get<Forecast>(key).catch(() => null)
      if (controller.signal.aborted) return
      if (cached) {
        update(cached)
        if (Date.now() - cached.fetched < 3600000) return
      }
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&hourly=${fields.join(',')}&timeformat=unixtime&past_days=1&forecast_days=7`
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) return
        const { hourly } = await response.json()
        if (!hourly?.time?.length) return
        const value = { hourly, fetched: Date.now(), key }
        update(value)
        await set(key, value)
      } catch {}
    }
    refresh()
    const timer = setInterval(refresh, 3600000)
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [key])
  if (forecast?.key !== key) return null
  const index = forecast.hourly.time.indexOf(Math.floor(ms / 3600000) * 3600)
  if (index < 0) return null
  const metrics = Object.fromEntries(
    fields.map((field) => [field, forecast.hourly[field]?.[index] ?? null]),
  ) as Record<(typeof fields)[number], number | null>
  const { cloud_cover: cloud, visibility, relative_humidity_2m: humidity, precipitation: rain } = metrics
  const score =
    cloud === null || visibility === null || humidity === null || rain === null
      ? null
      : Math.round(
          (100 - cloud) * 0.55 +
            Math.min(1, visibility / 20000) * 25 +
            (100 - humidity) * 0.1 +
            10 * Math.max(0, 1 - rain),
        )
  return { ...metrics, score, fetched: forecast.fetched }
}
