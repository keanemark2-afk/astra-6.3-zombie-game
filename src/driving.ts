import { collide, PanelDamage, type Crash, type ContactTest, type Recoil } from './crash'
import type { Obstacle } from './arena'
import { approach, clamp, type Pt, type Vec } from './math'
import { mileage } from './highway'

import {
  fittedSlots,
  mounts,
  slotBit,
  catalog,
  dimensions,
  newTune,
  stats,
  type Make,
  type Tune,
} from './collection'
export { models, fleetModels, type Make } from './collection'
export const isVehicle = (b: Obstacle): b is Obstacle & { type: Make } => Object.hasOwn(catalog, b.type)
export const gates = [
  { x: -49, z: 27, across: false },
  { x: -66, z: 65, across: true },
  { x: -83, z: 27, across: false },
  { x: -66, z: -11, across: true },
]
export const gateReward = 50

export class Car {
  x: number
  z: number
  yaw: number
  readonly kind: Make
  readonly model: (typeof catalog)[Make]
  tune: Tune = newTune()
  spec: ReturnType<typeof stats>
  personal = false
  paintSeed?: number
  blood = 0
  readonly barrels = Array.from({ length: mounts.length + 1 }, () => ({
    yaw: 0,
    pitch: 0,
    cooldown: 0,
    heat: 0,
    hot: false,
    flash: 0,
  }))
  get turret() {
    return this.barrels[this.tune.mount]
  }
  selectWeapon(slot: number) {
    const list = fittedSlots(this.tune)
    if (!list.length) return false
    const selected =
      slot > 0 ? slot : list[(list.indexOf(this.tune.mount) + (slot < 0 ? -1 : 1) + list.length) % list.length]
    if (!list.includes(selected) || selected === this.tune.mount) return false
    this.tune.mount = selected
    return true
  }
  get armed() {
    return this.tune.setup === 3 || this.tune.mount > 0
  }
  get mountHeight() {
    return (
      this.h +
      (this.kind === 'wagon'
        ? 0.68
        : this.kind === 'cab' || this.kind === 'patrol' || this.kind === 'pickup'
          ? 0.555
          : 0.341)
    )
  }
  readonly damage = new PanelDamage()
  driver = false
  merging = false
  recoil?: Recoil
  scrape = 0
  tuneUp(tune: Tune) {
    this.tune = { ...tune, fitted: tune.fitted | slotBit(tune.mount) }
    this.spec = stats(this.kind, tune)
    this.personal = true
    return this
  }
  static create(type: Make, x = 0, z = 0, yaw = 0) {
    const [w, d, h] = dimensions(type)
    const c = new Car({ type, x, z, w, d, h, turn: 0 })
    c.yaw = yaw
    return c
  }
  readonly w: number
  readonly l: number
  readonly h: number
  air = 0
  neonKit = false
  occupied = false
  speed = 0
  slip = 0
  steer = 0
  spin = 0
  roll = 0
  pitch = 0
  skid = 0
  braking = false
  impact = 0
  boost = 1
  boosting = false
  load = 0
  shift = 0
  private spent = false
  // Reference speed for the power curve and camera. It's not a governor.
  get topSpeed() {
    const highway = clamp(mileage(this.x) / 42, 0, 1)
    return this.spec.speed * (1.16 + highway * 0.74) * (1 - this.damage.wear * 0.139)
  }
  throttle(dt: number, power: number, request: boolean) {
    this.shift = Math.max(0, this.shift - dt)
    if (!request || this.boost >= 0.6) this.spent = false
    this.boosting = request && !this.spent && power > 0 && this.speed > 2 && this.boost > 0
    this.boost = clamp(
      this.boost + dt * (this.boosting ? -0.275 / this.spec.duration : 0.092 * this.spec.recharge),
      0,
      1,
    )
    if (!this.boost) this.spent = true
    this.load = approach(this.load, Math.abs(power), power ? 10 : 6, dt)
  }
  constructor(b: Pick<Obstacle, 'x' | 'z' | 'w' | 'd' | 'h' | 'turn'> & { type: Make }) {
    this.x = b.x
    this.z = b.z
    this.yaw = (b.turn * Math.PI) / 2
    this.w = (b.turn % 2 ? b.d : b.w) / 2
    this.l = (b.turn % 2 ? b.w : b.d) / 2
    this.h = b.h
    this.kind = b.type
    this.model = catalog[b.type]
    this.spec = stats(this.kind, this.tune)
  }
  get gear() {
    return this.speed < -0.25
      ? -1
      : Math.min(6, 1 + Math.floor(Math.max(0, this.speed) / (0.36 * this.spec.speed)))
  }
  get revs() {
    return this.gear < 0
      ? -this.speed / 9
      : clamp((this.speed / this.spec.speed + (this.gear - 1) * 0.27) / ((this.gear - 1) * 0.63 + 0.41), 0, 1)
  }
  // Local X points right and the nose is at negative Z, just like the player.
  local(p: Pt) {
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw),
      x = p.x - this.x,
      z = p.z - this.z
    return { x: x * c - z * s, z: x * s + z * c }
  }
  point(x: number, z: number) {
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw)
    return { x: this.x + x * c + z * s, z: this.z + z * c - x * s }
  }
  distance(p: Pt) {
    const { x, z } = this.local(p)
    return Math.hypot(Math.max(0, Math.abs(x) - this.w), Math.max(0, Math.abs(z) - this.l))
  }
  separate(p: Pt, r: number) {
    if (Math.abs(p.x - this.x) > 4 || Math.abs(p.z - this.z) > 4 || (p.y ?? 0) > 0.1 || (p.y ?? 0) < -0.1)
      return
    let { x, z } = this.local(p)
    const dx = x - clamp(x, -this.w, this.w),
      dz = z - clamp(z, -this.l, this.l),
      sq = dx * dx + dz * dz
    if (sq >= r * r) return
    if (sq) {
      const k = r / Math.sqrt(sq) - 1
      x += dx * k
      z += dz * k
    } else if (this.w - Math.abs(x) < this.l - Math.abs(z)) x = Math.sign(x || 1) * (this.w + r)
    else z = Math.sign(z || 1) * (this.l + r)
    Object.assign(p, this.point(x, z))
  }
  trace(o: Vec, d: Vec, max: number, pad: number, walking: boolean) {
    const a = this.local(o),
      c = Math.cos(this.yaw),
      s = Math.sin(this.yaw)
    let t = 0,
      far = max,
      axis = -1
    const slab = (start: number, dir: number, lo: number, hi: number, i: number) => {
      if (Math.abs(dir) < 1e-9) return start >= lo && start <= hi
      const n = ((dir > 0 ? lo : hi) - start) / dir
      if (n >= t) {
        t = n
        axis = i
      }
      far = Math.min(far, ((dir > 0 ? hi : lo) - start) / dir)
      return t <= far
    }
    const side = Math.abs(c) > 0.707 ? 0 : 2
    if (
      slab(a.x, d.x * c - d.z * s, -this.w - pad, this.w + pad, side) &&
      slab(a.z, d.x * s + d.z * c, -this.l - pad, this.l + pad, 2 - side) &&
      slab(o.y, d.y, walking ? 0 : -pad, this.h + (walking ? 0 : pad), 1)
    ) {
      const face = axis < 0 ? side : axis
      // Preserve the actual normal of a parked car for ricochets at oblique angles.
      const normal = face === 1 ? undefined : face === side ? { x: c, z: -s } : { x: s, z: c }
      return { t, axis: face, normal }
    }
  }
  park() {
    this.air = 0
    this.recoil = undefined
    this.damage.spin = 0
    this.merging = false
    this.occupied = this.braking = false
    this.boosting = false
    this.load = this.shift = 0
    this.speed = this.slip = this.steer = this.roll = this.pitch = this.skid = this.impact = 0
  }
}

// Minimum translation along a separating axis between two oriented footprints.
export function overlap(a: Car, b: Pt, w: number, l: number, yaw = 0) {
  const x = a.x - b.x,
    z = a.z - b.z
  if (Math.abs(x) > w + 3.2 || Math.abs(z) > l + 3.2) {
    if (!yaw || Math.abs(x) > 6 || Math.abs(z) > 6) return
  }
  const c = Math.cos(a.yaw),
    s = Math.sin(a.yaw),
    u = Math.cos(yaw),
    v = Math.sin(yaw)
  const dot = Math.abs(c * u + s * v),
    cross = Math.abs(c * v - s * u)
  let depth = Infinity,
    nx = 0,
    nz = 0
  const axis = (dx: number, dz: number, span: number) => {
    const proj = dx * x + dz * z
    const d = span - Math.abs(proj)
    if (d <= 0) return false
    if (d < depth) {
      depth = d
      nx = dx * Math.sign(proj || 1)
      nz = dz * Math.sign(proj || 1)
    }
    return true
  }
  if (
    axis(u, -v, w + a.w * dot + a.l * cross) &&
    axis(v, u, l + a.l * dot + a.w * cross) &&
    axis(c, -s, a.w + w * dot + l * cross) &&
    axis(s, c, a.l + w * cross + l * dot)
  )
    return { depth, nx, nz }
}
// As air resistance rises, each additional km/h takes longer. Continue
// delivering positive torque across the rated speed, including after boost.
export function pull(ratio: number) {
  if (ratio <= 1) return 1 - 0.66 * ratio * ratio
  const over = ratio - 1
  return 0.34 / (1 + (1.32 / 0.34) * over + 110 * over * over)
}

export function drive(
  car: Car,
  dt: number,
  throttle: number,
  steering: number,
  brake: boolean,
  contact: ContactTest,
  boost = false,
  onPavement = true,
  betweenSteps?: (car: Car) => void,
) {
  // At racing speeds sample the whole trip, so a fast build can't skip
  // thin walls, other cars or zombies between two simulation ticks.
  const travel = (Math.hypot(car.speed, car.slip) + car.spec.thrust * 2.56 * dt) * dt
  const steps = Math.max(1, Math.min(64, Math.ceil(travel / 1.25)))
  let hit: Crash | undefined
  for (let i = 0; i < steps; i++) {
    const impact = driveStep(car, dt / steps, throttle, steering, brake, contact, boost, !onPavement)
    if (impact && (!hit || hit.scrape)) hit = impact
    if (i + 1 < steps) betweenSteps?.(car)
  }
  return hit
}

// Only the steering rack returns to neutral. A coasting car keeps its heading.
function steeringAngle(car: Car, dt: number, input: number, brake: boolean, loose = false) {
  const model = car.spec,
    speed = Math.abs(car.speed),
    aero = Math.max(0, speed - 54)
  car.steer = approach(car.steer, clamp(input, -1, 1), (input ? 10 : 15) + aero * 0.19, dt)
  if (Math.abs(car.steer) < 0.0001) car.steer = 0
  const turn =
    ((1 + Math.min(0.36, aero * 0.012)) *
      -car.steer *
      clamp(car.speed * 0.39, -model.turn, model.turn) *
      (brake ? 1.52 : 1)) /
    (1 + speed * 0.026 + Math.max(0, speed - 24) * 0.03)
  const angle = (turn + car.damage.spin) * dt
  // Preserve lateral momentum as the chassis turns. Pulling the handbrake breaks rear grip.
  car.slip = approach(
    car.slip + angle * car.speed,
    0,
    (brake && speed > 4 ? 2.5 : (11 + speed * 0.09 + aero * 0.55) * model.grip * (loose ? 0.52 : 1)) *
      (car.tune.setup === 2 ? (brake ? 0.55 : 0.63) : 1),
    dt,
  )
  car.skid = clamp((Math.abs(car.slip) - 1.05) * 0.7 + (brake && speed > 4 ? 0.7 : 0), 0, 1)
  car.roll = approach(car.roll, -turn * car.speed * 0.003, 7, dt)
  return angle
}

function driveStep(
  car: Car,
  dt: number,
  throttle: number,
  steering: number,
  brake: boolean,
  contact: ContactTest,
  boost: boolean,
  loose: boolean,
) {
  const model = car.spec,
    prev = car.speed,
    gear = car.gear
  throttle = clamp(throttle, -1, 1)
  const speed = Math.abs(prev)
  const braking = throttle * prev < 0
  car.braking = brake || braking
  car.throttle(dt, car.braking ? 0 : throttle, boost)
  if (car.braking || !throttle) {
    const hardStop = 0.027 * Math.max(0, speed * speed - 16 * 16)
    const decel = car.braking
      ? ((brake ? 18 + speed * 0.21 : 22 + speed * 0.24) + hardStop) * model.braking * (loose ? 0.66 : 1)
      : 1.8 + speed * 0.147
    car.speed = Math.sign(prev) * Math.max(0, speed - decel * dt)
  } else {
    const torque = (car.boosting ? 2.04 * (1 + 0.025 * (car.tune.jet - 10)) : 1.14) * (car.shift > 0 ? 0.59 : 1)
    const reference = throttle > 0 ? car.topSpeed * (car.boosting ? 1.28 + (car.tune.jet - 10) * 0.012 : 1) : 9
    const change = dt * model.thrust * torque * throttle * pull(speed / reference)
    car.speed = throttle > 0 ? prev + change : Math.max(-9, prev + change)
  }
  if (loose) car.speed *= Math.exp(-dt * (0.24 + speed * 0.009))
  car.pitch = approach(car.pitch, clamp((car.speed - prev) / dt, -18, 18) * 0.0022, 8, dt)
  const hit = steerAndMove(car, dt, steering, brake, contact, loose)
  if (car.gear > gear && gear > 0) car.shift = 0.115 / model.shiftRate
  return hit
}

export function steerAndMove(
  car: Car,
  dt: number,
  steering: number,
  brake: boolean,
  contact: ContactTest,
  loose = false,
) {
  car.impact = Math.max(0, car.impact - dt)
  car.scrape = Math.max(0, car.scrape - dt)
  car.damage.update(dt)
  const prev = car.speed
  const angle = steeringAngle(car, dt, steering, brake, loose)
  const before = { x: car.x, z: car.z, yaw: car.yaw }
  car.yaw += angle
  const c = Math.cos(car.yaw),
    s = Math.sin(car.yaw)
  let vx = -s * car.speed + c * car.slip,
    vz = -c * car.speed - s * car.slip
  let impact: Crash | undefined
  car.x += vx * dt
  car.z += vz * dt
  for (let i = 0; i < 5; i++) {
    const hit = contact(car)
    if (!hit) break
    const { depth, nx, nz } = hit
    car.x += nx * (depth + 0.0001)
    car.z += nz * (depth + 0.0001)
    const response = collide(car, vx, vz, hit, !car.impact && !impact)
    vx = response.vx
    vz = response.vz
    if (response.crash && (!response.crash.scrape || !car.scrape)) impact = response.crash
    if (i === 4) {
      Object.assign(car, before)
      vx = vz = 0
    }
  }
  car.speed = -vx * s - vz * c
  const limitSlip = (impact && !impact.scrape) || car.impact ? 14 : 6
  car.slip = clamp(vx * c - vz * s, -limitSlip, limitSlip)
  car.spin -= (car.speed * dt) / 0.365
  if (impact?.scrape) car.scrape = 0.094
  else if (impact) {
    car.impact = 0.34
    car.pitch = -Math.sign(prev) * 0.06
  }
  return impact
}

// Count real lateral travel, not time spent holding the handbrake.
// A slide pays once, after the tyres regain grip with the car moving.
export class Drift {
  private meters = 0
  private settled = 0
  get amount() {
    return this.meters < 1 ? 0 : Math.min(60, Math.floor(5 + 3 * this.meters))
  }
  reset() {
    this.meters = this.settled = 0
  }
  tick(dt: number, car: Car | undefined, handbrake: boolean) {
    if (!car || car.speed < 5 || car.impact || car.scrape || car.air) {
      this.reset()
      return 0
    }
    const sideways = Math.abs(car.slip)
    if (!this.meters && (!handbrake || Math.abs(car.steer) < 0.19 || car.speed < 10 || sideways < 2.3)) return 0
    if (sideways > 1.65) {
      this.meters += sideways * dt
      this.settled = 0
    } else if (!handbrake) {
      this.settled += dt
      if (this.settled > 0.42) {
        const payout = this.amount
        this.reset()
        return payout
      }
    }
    return 0
  }
}
