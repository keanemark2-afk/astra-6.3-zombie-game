import { steerAndMove, type Car } from './driving'
import { lane, mileage, rail } from './highway'
import { approach, clamp, rng, type Pt } from './math'
import { WEST } from './west'

export const neonScore = 25000
export const chargeLimit = 12
export const feverDuration = 5
export const laneOffset = (index: number) => 6 - index * 4
export type Marker = Pt & { kind: 'bolt' | 'clock' | 'wall' | 'ramp'; index: number; passed?: boolean }
type Pack = (pos: Pt, tough: boolean) => void

export class Overdrive {
  seconds = 60
  offset = laneOffset(1)
  get target() {
    return clamp(Math.round((6 - this.offset) / 4), 0, 3)
  }
  markers: Marker[] = []
  charge = 0
  fever = 0
  jumps = 0
  bolts = 0
  wrecks = 0
  chain = 0
  bestChain = 0
  comboTime = 0
  message = ''
  tint = ''
  flash = 0
  private launch = 0
  private next = 53
  private row = 0
  private path = 1
  private random
  constructor(cinema: boolean) {
    // The two courses have repeatable lines, independent of zombie animation RNG.
    this.random = rng(cinema ? 739 : 312)
  }
  get multiplier() {
    return (1 + Math.min(4, Math.floor(this.chain / 5))) * (this.fever ? 2 : 1)
  }
  award(base: number, label: string, tint: string) {
    this.comboTime = 3.5
    this.chain++
    this.bestChain = Math.max(this.bestChain, this.chain)
    if (!this.fever && ++this.charge >= chargeLimit) {
      this.charge = 0
      this.fever = feverDuration
      label = 'OVERDRIVE'
      tint = '#5effec'
    }
    const points = base * this.multiplier
    this.message = label + '  +' + points
    this.tint = tint
    this.flash = 0.78
    return points
  }
  crash() {
    this.chain = this.comboTime = 0
    this.seconds = Math.max(0, this.seconds - 2)
    this.message = 'CRASH   −2 SEC'
    this.tint = '#ff7248'
    this.flash = 0.95
  }
  populate(x: number, spawn: Pack) {
    while (this.next < mileage(x) + 155) {
      const n = this.row++,
        start = this.next
      const point = (index: number, d = 0) => {
        const x = WEST.edge - start - d
        return { x, z: lane(x) + laneOffset(index) }
      }
      const add = (kind: Marker['kind'], index: number, d = 0) =>
        this.markers.push({ ...point(index, d), kind, index })
      // Every new reward line is reachable with one lane change. The first
      // jump demonstrates the mechanics before asking for a steering input.
      if (n >= 2) {
        const step = this.random() < 0.5 ? 1 : -1
        this.path = this.path === 0 ? 1 : this.path === 3 ? 2 : this.path + step
      }
      const track = this.path
      if (n % 6 === 1) {
        add('ramp', track)
        for (let i = 0; i < 4; i++) if (i !== (track + 2) % 4) add('wall', i, 20)
        this.next += 91
        continue
      }
      if (n > 1) {
        const blocked = (track + 1 + Math.floor(this.random() * 3)) % 4
        add('wall', blocked)
        if (n >= 8 && n % 3 !== 0) {
          const adjacent = (blocked + 1) % 4
          add('wall', adjacent === track ? (blocked + 2) % 4 : adjacent)
        }
      }
      if (n % 3 === 2) {
        for (let i = 0; i < 3; i++) {
          const pos = point(track, i * 5)
          pos.z += (i - 1) * 0.55
          spawn(pos, i === 1)
        }
      } else {
        add('bolt', track)
        add(n % 8 === 4 ? 'clock' : 'bolt', track, 9)
        add('bolt', track, 18)
      }
      this.next += Math.max(48, 69 - n * 0.65)
    }
  }
  jump(ramp: Marker) {
    this.launch = ramp.x
    this.jumps++
  }
  // The timed event sets the pace. Steering and impacts use the regular chassis.
  step(car: Car, dt: number, steer: number, brake: boolean, boost: boolean) {
    this.comboTime = Math.max(0, this.comboTime - dt)
    if (!this.comboTime) this.chain = 0
    this.seconds = Math.max(0, this.seconds - dt)
    this.fever = Math.max(0, this.fever - dt)
    this.flash = Math.max(0, this.flash - dt)
    const speed = car.speed,
      gear = car.gear
    car.braking = brake && !this.fever
    if (this.fever) car.boost = 1
    car.throttle(dt, car.braking ? 0 : 1, boost || !!this.fever)
    const top = 37 + Math.min(12, mileage(car.x) / 160)
    car.speed = approach(
      speed,
      car.braking ? 21 : this.fever ? 70 : car.boosting ? top + 12 : top,
      car.boosting ? 2.6 : 1.6,
      dt,
    )
    if (car.gear > gear) car.shift = 0.11
    const impact = steerAndMove(car, dt, steer, false, rail)
    if (impact && !impact.scrape) this.crash()
    if (car.x > WEST.edge) {
      this.seconds = 0
      this.message = 'LEFT THE COURSE'
    }
    this.offset = car.z - lane(car.x)
    // Follow the six-metre ramp, then arc from its lip back to the road.
    const jump = this.launch ? (this.launch - car.x) / 42 : 0
    if (this.launch) {
      car.air = jump < 0 ? Math.max(0, 1 + jump * 7) : Math.max(0, (1 + 12 * jump) * (1 - jump))
      car.pitch = jump < 0 ? 0.17 : 0.19 - 0.4 * jump
    } else {
      car.air = 0
      car.pitch = approach(car.pitch, (car.speed - speed) * 0.05, 11, dt)
    }
    if (jump >= 1) {
      this.launch = 0
      car.pitch = -0.08
      return true
    }
    return false
  }
}
