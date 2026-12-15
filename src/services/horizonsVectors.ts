import { AstroTime } from 'astronomy-engine'
import table from '../data/vectors.json'
import { fromEQJ } from '../utils/coordinateTransforms'

const start = 2458849.5 - 2451545,
  step = 20
export function interpolate(id: string, time: AstroTime) {
  const rows = table[id as keyof typeof table]
  const offset = (time.tt - start) / step
  if (!rows || offset < 0 || offset > rows.length - 1) return null
  const index = Math.min(Math.floor(offset), rows.length - 2)
  const fraction = offset - index
  const left = rows[index],
    right = rows[index + 1]
  function component(axis: number) {
    const slope = right[axis] - left[axis],
      begin = step * left[axis + 3],
      end = step * right[axis + 3]
    const quadratic = 3 * slope - 2 * begin - end,
      cubic = begin + end - 2 * slope
    return [
      left[axis] + fraction * (begin + fraction * (quadratic + fraction * cubic)),
      (begin + fraction * (2 * quadratic + 3 * fraction * cubic)) / step,
    ]
  }
  const [x, y, z] = [0, 1, 2].map(component)
  const vector = (index: number) => fromEQJ({ x: x[index], y: y[index], z: z[index], t: time })
  return { position: vector(0), velocity: vector(1) }
}
