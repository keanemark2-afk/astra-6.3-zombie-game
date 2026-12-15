import type { Zombie } from './game'
import { clamp, type Vec } from './math'

export const hitDuration = 0.34
export const leapDuration = 0.54
export const leapRadius = 1.72
export const howlRadius = 5.6
export const slamRadius = (z: Zombie) => (z.kind === 'brute' ? 3.3 : 5.25)
export const healRadius = 7
export const rootsRadius = 2.38
export const pulseRange = 15
export const pulseSpeed = 8.5
export const rushTime = (z: Zombie) => (z.kind === 'skater' ? 0.59 : 0.9)
export const plated = (z: Zombie) => z.kind === 'shell' && z.hp > z.max * 0.5

export function leapTarget(z: Zombie): Vec {
  return { x: z.x + z.dx * z.reach, y: z.y, z: z.z + z.dz * z.reach }
}
// Keep the collision volumes and the skeleton on the same arc, including the crouch.
export function lift(z: Zombie) {
  if (z.action !== 'leap') return 0
  if (z.wind > 0) return -0.26 * (1 - z.wind / z.delay)
  const t = z.leap / leapDuration
  return 4 * 0.92 * t * (1 - t)
}

export function impactZone(z: Zombie, point: Vec, head: boolean) {
  const height = (point.y - z.y - lift(z)) / z.size
  return head ? 'head' : height < 0.63 ? 'leg' : height < 1.02 ? 'gut' : 'chest'
}
export function react(z: Zombie, point: Vec, d: Vec, crit: boolean, damage: number) {
  const x = Math.cos(z.yaw),
    f = Math.sin(z.yaw)
  const offset = (point.x - z.x) * x - (point.z - z.z) * f
  z.zone = impactZone(z, point, crit)
  z.hit = hitDuration
  z.hits++
  z.side = Math.abs(offset) > 0.035 ? Math.sign(offset) : (z.hits + z.id) % 2 ? -1 : 1
  z.front = d.x * f + d.z * x > 0.1 ? -1 : 1
  z.force = clamp(0.69 + damage * 0.005, 0.74, 1.18) / Math.max(1, z.size)
}
export function flinch(z: Zombie) {
  if (z.hit <= 0) return 0
  const t = 1 - z.hit / hitDuration
  // Fast impact, recoil through neutral and a smaller recovery in the opposite direction.
  return z.force * Math.sin(5.3 * t) * (1 - t) ** 2 * 1.7
}

export function collapse(z: Zombie) {
  const headshot = z.zone === 'head'
  const turn = (z.id + z.hits) % 3
  const forward = z.zone === 'gut' || z.zone === 'leg' || (!headshot && turn === 1)
  const roll = headshot ? [0.12, 0.58, 0.94][turn] : z.zone === 'chest' ? [0.38, 0.56, 1.25][turn] : 0.23
  const start = headshot ? 0.042 : forward ? 0.108 : 0.063
  const duration = headshot ? 0.38 : 0.52
  const t = clamp((z.death - start) / duration, 0, 1)
  const fall = t * t * (3 - 2 * t)
  const buckle = forward ? Math.sin(Math.PI * Math.sqrt(t)) : 0
  const settle = Math.max(0, z.death - start - duration)
  const bounce = Math.abs(Math.sin(settle * 23)) * 0.064 * Math.exp(-settle * 12)
  const direction = (forward ? 1 : -1) * z.front
  return { fall, buckle, bounce, direction, roll: roll * z.side }
}
