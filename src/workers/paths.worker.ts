import { civilDay } from '../services/astronomyService'
import type { Place } from '../services/geocodingService'

self.onmessage = ({ data }: { data: { start: number; place: Place } }) => {
  self.postMessage(civilDay(data.start, data.place))
}
