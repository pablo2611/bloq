import tzlookup from 'tz-lookup'
import { IANAZone } from 'luxon'
import { get, set } from 'idb-keyval'

export type City = {
  name: string
  latitude: number
  longitude: number
  elevation?: number
  timezone?: string
  country?: string
}
export function locate(city: City) {
  const zone =
    city.timezone && IANAZone.isValidZone(city.timezone)
      ? city.timezone
      : tzlookup(city.latitude, city.longitude)
  return { ...city, elevation: city.elevation ?? 0, timezone: IANAZone.isValidZone(zone) ? zone : 'UTC' }
}
export type Place = ReturnType<typeof locate>
export const cities = [
  locate({ name: 'Panamá', latitude: 8.98, longitude: -79.52 }),
  locate({ name: 'Madrid', latitude: 40.42, longitude: -3.7 }),
  locate({ name: 'Tokio', latitude: 35.68, longitude: 139.69 }),
  locate({ name: 'Sídney', latitude: -33.87, longitude: 151.21 }),
  locate({ name: 'Longyearbyen', latitude: 78.22, longitude: 15.65, timezone: 'Arctic/Longyearbyen' }),
]
export async function geocode(text: string, signal: AbortSignal) {
  const normalized = (term: string) =>
    term
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
  const key = 'observatory:city:' + normalized(text)
  const local = cities.filter((place) => normalized(place.name).includes(normalized(text)))
  const cached = await get<Place[]>(key).catch(() => null)
  if (cached) return cached
  try {
    const response = await fetch('/api/cities?city=' + encodeURIComponent(text), { signal })
    if (!response.ok) throw Error()
    const places: Place[] = ((await response.json()).data.results ?? []).map(locate)
    if (places.length) {
      set(key, places).catch(() => {})
      return places
    }
  } catch {}
  return local
}
