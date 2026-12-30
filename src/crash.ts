import type { Car } from './driving'
import { clamp, type Vec } from './math'

export type Collision = { depth: number; nx: number; nz: number; other?: Car }
export type ContactTest = (car: Car) => Collision | undefined
export type Crash = {
  p: Vec
  normal: { x: number; z: number }
  speed: number
  tangent: number
  metal: boolean
  scrape: boolean
  side: number
  remote?: boolean
  landing?: boolean
}
export type Recoil = {
  x: number
  z: number
  spin: number
  left: number
  flight?: { elapsed: number; duration: number; direction: number }
}
export class PanelDamage {
  front = 0
  rear = 0
  left = 0
  right = 0
  wear = 0
  // Rotation and suspension impulses decay independently of panel damage.
  spin = 0
  pitch = 0
  bank = 0
  shock = 0
  time = 5
  get jolt() {
    return this.shock * Math.exp(-this.time * 6)
  }
  get bounce() {
    return this.jolt * 0.41 * Math.abs(Math.sin(this.time * 12))
  }
  get tilt() {
    return this.jolt * this.pitch * Math.cos(this.time * 15)
  }
  get roll() {
    return this.jolt * this.bank * Math.cos(this.time * 13)
  }
  get condition() {
    return Math.round(100 * (1 - this.wear))
  }
  reset() {
    Object.assign(this, new PanelDamage())
  }
  update(dt: number) {
    this.time += dt
    this.spin *= Math.exp(-4.2 * dt)
    if (Math.abs(this.spin) < 0.002) this.spin = 0
  }
  dent(car: Car, p: Vec, nx: number, nz: number, impulse: number, closing: number) {
    const local = car.local(p)
    const f = clamp(-local.z / car.l, -1, 1),
      s = clamp(local.x / car.w, -1, 1)
    const mass = car.spec.mass
    const change = impulse / mass
    const damage = clamp(((change - 3.4) * 0.016) / (1 + 0.29 * car.tune.armor), 0, 1)
    const fx = f * f,
      sz = s * s
    const sideCar = s > 0 ? 'right' : 'left',
      end = f > 0 ? 'front' : 'rear'
    this[end] = Math.min(1, this[end] + damage * fx * 1.45)
    this[sideCar] = Math.min(1, this[sideCar] + damage * sz * 1.48)
    this.wear = Math.min(1, this.wear + damage)
    this.time = 0
    this.shock = clamp((closing + change) * 0.017, 0, 1)
    this.pitch = -f * 0.204
    this.bank = s * 0.314
    // r cross J around the vertical axis. A corner takes more yaw than
    // a direct nose hit. Tyres and the reinforced chassis resist the spin.
    const lever = (p.z - car.z) * nx - (p.x - car.x) * nz
    const moment = (car.w * car.w + car.l * car.l) / 3
    this.spin = clamp(this.spin + (lever * change * 0.29) / (moment * car.spec.grip), -5.7, 5.7)
    return s
  }
}
function velocity(c: Car) {
  if (c.recoil) return c.recoil
  const u = Math.cos(c.yaw),
    v = Math.sin(c.yaw)
  return { x: -v * c.speed + u * c.slip, z: -u * c.speed - v * c.slip }
}
function contactPoint(car: Car, nx: number, nz: number, other?: Car): Vec {
  const u = Math.cos(car.yaw),
    v = Math.sin(car.yaw)
  const across = u * nx - v * nz,
    along = v * nx + u * nz
  const tx = -nz,
    tz = nx
  // Project the contact patch onto the tangent of the separating plane.
  // For scenery, choose the leading corner on a glancing impact.
  let tangent = 0
  if (other) {
    const b = Math.cos(other.yaw),
      a = Math.sin(other.yaw)
    const ha = Math.abs(across) * car.l + Math.abs(along) * car.w
    const hb = Math.abs(b * nx - a * nz) * other.l + Math.abs(a * nx + b * nz) * other.w
    const dx = (other.x - car.x) * tx + (other.z - car.z) * tz
    tangent = (Math.max(-ha, dx - hb) + Math.min(ha, dx + hb)) * 0.5
  } else {
    const pt = car.point(-car.w * clamp(across * 5, -1, 1), -car.l * clamp(along * 5, -1, 1))
    tangent = (pt.x - car.x) * tx + (pt.z - car.z) * tz
  }
  const extent = Math.abs(across) * car.w + Math.abs(along) * car.l
  return { x: car.x - extent * nx + tangent * tx, z: car.z - extent * nz + tangent * tz, y: 0.53 }
}
export function collide(car: Car, vx: number, vz: number, hit: Collision, allow: boolean) {
  const { nx, nz, other } = hit
  const ov = other ? velocity(other) : { x: 0, z: 0 }
  const closing = Math.max(0, -(vx - ov.x) * nx - (vz - ov.z) * nz)
  const tangent = -(vx - ov.x) * nz + (vz - ov.z) * nx
  const a = car.spec.mass,
    b = other?.spec.mass ?? Infinity
  const bounce = closing > 4 ? (other ? 0.26 : 0.217) : 0
  const impulse = ((1 + bounce) * closing) / (1 / a + 1 / b)
  let crash: Crash | undefined
  const scrape = closing <= 3
  if (allow && (!scrape || Math.abs(tangent) > 9)) {
    const p = contactPoint(car, nx, nz, other)
    const side = scrape ? Math.sign(car.local(p).x) : car.damage.dent(car, p, nx, nz, impulse, closing)
    crash = { p, normal: { x: nx, z: nz }, speed: closing, tangent, metal: !!other, scrape, side }
    if (other && !scrape) {
      other.damage.dent(other, p, -nx, -nz, impulse, closing)
      const x = ov.x - (nx * impulse) / b,
        z = ov.z - (nz * impulse) / b
      const cap = Math.min(1, 54 / (Math.hypot(x, z) || 1))
      if (other.occupied) {
        // A rebounding wreck can hit the driver. Preserve steering control.
        other.speed = (-Math.sin(other.yaw) * x - Math.cos(other.yaw) * z) * cap
        other.slip = (Math.cos(other.yaw) * x - Math.sin(other.yaw) * z) * cap
        other.impact = 0.26
      } else {
        const lateral = nx * Math.cos(other.yaw) - nz * Math.sin(other.yaw)
        const lift = (impulse / b) * Math.abs(lateral)
        const r: Recoil = {
          x: x * cap,
          z: z * cap,
          spin: other.damage.spin * 1.44,
          left: clamp(closing * 0.048, 0.4, 1.61),
        }
        // A hard T-bone can trip a light car over its outside wheels.
        // The flight clock also owns the roll, so tyres meet the road on landing.
        if (other.recoil?.flight) r.flight = other.recoil.flight
        else if (lift > 19 && Math.abs(lateral) > 0.76 && closing > 30) {
          r.flight = {
            elapsed: 0,
            duration: clamp(0.81 + lift * 0.013, 1.06, 1.32),
            direction: Math.sign(lateral),
          }
        }
        if (r.flight) r.left = Math.max(r.left, r.flight.duration - r.flight.elapsed + 0.29)
        other.recoil = r
        other.braking = true
      }
    }
  }
  // Rubbing paint costs speed gradually. An oblique hit retains momentum
  // along the wall so the car can slide clear instead of sticking to it.
  const friction = 0.034 + impulse * (other || scrape ? 0.065 : 0.22)
  const drag = clamp(tangent, -friction, friction) / a
  const reaction = other && !crash ? closing : impulse / a
  return { vx: vx + nx * reaction + nz * drag, vz: vz + nz * reaction - nx * drag, crash }
}

// A struck vehicle leaves its intended path and carries the collision impulse.
// Run in small steps so fast cars still collide with thin posts and curbs.
export function coast(c: Car, dt: number, contact: ContactTest, emit?: (hit: Crash) => void) {
  const r = c.recoil!
  c.damage.update(dt)
  r.left -= dt
  const flight = r.flight
  if (flight) {
    flight.elapsed = Math.min(flight.elapsed + dt, flight.duration)
    const { elapsed, duration } = flight
    c.air = 9.1 * elapsed * (duration - elapsed)
    if (elapsed >= duration) {
      r.flight = undefined
      c.damage.time = 0
      c.damage.shock = 0.75
      c.damage.pitch = -0.137
      c.damage.bank = -flight.direction * 0.15
      r.x *= 0.64
      r.z *= 0.64
      r.spin *= 0.6
      emit?.({
        p: { x: c.x, y: 0.15, z: c.z },
        normal: { x: Math.sin(c.yaw), z: Math.cos(c.yaw) },
        speed: duration * 17,
        tangent: c.slip,
        metal: false,
        scrape: false,
        side: 0,
        remote: true,
        landing: true,
      })
    }
  }
  const friction = Math.exp(-(r.flight ? 0.8 : c.driver ? 1.41 : 2.63) * dt)
  r.x *= friction
  r.z *= friction
  r.spin *= Math.exp(-2.32 * dt)
  const x = c.x,
    z = c.z,
    yaw = c.yaw
  c.yaw += dt * r.spin
  c.x += dt * r.x
  c.z += dt * r.z
  for (let i = 0; i < 4; i++) {
    const hit = contact(c)
    if (!hit) break
    const { nx, nz, depth } = hit
    c.x += nx * (depth + 0.001)
    c.z += nz * (depth + 0.001)
    // Only transfer positive closing momentum. A separating pair can
    // overlap during the next substep without causing another collision.
    const response = collide(c, r.x, r.z, hit, !r.flight)
    r.x = response.vx
    r.z = response.vz
    if (response.crash && !response.crash.scrape) {
      r.spin = c.damage.spin
      emit?.({ ...response.crash, remote: !hit.other?.occupied })
    } else r.spin *= 0.57
    if (i === 3) {
      Object.assign(c, { x, z, yaw })
      r.left = 0
    }
  }
  c.speed = -Math.sin(c.yaw) * r.x - Math.cos(c.yaw) * r.z
  c.slip = Math.cos(c.yaw) * r.x - Math.sin(c.yaw) * r.z
  c.spin -= (dt * c.speed) / 0.365
  if (!r.flight && (r.left <= 0 || Math.hypot(r.x, r.z) < 0.25)) {
    c.park()
    return true
  }
  return false
}
// Blend back to the nearest lane after a spin. Taking the shortest angle
// avoids sudden rotations at the ±π boundary and when travelling east.
export function rejoin(c: Car, target: { x: number; z: number; yaw: number }, dt: number) {
  if (!c.merging) {
    Object.assign(c, target)
    return
  }
  const dx = target.x - c.x,
    dz = target.z - c.z
  const yaw = Math.atan2(Math.sin(target.yaw - c.yaw), Math.cos(target.yaw - c.yaw))
  const distance = Math.hypot(dx, dz)
  c.yaw += clamp(yaw, -3.8 * dt, 3.8 * dt)
  const weight = clamp(((5 + Math.abs(c.speed)) * dt) / Math.max(0.01, distance), 0, 1)
  c.x += dx * weight
  c.z += dz * weight
  if (Math.abs(yaw) < 0.046 && distance < 0.29) c.merging = false
}
