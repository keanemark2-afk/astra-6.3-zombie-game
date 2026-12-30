import type { Zombie } from './game'
import { approach, clamp, mix, TAU } from './math'
import type { Footfall } from './steps'

export const running = (z: Zombie) =>
  z.kind === 'sprinter' || z.kind === 'leaper' || z.kind === 'skater' || z.rush > 0
function stepLength(z: Zombie) {
  // A charge covers more ground in flight. Skaters coast between pushes.
  if (z.kind === 'skater') return z.rush > 0 ? 4.26 : 1.53
  if (z.rush > 0) return 1.94
  return (running(z) ? 1.055 : 0.584) + (z.id % 5) * 0.014
}
const limpSide = (z: Zombie) => (z.hobble > 0 ? z.lame : z.id % 2 ? -1 : 1)
const drag = (z: Zombie) => clamp(z.hobble, 0, 1) * 0.56 + (!running(z) ? 0.15 + 0.064 * (z.id % 5) : 0)

export const relativeAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

// Track with the head while the hips catch up. A committed attack has to
// finish turning before the hit, but it can't change its marked direction.
export function pivot(z: Zombie, goal: number, dt: number) {
  const turn = relativeAngle(goal - z.yaw)
  const limit = dt * (z.wind > 0 ? 15 : running(z) ? 8.6 : 6.35)
  z.yaw += clamp(z.wind > 0 ? turn : turn * Math.min(1, dt * 11), -limit, limit)
  return turn
}

// Distance advances a two-step cycle. The support foot runs backwards in
// local coordinates by exactly the distance the pelvis moves in the world.
export function footPlant(z: Zombie, distance: number, dt: number): Footfall | undefined {
  const before = Math.floor(z.phase / Math.PI)
  const run = running(z)
  z.moving = approach(z.moving, clamp(distance / (dt * z.size * (run ? 1.92 : 0.69)), 0, 1), 14, dt)
  z.phase += (Math.PI * distance) / (z.size * stepLength(z))
  const now = Math.floor(z.phase / Math.PI)
  if (now === before || z.kind === 'skater' || distance < 0.0001) return
  const side = now % 2 ? 1 : -1
  return {
    type: 'foot',
    pace: run ? 1 : 0,
    side,
    force: z.size * (run ? 1.17 : 0.95) * (side === limpSide(z) ? 1 - drag(z) * 0.47 : 1),
    p: z,
  }
}

// A damaged leg carries less weight. Drifters hesitate briefly on their
// weak side, then surge forward as the opposite foot takes their weight.
export function cadence(z: Zombie) {
  return (
    (1 - 0.31 * clamp(z.hobble, 0, 1)) *
    (1 + 0.39 * drag(z) * limpSide(z) * Math.sin(z.phase) - 0.045 * Math.sin(2 * z.phase))
  )
}
export function pelvis(z: Zombie) {
  const phase = z.phase
  const weight = limpSide(z) * Math.sin(phase)
  const dip = drag(z) * Math.max(0, -weight) * 0.078
  if (z.kind === 'skater')
    return mix(0.851, (z.rush > 0 ? 0.741 : 0.794) - 0.013 * Math.cos(phase * 2), z.moving)
  const vertical = running(z) ? 0.807 - 0.041 * Math.sin(phase * 2) : 0.822 - 0.029 * Math.cos(phase * 2 - 0.16)
  return mix(0.843, vertical - dip, z.moving)
}
export function lean(z: Zombie) {
  return (
    (z.kind === 'skater' ? (z.rush > 0 ? 0.564 : 0.371) : running(z) ? 0.344 : 0.188 + 0.019 * (z.id % 5)) +
    z.moving * (0.034 * Math.sin(z.phase * 2 - 0.7) + 0.079 * drag(z) * Math.cos(z.phase)) +
    0.028 * clamp(z.hobble, 0, 1)
  )
}

export const thighLength = 0.395,
  shinLength = 0.38
const ease = (t: number) => t * t * (3 - 2 * t)
// Solve a two-link leg in the sagittal plane. During stance, roll heel to
// toe around the sole. A weak foot barely clears the floor on the return.
export function leg(z: Zombie, side: number, hip: number, pelvisYaw: number, slope = 0) {
  const cycle = (z.phase / TAU + (side > 0 ? 0.5 : 0)) % 1
  const run = running(z),
    skate = z.kind === 'skater',
    stance = z.rush > 0 ? 0.167 : run ? 0.306 : 0.563
  const weak = side === limpSide(z) ? drag(z) : 0
  const span = 2 * stepLength(z) * stance
  const front = span * 0.446
  let forward: number,
    clearance = 0,
    splay = 0,
    roll: number
  if (skate) {
    // Roll straight on the support leg. Push the other skate out and back,
    // lifting the wheels just enough to recover under the hips.
    const push = (1 - Math.cos(TAU * cycle)) * 0.5
    forward = 0.116 - push * 0.295
    splay = push * push * 0.286 * z.moving
    clearance = cycle > 0.5 ? 0.028 * Math.sin(TAU * (cycle - 0.5)) ** 2 : 0
    roll = 0
  } else if (cycle < stance) {
    const t = cycle / stance
    forward = front - span * t
    roll =
      -(run ? 0.045 : 0.154) * (1 - clamp(t / 0.21, 0, 1)) ** 2 +
      (run ? 0.56 : 0.31) * ease(clamp((t - 0.67) / 0.33, 0, 1))
  } else {
    const t = (cycle - stance) / (1 - stance)
    const swing = Math.sin(Math.PI * t)
    forward = front - span * (1 - ease(t)) - (run ? 0.177 : 0.048) * Math.sin(TAU * t)
    clearance = (run ? 0.234 : 0.083) * (1 - weak) * swing ** 2
    roll =
      mix(run ? 0.56 : 0.31, run ? -0.045 : -0.154, ease(t)) +
      (run ? 0.82 : 0.35) * Math.sin(1.38 * Math.PI * t) * swing
  }
  forward = mix(side * 0.073, forward / 0.95, z.moving)
  roll = roll * z.moving - Math.atan(slope)
  const above = clamp(forward * slope, -0.26, 0.26)
  const sole = skate ? 0.121 : 0.094 * Math.cos(roll) + (roll > 0 ? 0.207 : -0.087) * Math.sin(roll)
  const length = (hip - Math.max(0.058, sole + above + clearance * z.moving)) / Math.cos(splay)
  const reach = forward + Math.sin(pelvisYaw) * 0.103 * side
  const cosKnee =
    (reach * reach + length * length - thighLength ** 2 - shinLength ** 2) / (2 * thighLength * shinLength)
  const knee = Math.acos(clamp(cosKnee, -0.98, 0.999))
  const hipAngle =
    -Math.atan2(reach, length) -
    Math.atan2(shinLength * Math.sin(knee), thighLength + shinLength * Math.cos(knee))
  return { hip: hipAngle, knee, ankle: roll - hipAngle - knee, splay }
}
