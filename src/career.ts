import {
  setups,
  ratios,
  adjusters,
  mounts,
  slotBit,
  hasMount,
  fittedSlots,
  type Part,
  isExotic,
  makes,
  newTune,
  paintOptions,
  showroom,
  upgrades,
  type Make,
  type Tune,
} from './collection'
import { missions, missionKey, type Challenge } from './challenges'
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
  track: Partial<Record<Make, number[]>>
  unlocked: Partial<Record<Make, Partial<Record<Part, number>>>>
  challenges: Record<string, number>
  records: number[]
  jobs: number
}
export class Career {
  private data: Save = {
    credits: startingCredits,
    active: 'car',
    cars: { car: newTune() },
    unlocked: {},
    track: {},
    challenges: {},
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
        const unlocked: Partial<Record<Part, number>> = {}
        for (const { id: k } of upgrades) {
          if (valid(build[k], Number.MAX_SAFE_INTEGER)) tune[k] = build[k]
          // A pre-workshop save owns all levels up to the installed kit.
          const paid = input.unlocked?.[id]?.[k]
          if (valid(paid, Number.MAX_SAFE_INTEGER) && paid > tune[k]) unlocked[k] = paid
        }
        this.data.unlocked[id] = unlocked
        for (const { id: k } of adjusters) if (valid(build[k], 20)) tune[k] = build[k]
        for (const { id: k } of mounts) if (valid(build[k], Number.MAX_SAFE_INTEGER)) tune[k] = build[k]
        if (valid(build.mount, mounts.length) && build.mount && tune[mounts[build.mount - 1].id])
          tune.mount = build.mount
        // A legacy save may own several guns but have just one installed.
        tune.fitted = slotBit(tune.mount)
        if (valid(build.fitted, (1 << mounts.length) - 1))
          for (const [i, w] of mounts.entries()) {
            if (tune[w.id] && build.fitted & slotBit(i + 1)) tune.fitted |= slotBit(i + 1)
          }
        if (!tune.mount) tune.mount = fittedSlots(tune)[0] ?? 0
        const old = input.track?.[id]
        if (Array.isArray(old))
          this.data.track[id] = Array.from({ length: 6 }, (_, i) =>
            Number.isFinite(old[i]) && old[i] > 0 ? old[i] : 0,
          )
        if (valid(build.ratio, ratios.length - 1)) tune.ratio = build.ratio
        if (valid(build.setup, setups.length - 1)) tune.setup = build.setup
        if (valid(build.paint, paintOptions.length - 1)) tune.paint = build.paint
        this.data.cars[id] = tune
      }
      if (makes.includes(input?.active) && this.owns(input.active)) this.data.active = input.active
      // Older saves do not have challenge scores. Only read known course IDs.
      for (const mission of missions)
        for (const cinema of [false, true]) {
          const key = missionKey(mission.id, cinema)
          const best = input?.challenges?.[key]
          if (valid(best, Number.MAX_SAFE_INTEGER)) this.data.challenges[key] = best
        }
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
  bestRun(key: string) {
    return this.data.challenges[key] ?? 0
  }
  // A single wallet write commits the record and its one-time prize.
  // Revisiting the results screen or reloading must not pay it twice.
  finishRun(run: Challenge, score: number) {
    if (run.settled || !valid(score, Number.MAX_SAFE_INTEGER) || !score) return false
    run.settled = true
    const last = this.bestRun(run.key)
    if (score <= last) return false
    if (!last) {
      run.bonus = run.spec.prize
      this.credits += run.bonus
    }
    run.best = this.data.challenges[run.key] = score
    this.dirty = true
    return true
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
  level(id: Make, part: Part) {
    return Math.max(this.tune(id)?.[part] ?? 0, this.data.unlocked[id]?.[part] ?? 0)
  }
  cost(id: Make, i: number) {
    const part = upgrades[i]
    if (!part || !this.owns(id)) return 0
    return part.base * (1 + this.level(id, part.id))
  }
  fit(id: Make, i: number, level: number) {
    const t = this.tune(id),
      part = upgrades[i]?.id
    if (!t || !part || !valid(level, this.level(id, part))) return false
    const rack = (this.data.unlocked[id] ??= {})
    rack[part] = this.level(id, part)
    t[part] = level
    this.dirty = true
    return true
  }
  personalBest(id: Make, i: number) {
    return this.data.track[id]?.[i] ?? 0
  }
  saveBest(id: Make, i: number, value: number) {
    const prev = this.personalBest(id, i)
    if (
      !this.owns(id) ||
      !valid(i, 5) ||
      !Number.isFinite(value) ||
      value <= 0 ||
      (prev && (i === 2 ? value <= prev : value >= prev))
    )
      return false
    ;(this.data.track[id] ??= [0, 0, 0, 0, 0, 0])[i] = value
    this.dirty = true
    return true
  }
  adjust(id: Make, index: number, step: number) {
    const t = this.tune(id)
    if (!t) return false
    if (index === -1) for (const knob of adjusters) t[knob.id] = 10
    else {
      const key = adjusters[index]?.id
      if (!key || !valid(t[key] + step, 20)) return false
      t[key] += step
    }
    this.dirty = true
    return true
  }
  mount(id: Make, index: number, upgrade = false) {
    const t = this.tune(id),
      w = mounts[index - 1]
    if (!t || !valid(index, mounts.length)) return false
    if (index && (upgrade || !t[w.id])) {
      const price = w.base * (t[w.id] + 1)
      if (this.credits < price) return false
      this.credits -= price
      t[w.id]++
    }
    t.fitted = index ? t.fitted | slotBit(index) : 0
    t.mount = index
    this.dirty = true
    return true
  }
  detach(id: Make, slot: number) {
    const t = this.tune(id)
    if (!t || !valid(slot, mounts.length) || !hasMount(t, slot)) return false
    t.fitted &= ~slotBit(slot)
    if (slot === t.mount) t.mount = fittedSlots(t)[0] ?? 0
    this.dirty = true
    return true
  }
  setRatio(id: Make, index: number) {
    const t = this.tune(id)
    if (!t || !valid(index, ratios.length - 1)) return false
    t.ratio = index
    this.dirty = true
    return true
  }
  upgrade(id: Make, i: number) {
    const price = this.cost(id, i)
    if (!price || this.credits < price) return false
    this.credits -= price
    const key = upgrades[i].id
    this.tune(id)![key] = this.level(id, key) + 1
    return true
  }
  configure(id: Make, index: number) {
    const tune = this.tune(id)
    if (!tune || !valid(index, setups.length - 1)) return false
    tune.setup = index
    this.dirty = true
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
