import { isExotic, makes, newTune, paintOptions, showroom, upgrades, type Make, type Tune } from './collection'
import { startingCredits } from './shop'
import { exitZ } from './highway'
import type { Pt } from './math'

export const bay = { x: -66, z: exitZ, name: 'Car shop' }
export const inBay = (p: Pt) => Math.abs(p.x - bay.x) < 7.65 && Math.abs(p.z - bay.z) < 3.19 && !(p.y ?? 0)
export const garageKey = 'deadShift.motorClub.1'
const valid = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max
type Save = {
  credits: number
  active: Make
  cars: Partial<Record<Make, Tune>>
  records: number[]
  jobs: number
}
export class Career {
  private data: Save = {
    credits: startingCredits,
    active: 'car',
    cars: { car: newTune() },
    records: [0, 0, 0],
    jobs: 0,
  }
  private dirty = false
  saved = true
  constructor(raw?: string | null) {
    if (!raw) return
    try {
      const input = JSON.parse(raw)
      if (valid(input?.credits, Number.MAX_SAFE_INTEGER)) this.data.credits = input.credits
      if (valid(input?.jobs, Number.MAX_SAFE_INTEGER)) this.data.jobs = input.jobs
      for (const id of makes) {
        const build = input?.cars?.[id]
        if (!build || typeof build !== 'object') continue
        const tune = newTune()
        for (const { id: k } of upgrades) if (valid(build[k], 3)) tune[k] = build[k]
        if (valid(build.paint, paintOptions.length - 1)) tune.paint = build.paint
        this.data.cars[id] = tune
      }
      if (makes.includes(input?.active) && this.owns(input.active)) this.data.active = input.active
      for (let i = 0; i < this.data.records.length; i++) {
        const best = input?.records?.[i]
        if (Number.isFinite(best) && best > 0 && best < 1000) this.data.records[i] = best
      }
    } catch {
      /* Ignore corrupt browser data. */
    }
  }
  static load() {
    try {
      return new Career(localStorage.getItem(garageKey))
    } catch {
      const c = new Career()
      c.saved = false
      return c
    }
  }
  save() {
    if (!this.dirty) return
    this.dirty = false
    try {
      localStorage.setItem(garageKey, JSON.stringify(this.data))
      this.saved = true
    } catch {
      this.saved = false
    }
  }
  get credits() {
    return this.data.credits
  }
  set credits(n: number) {
    if (valid(n, Number.MAX_SAFE_INTEGER)) {
      this.data.credits = n
      this.dirty = true
    }
  }
  get active() {
    return this.data.active
  }
  get owned() {
    return makes.filter((id) => this.owns(id))
  }
  get jobs() {
    return this.data.jobs
  }
  record(index: number) {
    return this.data.records[index] ?? 0
  }
  complete(payout: number, race?: number, seconds?: number) {
    this.credits += payout
    this.data.jobs++
    if (race !== undefined && seconds && (!this.record(race) || seconds < this.record(race))) {
      this.data.records[race] = seconds
      return true
    }
    return false
  }
  tune(id: Make) {
    return this.data.cars[id]
  }
  owns(id: Make) {
    return !!this.tune(id)
  }
  select(id: Make) {
    if (!this.owns(id)) return false
    this.data.active = id
    this.dirty = true
    return true
  }
  // An ambient car can be collected by physically bringing it to either bay.
  claim(id: Make) {
    if (!isExotic(id)) this.data.cars[id] ??= newTune()
    return this.select(id)
  }
  buy(id: Make) {
    if (!isExotic(id) || this.owns(id) || this.credits < showroom[id].price) return false
    this.credits -= showroom[id].price
    this.data.cars[id] = newTune()
    return this.select(id)
  }
  cost(id: Make, i: number) {
    const part = upgrades[i],
      t = this.tune(id)
    if (!part || !t || t[part.id] === 3) return 0
    return part.base * (1 + t[part.id])
  }
  upgrade(id: Make, i: number) {
    const price = this.cost(id, i)
    if (!price || this.credits < price) return false
    this.credits -= price
    this.tune(id)![upgrades[i].id]++
    return true
  }
  respray(id: Make, paint: number) {
    const t = this.tune(id)
    if (!t || !valid(paint, paintOptions.length - 1)) return false
    t.paint = paint
    this.dirty = true
    return true
  }
}
