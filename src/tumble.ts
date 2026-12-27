import type { Zombie } from './game'
import type { Car } from './driving'
import type { Layout } from './arena'
import { clamp, type Vec } from './math'

// Follow the pelvis rather than the feet so rotation doesn't orbit the ground.
// Weight and striking point change both the trajectory and angular velocity.
const gravity = 24
export function launch(z: Zombie, car: Car, dir: Vec) {
  const v = Math.hypot(car.speed, car.slip)
  const hit = car.local(z).x
  const side = Math.sign(hit) || (z.id % 2 ? 1 : -1)
  const glancing = clamp(Math.abs(hit) / car.w, 0, 1)
  const power = clamp(((v - 3) * 0.023 * car.spec.mass ** 0.22) / z.size, 0.05, 1)
  const forward = (v * (0.94 - 0.22 * glancing)) / Math.max(1, z.size ** 0.6)
  const out = side * (1.54 + glancing * 3.3 + power * 4.9)
  const height = 0.865 * z.size
  const up = 3.3 + 6.42 * power + (z.id % 4) * 0.39
  const facing = Math.sin(z.yaw) * dir.x + Math.cos(z.yaw) * dir.z
  return {
    dx: dir.x * forward + Math.cos(car.yaw) * out,
    dz: dir.z * forward - Math.sin(car.yaw) * out,
    vy: up,
    height,
    power,
    side,
    glancing,
    bounces: 0,
    rest: false,
    duration: (up + Math.sqrt(up * up + 2 * gravity * (height - 0.207 * z.size))) / gravity,
    twist: side * (0.64 + glancing * 2.13 + power * 1.46),
    flip: (facing > 0 ? -1 : 1) * Math.PI * (power < 0.24 ? 0.5 : z.id % 3 && power > 0.69 ? 2.5 : 1.5),
  }
}
export type Tumble = ReturnType<typeof launch>
export const lifetime = (z: Zombie) => (z.tumble ? 2.46 : 1.55)
export function tumble(z: Zombie, dt: number, arena: Layout) {
  z.death += dt
  const fall = z.tumble
  if (!fall || fall.rest) return false
  const y = z.y + fall.height
  const hit = arena.trace({ x: z.x, y, z: z.z }, { x: fall.dx, y: fall.vy, z: fall.dz }, dt, 0.13, false)
  z.x += fall.dx * hit.t
  z.z += fall.dz * hit.t
  if (hit.axis !== -1) {
    // Rebound off walls and props. Back out slightly to avoid recontact
    // at the next time step, including when inside a tunnel.
    z.x -= fall.dx * 0.0015
    z.z -= fall.dz * 0.0015
    if (hit.axis === 0) fall.dx *= -0.29
    if (hit.axis === 2) fall.dz *= -0.29
    if (hit.axis === 1 && fall.vy > 0) fall.vy *= -0.37
    fall.dx *= 0.78
    fall.dz *= 0.78
  }
  fall.height += dt * (fall.vy - 0.5 * gravity * dt)
  fall.vy -= gravity * dt
  const base = z.size * 0.207
  const drag = Math.exp(-(fall.bounces ? 4.8 : 0.49) * dt)
  fall.dx *= drag
  fall.dz *= drag
  if (fall.height <= base) {
    fall.height = base
    if (fall.bounces >= 2 || Math.abs(fall.vy) < 1.1) {
      fall.rest = true
      return false
    }
    fall.vy *= -0.29
    fall.bounces++
    fall.dx *= 0.42
    fall.dz *= 0.42
    return true
  }
  return false
}
