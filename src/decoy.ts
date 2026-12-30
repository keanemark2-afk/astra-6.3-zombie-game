import type { Layout } from './arena'
import type { Zombie } from './game'
import { isBoss } from './content'
import { clamp, dist, type Vec } from './math'
import { turnAround } from './county'

export const lureDuration = 6,
  lureCooldown = 22,
  pingInterval = 0.75
const radius = 0.095
export class Decoy {
  center: Vec
  private v: Vec
  private bounces = 0
  private flight = 0
  land?: Vec
  spin = 0
  time = lureDuration
  ping = 0
  constructor(eye: Vec, d: Vec) {
    this.center = { x: eye.x, y: eye.y - 0.154, z: eye.z }
    this.v = { x: d.x * 12.4, y: clamp(d.y * 11.4 + 2.45, -10, 10), z: d.z * 12.4 }
  }
  cross() {
    turnAround(this.center)
    if (this.land) turnAround(this.land)
    this.v.x *= -1
    this.v.z *= -1
  }
  get attracting() {
    return this.land && this.time > 0 ? this.land : undefined
  }
  // A nearby player remains a stronger stimulus. Bosses and committed
  // attacks are never interrupted. A distraction needs a walkable approach.
  target(arena: Layout, z: Zombie, playerDistance: number, bodyRadius: number) {
    const pos = this.attracting
    if (!pos || isBoss(z.kind) || playerDistance < 1.82 || dist(pos, z) > 16 || Math.abs(pos.y - z.y) > 0.23)
      return
    if (dist(pos, z) < 1.05 && arena.clear(z, pos, 0, 0.75)) return pos
    // A canister can land right against a wall. Check the path as far as
    // the reach of the zombie, not through the wall behind the canister.
    const ratio = Math.max(0, 1 - 0.58 / (dist(pos, z) || 1))
    const end = { x: z.x + (pos.x - z.x) * ratio, z: z.z + (pos.z - z.z) * ratio, y: z.y }
    if (arena.clear(z, end, bodyRadius) && arena.clear(z, pos, 0, 0.85)) return pos
  }
  step(arena: Layout, dt: number) {
    if (this.land) {
      this.time = Math.max(0, this.time - dt)
      this.ping = Math.max(0, this.ping - dt)
      if (!this.ping && this.time > 0.065) {
        this.ping = pingInterval
        return 'ping'
      }
      return
    }
    this.flight += dt
    if (this.flight > 3.6) {
      this.time = 0
      return
    }
    const p = this.center,
      v = this.v
    this.spin += dt * (this.bounces ? 6 : 16.2)
    v.y -= 15.2 * dt
    // The same swept collisions handle walls, doors, sloped travel, cars
    // and every level of a building. Resolve the contact before reflecting.
    const hit = arena.trace(p, v, dt, radius)
    p.x += v.x * hit.t
    p.y += v.y * hit.t
    p.z += v.z * hit.t
    if (hit.axis < 0) return
    if (hit.axis === 1) {
      if (v.y < 0 && (this.bounces > 0 || v.y > -2.4)) {
        this.land = { x: p.x, y: p.y - radius, z: p.z }
        this.ping = pingInterval
        return 'ping'
      }
      p.y -= Math.sign(v.y) * 0.005
      v.y *= -0.24
      v.x *= 0.38
      v.z *= 0.38
    } else {
      const normal = hit.normal || {
        x: hit.axis === 0 ? -Math.sign(v.x) : 0,
        z: hit.axis === 2 ? -Math.sign(v.z) : 0,
      }
      const along = v.x * normal.x + v.z * normal.z
      v.x = (v.x - 2 * along * normal.x) * 0.39
      v.z = (v.z - 2 * along * normal.z) * 0.39
      p.x += 0.005 * normal.x
      p.z += 0.005 * normal.z
    }
    this.bounces++
    if (this.bounces === 1) return 'bounce'
  }
}
