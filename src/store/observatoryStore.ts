import { create } from 'zustand'
import { MoonPhase, SearchMoonPhase } from 'astronomy-engine'
import { DateTime } from 'luxon'
import { cities, type Place } from '../services/geocodingService'
export const modes = ['Sol', 'Luna', 'Tierra', 'Órbita', 'Horizonte'] as const
export type Mode = (typeof modes)[number]
export const local = (ms: number, place: Place) =>
  DateTime.fromMillis(ms, { zone: place.timezone, locale: 'es' })
type Observatory = {
  tour: null | { leg: number; start: number; end: number; pace: number; duration: number }
  stabilized: boolean
  place: Place
  ms: number
  rate: number
  mode: Mode
  below: boolean
  guide: boolean
  stars: boolean
  clouds: boolean
  paths: boolean
  anchor: number
  base: number
  surfaceBase: number
}
const initial = Date.now()
export const useSky = create<Observatory>(() => ({
  tour: null,
  stabilized: false,
  place: cities[1],
  ms: initial,
  base: initial,
  surfaceBase: initial,
  anchor: performance.now(),
  rate: 1,
  mode: 'Sol',
  below: false,
  guide: false,
  stars: true,
  clouds: true,
  paths: true,
}))
export const patch = useSky.setState
export function play(rate: number, instant?: number) {
  const anchor = performance.now()
  const ms = instant ?? simulationTime(anchor)
  if (!Number.isFinite(ms)) return
  const year = local(ms, useSky.getState().place).year
  if (year < 1900 || year > 2100) {
    patch({ rate: 0, tour: null })
    return
  }
  const surfaceBase = instant ?? surfaceTime(ms)
  patch({
    ms,
    rate,
    anchor,
    base: ms,
    surfaceBase,
    tour: null,
    stabilized: instant === undefined && useSky.getState().stabilized,
  })
}
export function seek(ms: number) {
  play(0, ms)
}
export function simulationTime(now = performance.now()) {
  const { anchor, base, rate, ms, tour } = useSky.getState()
  if (tour) return Math.min(tour.end, Math.round(base + Math.max(0, now - anchor) * rate))
  return rate ? Math.round(base + (now - anchor) * rate) : ms
}
export function surfaceTime(ms: number) {
  const { surfaceBase, base, rate } = useSky.getState()
  return surfaceBase + (ms - base) / Math.max(1, Math.abs(rate))
}
export const itinerary = ['Sol', 'Tierra', 'Luna', 'Órbita'] as const
export function explore(pace: number, leg = 0, start = simulationTime()) {
  if (leg >= itinerary.length) {
    seek(start)
    return
  }
  const date = new Date(start)
  const end =
    leg === 2
      ? SearchMoonPhase(MoonPhase(date), new Date(start + 25 * 86400000), 8)!.date.getTime()
      : start + [5, 1, 0, 27.32166][leg] * 86400000
  const duration = [7000, 9000, 17000, 12000][leg] / pace
  const surfaceBase = surfaceTime(start)
  patch({
    tour: { leg, start, end, pace, duration },
    stabilized: true,
    mode: itinerary[leg],
    anchor: performance.now() + 1450,
    base: start,
    ms: start,
    surfaceBase,
    rate: (end - start) / duration,
  })
}
export function changePace(pace: number) {
  const { tour, rate, anchor } = useSky.getState()
  if (!tour) return
  const ms = simulationTime()
  patch({
    tour: { ...tour, pace, duration: (tour.duration * tour.pace) / pace },
    ms,
    base: ms,
    surfaceBase: surfaceTime(ms),
    anchor: Math.max(anchor, performance.now()),
    rate: (rate * pace) / tour.pace,
  })
}
export function tick() {
  const { rate, place, tour } = useSky.getState()
  if (!rate) return
  const ms = simulationTime()
  const year = local(ms, place).year
  if (year < 1900 || year > 2100) return patch({ rate: 0, tour: null })
  if (tour && ms >= tour.end) return explore(tour.pace, tour.leg + 1, tour.end)
  patch({ ms })
}
