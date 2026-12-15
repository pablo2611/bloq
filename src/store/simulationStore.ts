export const day = 86400000
export const start = Date.UTC(1900, 0, 1),
  end = Date.UTC(2101, 0, 1) - 1000
export class SimulationClock {
  private anchor = performance.now()
  private instant = Date.now()
  rate = 1
  read(now = performance.now()) {
    return Math.max(start, Math.min(end, Math.round(this.instant + (now - this.anchor) * this.rate)))
  }
  set(rate: number, instant?: number, now = performance.now()) {
    this.instant = instant ?? this.read(now)
    this.anchor = now
    this.rate = rate
  }
}
