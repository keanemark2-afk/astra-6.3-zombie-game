import type { Car } from './driving'
import type { Zombie } from './game'
import { approach, clamp, dist, type Vec } from './math'

// A stowed weapon keeps its own heat and cooldown while the next one fires.
export function coolRack(car: Car, dt: number, includeActive = true) {
  for (let i = 0; i < car.barrels.length; i++) {
    if (!includeActive && i === car.tune.mount) continue
    const t = car.barrels[i]
    if (t.heat || t.cooldown || t.flash || t.hot) coolSentry(t, dt)
  }
}
// One thermal state per weapon. Getting in and out or turning the rig off
// never resets a hot barrel. Never acquire a target through solid scenery.
export function coolSentry(turret: Car['turret'], dt: number) {
  turret.flash = Math.max(0, turret.flash - dt)
  turret.cooldown = Math.max(0, turret.cooldown - dt)
  turret.heat = Math.max(0, turret.heat - dt * (turret.hot ? 0.39 : 0.19))
  if (turret.hot && turret.heat <= 0.1) turret.hot = false
}

export function trackSentry(
  car: Car,
  enemies: Zombie[],
  dt: number,
  chest: (target: Zombie) => Vec,
  visible: (a: Vec, b: Vec) => boolean,
) {
  const turret = car.turret
  coolSentry(turret, dt)
  if (!car.armed) return
  const pivot = { x: car.x, z: car.z, y: car.air + car.mountHeight }
  let target: Zombie | undefined
  let best = Infinity,
    yaw = 0,
    pitch = 0
  if (Math.abs(car.speed) > 2 && !car.air && !car.recoil?.flight) {
    for (const z of enemies) {
      if (z.hp <= 0) continue
      const d = dist(z, car)
      if (d < 2.25 || d > 33) continue
      const local = car.local(z)
      if (local.z > -0.16 * d) continue
      const score = d + 0.31 * Math.abs(local.x)
      if (score >= best) continue
      const b = chest(z)
      const elevation = Math.atan2(b.y - pivot.y, d)
      if (elevation < -0.4 || elevation > 0.32 || !visible(pivot, b)) continue
      yaw = Math.atan2(-local.x, -local.z)
      pitch = elevation
      target = z
      best = score
    }
  }
  turret.yaw += clamp(yaw - turret.yaw, -4.8 * dt, 4.8 * dt)
  turret.pitch = approach(turret.pitch, pitch, 22, dt)
  if (
    !target ||
    turret.hot ||
    turret.cooldown ||
    Math.abs(turret.yaw - yaw) > 0.065 ||
    Math.abs(turret.pitch - pitch) > 0.057
  )
    return
  turret.cooldown = 0.134
  turret.flash = 0.066
  turret.heat = Math.min(1, turret.heat + 0.101)
  turret.hot = turret.heat >= 1
  const end = chest(target)
  const length = Math.hypot(end.y - pivot.y, dist(car, end))
  const direction = {
    x: (end.x - pivot.x) / length,
    y: (end.y - pivot.y) / length,
    z: (end.z - pivot.z) / length,
  }
  const start = {
    x: car.x + 1.187 * direction.x,
    y: pivot.y + 1.187 * direction.y,
    z: car.z + 1.187 * direction.z,
  }
  return { target, start, end, direction }
}
