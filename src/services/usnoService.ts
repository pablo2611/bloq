import { DateTime } from 'luxon'
import data from '../data/usno.json'
import reference from '../data/de440s.json'
import { cities } from './geocodingService'
import { civilDay, snapshot } from './astronomyService'
export function compareObservatory() {
  return data.map(({ date, lat, lon, solar, lunar, offset }, index) => {
    const place = cities.find((city) => city.latitude === lat && city.longitude === lon)!
    const start = DateTime.fromISO(date, { zone: place.timezone })
    const daily = civilDay(start.toMillis(), place)
    const sky = snapshot(start.set({ hour: 12 }).toMillis(), place)
    const error = (rows: typeof solar, phen: string, value: number | null) => {
      const clock = rows.find((row) => row.phen === phen)?.time
      if (!clock) return value === null || phen === 'Upper Transit' ? null : Infinity
      if (value === null) return Infinity
      const [hours, minutes] = clock.split(':').map(Number)
      return (value - start.toMillis()) / 1000 - 3600 * hours - minutes * 60
    }
    return {
      name: place.name,
      date,
      offsetValid: start.offset === offset * 60,
      daylight: daily.daylight,
      differences: [
        error(solar, 'Rise', daily.rise),
        error(solar, 'Set', daily.set),
        error(lunar, 'Rise', daily.moonrise),
        error(lunar, 'Set', daily.moonset),
        error(solar, 'Upper Transit', daily.noon),
        error(solar, 'Begin Civil Twilight', daily.twilight[0][0]),
        error(solar, 'End Civil Twilight', daily.twilight[0][1]),
      ],
      altitudes: [sky.sun.geometric - reference[index][0], sky.moon.geometric - reference[index][1]],
    }
  })
}
