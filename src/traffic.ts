import { coast, rejoin, type Crash, type ContactTest } from './crash'
import { Car, overlap, type Make } from './driving'
import { lane, exitZ } from './highway'
import { bypass, crossStreets } from './county'
import type { Police } from './police'
import { WEST } from './west'
import { clamp, mod, rng, type Pt } from './math'

// Each town has two closed, opposite-direction traffic loops. Drivers
// turn onto the side roads to return, leaving the centre lanes for passing.
const mix: Make[] = [
  'car',
  'wagon',
  'cab',
  'gtr',
  'pickup',
  'rally',
  'van',
  'car',
  'hellcat',
  'cab',
  'car',
  'porsche',
]
function route(side: number) {
  const first = crossStreets[0],
    last = crossStreets.at(-1)!,
    r = 8
  const points: Pt[] = []
  const add = (d: number, dy: number) => {
    const x = WEST.edge - d
    points.push({ x, z: dy === 0 ? lane(x) + side * 6.24 : exitZ + side * dy })
  }
  function corner(x: number, y: number, quarter: number) {
    for (let i = 0; i < 13; i++) {
      const a = ((quarter - 1 + i / 13) * Math.PI) / 2
      add(x + Math.cos(a) * r, y + Math.sin(a) * r)
    }
  }
  for (let i = first + r; i < last - r; i++) add(i, 0)
  corner(last - r, 6.24 + r, 0)
  for (let i = 14.24; i < bypass - r; i++) add(last, i)
  corner(last - r, bypass - r, 1)
  for (let i = last - r; i > first + r; i--) add(i, bypass)
  corner(first + r, bypass - r, 2)
  for (let i = bypass - r; i > 14.24; i--) add(first, i)
  corner(first + r, 6.24 + r, 3)
  if (side === 1) points.reverse()
  return points.map((p, i) => {
    const a = points[mod(i - 2, points.length)],
      b = points[(i + 2) % points.length]
    const yaw = Math.atan2(a.x - b.x, a.z - b.z)
    const d = WEST.edge - p.x
    const limit = clamp((Math.min(last - d, d - first) - r) * 0.45 + 8, 8, 25)
    return { ...p, yaw, limit }
  })
}
function circuit() {
  const points: Pt[] = []
  const r = 12
  for (const [x, z, quarter] of [
    [-61, 1, 0],
    [-61, 53, 1],
    [-71, 53, 2],
    [-71, 1, 3],
  ]) {
    for (let j = 0; j < 19; j++) {
      const a = ((quarter - 1 + j / 19) * Math.PI) / 2
      points.push({ x: x + r * Math.cos(a), z: z + r * Math.sin(a) })
    }
    const a = (quarter * Math.PI) / 2
    for (let j = 0; j < (quarter % 2 ? 10 : 52); j++)
      points.push({ x: x + r * Math.cos(a) - j * Math.sin(a), z: z + r * Math.sin(a) + j * Math.cos(a) })
  }
  return points.map((p, i) => {
    const a = points[mod(i - 1, points.length)],
      b = points[(i + 1) % points.length]
    return { ...p, yaw: Math.atan2(a.x - b.x, a.z - b.z), limit: p.z > 2 && p.z < 52 ? 11 : 8.7 }
  })
}
const roads = [route(-1), route(1), circuit()]
function convoy(index: number) {
  const urban = index % 3 === 2
  const path = roads[index % 3],
    count = urban ? 4 : 46
  const gen = rng(9845 + 187 * index)
  const drivers = Array.from({ length: count }, (_, i) => {
    const car = Car.create(mix[(index * 2 + i) % mix.length])
    car.driver = true
    // Give each car a stable, unique fleet paint ID, even after a takeover.
    car.paintSeed = 96 + 48 * index + i
    const target = urban ? 10.5 : 17 + gen() * 4
    car.speed = target
    return {
      car,
      target,
      position: ((i + gen() * 0.61) * path.length) / count,
      close: false,
      wait: 0,
      shift: 0,
    }
  })
  return { path, drivers, urban }
}
export class Traffic {
  private loops = Array.from({ length: 6 }, (_, i) => convoy(i))
  readonly nearby: Car[] = []
  take(car: Car) {
    const visible = this.nearby.indexOf(car)
    if (visible < 0 || !car.driver || car.recoil) return false
    for (const { drivers } of this.loops) {
      const at = drivers.findIndex((d) => d.car === car)
      if (at < 0) continue
      drivers.splice(at, 1)
      this.nearby.splice(visible, 1)
      car.driver = car.merging = car.braking = false
      car.steer = 0
      return true
    }
    return false
  }
  tick(
    dt: number,
    index: number,
    p: Pt,
    vehicle: Car | undefined,
    parked: Car[],
    contact: ContactTest = () => undefined,
    emit?: (hit: Crash) => void,
    police?: Police,
  ) {
    this.nearby.length = 0
    let passed = false
    for (const { drivers, path, urban } of this.loops.slice(index * 3, index * 3 + 3)) {
      const count = drivers.length
      if (urban && p.x < WEST.edge - 210) continue
      for (const [i, driver] of drivers.entries()) {
        const { car, position, target } = driver
        if (car.recoil) {
          if (coast(car, dt, contact, emit)) {
            let nearest = Infinity
            for (let j = -48; j <= 48; j++) {
              const q = mod(Math.round(position) + j, path.length),
                p = path[q]
              const d = (p.x - car.x) ** 2 + (p.z - car.z) ** 2
              if (d < nearest) {
                nearest = d
                driver.position = q
              }
            }
            car.merging = true
          }
          driver.close = false
          driver.wait = 6
          this.nearby.push(car)
          continue
        }
        if (car.damage.time < 1) car.damage.update(dt)
        const k = Math.floor(position),
          a = path[k],
          b = path[(k + 1) % path.length],
          t = position - k
        const dx = Math.abs(a.x - p.x)
        const gap = count === 1 ? path.length : mod(drivers[(i + 1) % count].position - position, path.length)
        const nominal = path.length / count
        // Spread back out after slow turns without accelerating into a queue.
        const ahead = target + clamp((gap - nominal) * 0.081, -3, 3)
        let goal = Math.max(
          0,
          Math.min(ahead, path[(k + (urban ? 5 : 13)) % path.length].limit, (gap - 6.8) * 1.16),
        )
        let shift = 0
        if (dx < 215) {
          const cx = Math.cos(a.yaw),
            sx = Math.sin(a.yaw)
          // Circuit traffic yields at both ends of the drive-through.
          // A driver already in the crossing finishes clearing it.
          if (urban && Math.abs(p.z - exitZ) < 4.8) {
            const stop = (a.z - exitZ) * Math.sign(cx)
            const closing = vehicle ? (p.x - a.x) * Math.sin(vehicle.yaw) * vehicle.speed : 0
            const window = closing > 0 ? Math.max(12, Math.abs(vehicle!.speed) * 2.4) : 8
            if (dx < window && stop > 5.8 && stop < 23) goal = Math.min(goal, Math.max(0, (stop - 8) * 2))
          }
          const test = (q: Pt, width: number, parked: boolean) => {
            const f = -(q.x - a.x) * sx - (q.z - a.z) * cx
            const lateral = (q.x - a.x) * cx - (q.z - a.z) * sx
            if (f < -5 || f > (urban ? 13 : 32) || Math.abs(lateral) > width) return
            // Ease around a stopped car instead of leaving a permanent jam.
            if (parked && a.limit > 12) {
              const outside = Math.sign((a.z - lane(a.x)) * sx)
              shift = (Math.abs(a.z - exitZ) > 70 ? -Math.sign(lateral || 1) : outside) * 3.35
            }
            if (Math.abs(lateral - driver.shift) < width && f >= -1) goal = Math.min(goal, (f - 6.4) * 1.25)
          }
          for (const q of parked) if (!q.occupied && Math.abs(q.x - a.x) < 34) test(q, 2.5, true)
          // Leave the passing lane clear as a siren approaches from behind.
          if (police)
            for (const u of police.units) {
              const q = u.car
              if (Math.abs(q.x - a.x) > 37 || Math.abs(q.z - a.z) > 37) continue
              test(q, 2.55, Math.abs(q.speed) < 1)
              const behind = (q.x - a.x) * sx + (q.z - a.z) * cx
              if (!police.level || behind < 0 || behind > 32 || Math.cos(q.yaw - a.yaw) < 0.62 || q.speed < 6)
                continue
              if (Math.abs((q.x - a.x) * cx - (q.z - a.z) * sx) > 5.6) continue
              goal = Math.min(goal, 6.4)
              if (!urban && a.limit > 12 && Math.abs(a.z - exitZ) < 48 && !shift)
                shift = -Math.sign((a.z - lane(a.x)) * sx) * 0.82
            }
          if (dx < 34) {
            test(p, vehicle ? 2.48 : 1.77, !!vehicle && Math.abs(vehicle.speed) < 1)
            // Give a pedestrian by the lane time to step clear of the doors.
            if (!vehicle && !p.y && Math.abs((p.x - a.x) * cx - (p.z - a.z) * sx) < 3.4) {
              const forward = -(p.x - a.x) * sx - (p.z - a.z) * cx
              if (forward > -3 && forward < 19) goal = Math.min(goal, 4.5)
            }
          }
          driver.shift += (shift - driver.shift) * Math.min(dt * 4.8, 1)
          rejoin(
            car,
            {
              x: a.x + (b.x - a.x) * t + cx * driver.shift,
              z: a.z + (b.z - a.z) * t - sx * driver.shift,
              yaw: a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * t,
            },
            dt,
          )
          car.steer = clamp(Math.sin(path[(k + 4) % path.length].yaw - a.yaw) * -1.7, -1, 1)
          car.braking = goal < car.speed - 1
          car.spin -= (car.speed * dt) / 0.365
          this.nearby.push(car)
          // A clean pass rewards a narrow gap once, never lingering next to a car.
          driver.wait = Math.max(0, driver.wait - dt)
          if (!urban && dx < 6 && vehicle && vehicle.speed > 19 && !vehicle.impact && !driver.wait) {
            const local = vehicle.local(car)
            if (
              Math.abs(local.z) < 1.3 &&
              Math.abs(local.x) < vehicle.w + car.w + 1.43 &&
              !overlap(vehicle, car, car.w, car.l, car.yaw)
            )
              driver.close = true
            if (driver.close && local.z > 3.5) {
              passed = true
              driver.wait = 8
              driver.close = false
            }
          } else driver.close = false
        }
        if (car.merging) goal = Math.min(4, goal)
        car.speed = Math.max(0, car.speed + clamp(goal - car.speed, -dt * 24, dt * 5))
        driver.position = mod(position + car.speed * dt, path.length)
      }
      drivers.sort((a, b) => a.position - b.position)
    }
    return passed
  }
}
