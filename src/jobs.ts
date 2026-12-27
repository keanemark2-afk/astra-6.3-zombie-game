import { coast, rejoin, type Crash, type ContactTest } from './crash'
import { halfRoute, type Stop, turnAround } from './county'
import { clamp, dist, type Pt } from './math'
import type { Car } from './driving'
import type { Make } from './collection'
import { lane, mileage, slope } from './highway'
import { WEST } from './west'

export const races = [
  {
    name: 'Garage dash',
    title: 'Sprint',
    length: 625,
    limit: 27,
    prize: 160,
    speed: 37,
    accel: 10.4,
    cars: ['rally', 'gtr'],
    gates: [0, -2, 2],
  },
  {
    name: 'Neon slalom',
    title: 'Gate race',
    length: 1270,
    limit: 46,
    prize: 295,
    speed: 47,
    accel: 13.5,
    cars: ['porsche', 'countach'],
    gates: [0, 3, -3, 3, -3, 3, 0],
  },
  {
    name: 'Summit run',
    title: 'Cross-country',
    length: 2870,
    limit: 78,
    prize: 520,
    speed: 58,
    accel: 15,
    cars: ['aventador', 'chiron'],
    gates: [0, -3, 2, 0, 3, -2, 3, -3, 1],
  },
] as const
export const otherJobs = [
  {
    name: 'Express delivery',
    title: 'Courier',
    prize: 220,
    info: 'Drive the parcel to the marked entrance. Stop inside the gold ring before time runs out.',
  },
  {
    name: 'Horde control',
    title: 'Bounty',
    prize: 185,
    info: 'Kill 10 zombies in 90 seconds. Guns, melee, your car and the sonic horn all count.',
  },
] as const
export const jobs = [...races, ...otherJobs]
export const grid = 40
export type Result = { title: string; detail: string; payout: number; time: number }
export type Contract =
  | Race
  | { kind: 'delivery'; target: Pt & { name: string }; region: number; remaining: number; initial: number }
  | { kind: 'hunt'; remaining: number; initial: number; kills: number; nextSpawn: number }

// Progress is measured from the starting town, even after the local frame flips.
export const progress = (p: Pt, home: boolean) => (home ? mileage(p.x) : 2 * halfRoute - mileage(p.x))
export function roadPosition(d: number, offset: number, home: boolean) {
  const sign = home ? 1 : -1
  const x = WEST.edge - (home ? d : 2 * halfRoute - d)
  return { x, z: lane(x) + offset * sign, yaw: (sign * Math.PI) / 2 - Math.atan(slope(x)) }
}

export const deliveryPoint = (s: Stop) => ({ x: s.x, z: s.z - s.side * 14, name: s.name })
export function delivery(
  p: Pt,
  sites: Stop[],
  region: number,
  count: number,
): Extract<Contract, { kind: 'delivery' }> {
  const stops = sites.filter((s) => dist(deliveryPoint(s), p) > 255)
  const target = deliveryPoint(stops[count % stops.length])
  const initial = Math.ceil(dist(target, p) / 28) + 28
  return { kind: 'delivery', target, region, remaining: initial, initial }
}
export class Race {
  kind = 'race' as const
  elapsed = -3
  meters = 0
  rank = 1
  passed = 0
  next = 0
  course: (typeof races)[number]
  rivals: { car: Car; meters: number; offset: number; finish?: number }[]
  gates: { d: number; offset: number }[]
  offroad = 0
  constructor(
    public index: number,
    public region: number,
    makeCar: (id: Make) => Car,
  ) {
    this.course = races[index]
    this.rivals = this.course.cars.map((kind, i) => ({
      car: makeCar(kind),
      meters: 0,
      offset: i ? 3.65 : -3.65,
    }))
    for (const r of this.rivals) r.car.driver = true
    this.gates = this.course.gates.map((offset, i) => ({
      d: (this.course.length * (i + 1)) / (this.course.gates.length + 1),
      offset,
    }))
  }
  get remaining() {
    return this.course.limit - Math.max(0, this.elapsed)
  }
  get target() {
    return this.gates[this.next] ?? { d: this.course.length, offset: 0 }
  }
  get total() {
    return this.course.prize + this.passed * 15
  }
  get required() {
    return this.index === 1 ? 4 : 0
  }
  position(index: number, offset: number, d: number) {
    return roadPosition(grid + d, offset, index === this.region)
  }
  place(index: number) {
    for (const rival of this.rivals) {
      const c = rival.car
      if (c.recoil || c.merging) {
        turnAround(c)
        if (c.recoil) {
          c.recoil.x *= -1
          c.recoil.z *= -1
        }
      } else Object.assign(c, this.position(index, rival.offset, rival.meters))
    }
  }
  tick(
    dt: number,
    car: Car,
    index: number,
    contact: ContactTest = () => undefined,
    emit?: (hit: Crash) => void,
  ) {
    this.elapsed += dt
    if (this.elapsed <= 0) return
    const local = index === this.region
    this.meters = progress(car, local) - grid
    const drift = (car.z - lane(car.x)) * (local ? 1 : -1)
    this.offroad = Math.abs(drift) > 9.85 ? this.offroad + dt : 0
    for (const [i, rival] of this.rivals.entries()) {
      const v = rival.car
      if (v.recoil) {
        if (coast(v, dt, contact, emit)) v.merging = true
        rival.meters = progress(v, local) - grid
        continue
      }
      if (v.damage.time < 1) v.damage.update(dt)
      const top = this.course.speed * (i ? 0.91 : 1) * (1 + 0.045 * Math.sin(this.elapsed * 0.65 + i))
      v.speed = Math.min(top, v.speed + dt * (this.course.accel - i))
      v.spin -= (v.speed * dt) / 0.365
      rival.meters += dt * v.speed
      rejoin(v, this.position(index, rival.offset, rival.meters), dt)
      if (!rival.finish && rival.meters >= this.course.length) rival.finish = this.elapsed
    }
    this.rank = 1 + this.rivals.filter((r) => r.meters > this.meters).length
    if (this.meters >= this.target.d && this.next < this.gates.length) {
      const hit = Math.abs(drift - this.target.offset) < 2.72
      this.next++
      if (hit) {
        this.passed++
        car.boost = clamp(car.boost + 0.38, 0, 1)
      }
      return hit ? 'gate' : 'missed'
    }
    if (
      this.offroad > 1.5 ||
      this.meters < -12 ||
      this.remaining <= 0 ||
      (this.meters >= this.course.length && Math.abs(drift) > 9.15)
    )
      return 'out'
    if (this.meters >= this.course.length) {
      if (this.passed < this.required) return 'gates'
      return 'finish'
    }
  }
  get payout() {
    return Math.round(this.course.prize * [1, 0.55, 0.27][this.rank - 1]) + this.passed * 15
  }
}
