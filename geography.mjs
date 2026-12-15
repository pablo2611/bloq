import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { feature } from 'topojson-client'
import countries from 'i18n-iso-countries'
const world = createRequire(import.meta.url)('world-atlas/countries-50m.json')
const rows = Array.from({ length: 720 }, () => [])
for (const place of feature(world, world.objects.countries).features) {
  const code =
    countries.numericToAlpha2(place.id) ||
    { 'N. Cyprus': 'CY', Somaliland: 'SO', Kosovo: 'XK' }[place.properties.name] ||
    '--'
  const polygons =
    place.geometry.type === 'Polygon' ? [place.geometry.coordinates] : place.geometry.coordinates
  for (const polygon of polygons) {
    const crossings = new Map()
    for (const ring of polygon) {
      for (let index = 1; index < ring.length; index++) {
        const [west, south] = ring[index - 1],
          [east, north] = ring[index]
        const start = Math.ceil((90 - Math.max(south, north)) * 4 - 0.5)
        const end = Math.ceil((90 - Math.min(south, north)) * 4 - 0.5)
        for (let row = start; row < end; row++) {
          const latitude = 90 - (row + 0.5) / 4
          const longitude = west + ((east - west) * (latitude - south)) / (north - south)
          if (!crossings.has(row)) crossings.set(row, [])
          crossings.get(row).push(Math.ceil((longitude + 180) * 4 - 0.5))
        }
      }
    }
    for (const [row, values] of crossings) {
      values.sort((first, last) => first - last)
      for (let index = 1; index < values.length; index += 2) {
        if (values[index - 1] < values[index]) rows[row].push([values[index - 1], values[index], code])
      }
    }
  }
}
writeFileSync('land.json', JSON.stringify(rows))
