import { SearchGlobalSolarEclipse, SearchLunarEclipse, Seasons } from 'astronomy-engine'
export type EventRow = { title: string; stamp: number }
const labels: Record<string, string> = {
  partial: 'parcial',
  total: 'total',
  annular: 'anular',
  penumbral: 'penumbral',
}
function calculate(year: number) {
  const events: EventRow[] = []
  for (const search of [SearchGlobalSolarEclipse, SearchLunarEclipse]) {
    let cursor = Date.UTC(year, 0, 1) - 86400000
    while (cursor < Date.UTC(year + 1, 0, 1)) {
      const event = search(new Date(cursor)),
        stamp = event.peak.date.getTime()
      events.push({
        title: `Eclipse ${search === SearchLunarEclipse ? 'lunar' : 'solar global'} · ${labels[event.kind] ?? event.kind}`,
        stamp,
      })
      cursor = stamp + 86400000
    }
  }
  const { mar_equinox, jun_solstice, sep_equinox, dec_solstice } = Seasons(year)
  ;[mar_equinox, jun_solstice, sep_equinox, dec_solstice].forEach((date, index) =>
    events.push({ title: index % 2 ? 'Solsticio' : 'Equinoccio', stamp: date.date.getTime() }),
  )
  return events
    .filter((event) => new Date(event.stamp).getUTCFullYear() === year)
    .sort((left, right) => left.stamp - right.stamp)
}
function request<T>(task: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    task.onsuccess = () => resolve(task.result)
    task.onerror = () => reject(task.error)
  })
}
self.onmessage = async ({ data: year }: MessageEvent<number>) => {
  let events: EventRow[] | undefined
  try {
    const open = indexedDB.open('bloq-ephemeris-2.1.19', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('years')
    const db = await request(open)
    events = await request(db.transaction('years').objectStore('years').get(year))
    if (!events) {
      events = calculate(year)
      await request(db.transaction('years', 'readwrite').objectStore('years').put(events, year))
    }
    db.close()
  } catch {
    events ??= calculate(year)
  }
  self.postMessage({ year, events })
}
