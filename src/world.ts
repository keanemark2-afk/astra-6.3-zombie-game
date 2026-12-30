import { Police } from './police'
import { Neighbours } from './people'
import { CINEMA, MOTEL, Flow, type Layout } from './arena'
import {
  boundary,
  countyCars,
  countyPlans,
  divide,
  halfRoute,
  opposite,
  prize,
  turnAround,
  type CountyPlan,
} from './county'
import { stockCases } from './loot'
import { guestDoors } from './motel'
import { Car, Drift, type Make } from './driving'
import { Traffic } from './traffic'
import { Career, bay } from './career'
import type { Contract, Result } from './jobs'
import { dist, type Pt } from './math'
import { exitZ, mileage } from './highway'
import { WEST } from './west'

function region(layout: Layout, plan: CountyPlan, cars: Car[], rand: () => number) {
  const panels = layout.multi ? guestDoors() : []
  const arena = { ...layout, ...layout.collision(panels, cars, plan) }
  const caches = stockCases(layout.sites, rand)
  for (const stop of plan.sites)
    caches.push({
      ...prize(stop),
      label: stop.name,
      stop: stop.id,
      guest: false,
      yaw: stop.side > 0 ? Math.PI : 0,
      contents: 'ammo',
      credits: 35,
    })
  return {
    layout,
    arena,
    neighbours: new Neighbours(arena, plan),
    panels,
    caches,
    plan,
    gates: new Set<number>(),
    relays: [0, 0, 0, 0],
    vaultTime: 0,
    flow: new Flow(0.405, layout, cars),
    bigFlow: new Flow(0.57, layout, cars),
  }
}

export class World {
  readonly police = new Police()
  readonly traffic = new Traffic()
  readonly drift = new Drift()
  readonly colliders: Car[] = []
  job?: Contract
  result?: Result
  garagePin = false
  order?: Make
  income?: { text: string; until: number; amount: number }
  readonly regions
  readonly cars: Car[]
  readonly looted = new Set<number>()
  readonly visited = new Set<string>()
  readonly encounters = new Map<string, number>()
  readonly navigation = new CountyPaths()
  readonly policePaths = new CountyPaths()
  pin?: number
  index: number
  constructor(
    start: Layout,
    rand: () => number,
    readonly career: Career,
  ) {
    this.index = Number(start === CINEMA)
    this.cars = [MOTEL, CINEMA].flatMap((layout, i) => {
      const cars = layout.fleet()
      if (layout !== start) {
        // Leave the arrival lane open. The other starter is in the first turnout.
        Object.assign(cars[0], { x: WEST.edge - 69, z: exitZ + 22 })
      } else {
        const { x, z, yaw } = cars[0]
        cars[0] = Car.create(career.active, x, z, yaw).tuneUp(career.tune(career.active)!)
      }
      cars.push(...countyCars(countyPlans[i]))
      if (layout !== start) cars.forEach(turnAround)
      return cars
    })
    this.cars.forEach((c, i) => {
      c.paintSeed = c.personal ? 0 : i
    })
    this.refresh()
    this.regions = [
      region(MOTEL, countyPlans[0], this.colliders, rand),
      region(CINEMA, countyPlans[1], this.colliders, rand),
    ]
    this.visited.add(start.name)
    this.encounters.set(start.name, 0)
  }
  refresh() {
    this.colliders.length = 0
    this.colliders.push(...this.cars, ...this.traffic.nearby)
    for (const unit of this.police.units) this.colliders.push(unit.car)
    if (this.job?.kind === 'race') for (const r of this.job.rivals) this.colliders.push(r.car)
  }
  get here() {
    return this.regions[this.index]
  }
  get there() {
    return this.regions[1 - this.index]
  }
  cross() {
    for (const c of this.cars) {
      turnAround(c)
      if (c.recoil) {
        c.recoil.x *= -1
        c.recoil.z *= -1
      }
    }
    this.police.cross()
    this.index = 1 - this.index
    this.traffic.nearby.length = 0
    if (this.job?.kind === 'race') this.job.place(this.index)
    this.refresh()
    this.here.flow.refresh()
    this.here.bigFlow.refresh()
    this.navigation.reset()
    this.policePaths.reset()
  }
  // The atlas keeps Sunset at the left even when the local frame changes.
  distance(p: Pt) {
    const d = Math.min(halfRoute, mileage(p.x))
    return this.index ? 2 * halfRoute - d : d
  }
  destinations() {
    return this.regions
      .flatMap((r, i) =>
        r.plan.sites.map((s) => ({
          ...s,
          ...(i === this.index ? {} : opposite(s)),
          distance: this.distanceFor(i, s.x),
        })),
      )
      .sort((a, b) => a.distance - b.distance)
  }
  private distanceFor(i: number, x: number) {
    return i ? 2 * halfRoute - mileage(x) : mileage(x)
  }
  get waypoint() {
    if (this.job?.kind === 'delivery') {
      const q = this.job.target
      return this.job.region === this.index ? q : { ...opposite(q), name: q.name }
    }
    if (this.garagePin) return bay
    if (this.pin === undefined) return
    const here = this.here.plan.sites.find((s) => s.id === this.pin)
    if (here) return { ...prize(here), name: here.name }
    const there = this.there.plan.sites.find((s) => s.id === this.pin)!
    return { ...opposite(prize(there)), name: there.name }
  }
  closest(p: Pt) {
    return this.here.plan.sites.find((s) => dist(p, s) < 53)
  }
}

// Only build a local field when a fence, parked car or shop wall blocks the
// direct line. No giant navigation grid is allocated for the desert.
class CountyPaths {
  private size = 101
  private next = new Int32Array(this.size * this.size)
  private queue = new Int32Array(this.next.length)
  private x = Infinity
  private z = Infinity
  reset() {
    this.x = Infinity
  }
  target(a: Pt, b: Pt, arena: Layout) {
    if (arena.clear(a, b, 0.52)) return b
    const n = this.size,
      h = (n - 1) / 2
    const at = (i: number) => ({ x: this.x + (i % n), z: this.z + Math.floor(i / n) })
    if (Math.abs(this.x + h - b.x) > 1 || Math.abs(this.z + h - b.z) > 1) {
      this.x = Math.round(b.x) - h
      this.z = Math.round(b.z) - h
      this.next.fill(-1)
      const center = h * n + h
      this.queue[0] = center
      this.next[center] = center
      let end = 1
      for (let j = 0; j < end; j++) {
        const i = this.queue[j],
          p = at(i)
        for (const k of [i - 1, i + 1, i - n, i + n]) {
          if (this.next[k] !== -1 || Math.abs((k % n) - (i % n)) > 1) continue
          const q = at(k)
          if (q.x < divide - 70 || Math.abs(q.z - exitZ) > boundary || !arena.clear(p, q, 0.54)) continue
          this.next[k] = i
          this.queue[end++] = k
        }
      }
    }
    const x = Math.round(a.x - this.x),
      z = Math.round(a.z - this.z)
    if (x < 0 || x >= n || z < 0 || z >= n) return b
    let i = z * n + x
    if (this.next[i] < 0) {
      const adjacent = [i - 1, i + 1, i + n, i - n].find(
        (j) => this.next[j] >= 0 && arena.clear(a, at(j), 0.33),
      )
      if (adjacent === undefined) return b
      i = adjacent
    }
    let aim = at(i)
    for (let j = 0; j < 8; j++) {
      const k = this.next[i]
      if (k === i || !arena.clear(a, at(k), 0.36)) break
      i = k
      aim = at(i)
    }
    return aim
  }
}
