import { AstroTime } from 'astronomy-engine'
import samples from '../data/horizons.json'
import approaches from '../data/approaches.json'
import { AU, fromEQJ } from '../utils/coordinateTransforms'
import { frame } from './astronomyEngine'
import { catalog } from './celestialCatalog'

export function compare(id: string) {
  const rows = samples[id as keyof typeof samples] ?? []
  const index = catalog.findIndex((item) => item.id === id)
  return rows.map(([jd, x, y, z]) => {
    const time = AstroTime.FromTerrestrialTime(jd - 2451545)
    const ref = fromEQJ({ x, y, z, t: time })
    const result = frame(time)[index]
    const angle = Math.atan2(result.clone().cross(ref).length(), result.dot(ref))
    return { jd, km: result.distanceTo(ref) * AU, arcsec: (angle * 180 * 3600) / Math.PI }
  })
}
export function upcoming(time: AstroTime) {
  return approaches
    .filter((row) => +row[1] >= time.tt + 2451545)
    .slice(0, 3)
    .map(([id, jd, au, velocity]) => ({
      id,
      stamp: AstroTime.FromTerrestrialTime(+jd - 2451545).date.getTime(),
      km: +au * AU,
      velocity: +velocity,
    }))
}
