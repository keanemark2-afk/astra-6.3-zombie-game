import * as T from 'three'
import { clamp } from './math'
import type { Game } from './game'
import { surfaceAt } from './steps'
import { SHIFT_LENGTH } from './content'

// One shift moves from sundown to moonlight. The final surge brings a red moon.
export function daylight(wave: number, elapsed: number, cinema = false) {
  const waveInShift = (wave - 1) % SHIFT_LENGTH
  const fade = 1 - Math.exp(-elapsed * 0.92)
  const index = waveInShift > 0 ? waveInShift - 1 + fade : 0
  const night = cinema ? 1 : clamp(index / 3.44, 0, 1)
  const red = cinema ? 0.09 + clamp(index / 5, 0, 1) ** 2 * 0.79 : clamp(index - 4, 0, 1)
  return { night, red }
}
export function tint(c: T.Color, day: number, night: number, red: number, mix: number, alert: number) {
  return c.setHex(day).lerp(nightColor.setHex(night), mix).lerp(bloodColor.setHex(red), alert)
}
const nightColor = new T.Color(),
  bloodColor = new T.Color()

// Share a single spotlight between car and player so mounting, dismounting
// and toggling the lamp never require new shader variants or shadow maps.
export function aimBeam(beam: T.SpotLight, g: Game, mode: number) {
  beam.intensity = 0
  if (mode === 2) return
  const car = g.vehicle
  if (car) {
    // A shorter, wider pool for parking. Focus further up the road as
    // speed builds, with a little steering lead through bends.
    const high = mode === 1 ? 1 : clamp((car.speed - 10) / 23, 0, 1)
    const a = car.point(0, -car.l - 0.13),
      b = car.point(car.steer * 2.45, -car.l - 10 - high * 8)
    beam.position.set(a.x, car.air + clamp(car.h * 0.65, 0.64, 1.21), a.z)
    beam.target.position.set(b.x, 0.08 + car.air * 0.31, b.z)
    beam.color.setHex(0xffedbf)
    beam.distance = 26 + 26 * high
    beam.angle = 0.57 - 0.18 * high
    beam.penumbra = 0.65
    beam.intensity = 151 + 134 * high
    return
  }
  const room = surfaceAt(g, g.player) === 'lobby'
  if (mode === 0 && !room && daylight(g.wave, g.waveTime, g.arena.theme === 'cinema').night < 0.58) return
  const eye = g.eye,
    d = g.direction,
    p = g.player
  // Limit bounce from a nearby wall and keep the hotspot clear of the
  // sights. Aiming brings the handheld beam in line with the barrel.
  const range = g.arena.trace(eye, d, 25).t
  // Ease down the light on close faces too. The arena trace only hits
  // scenery. Weight the edge of the cone so a passing shoulder can't
  // flick the flashlight on and off.
  let exposure = clamp((range - 0.25) / 5, 0, 1)
  for (const z of g.enemies) {
    const x = z.x - eye.x,
      y = z.y + 1.42 * z.size - eye.y,
      dz = z.z - eye.z
    const squared = x * x + y * y + dz * dz
    if (squared > 36 || z.hp <= 0) continue
    const distance = Math.sqrt(squared)
    const along = (x * d.x + y * d.y + dz * d.z) / (distance || 1)
    const weight = clamp((along - 0.74) / 0.19, 0, 1)
    exposure = Math.min(exposure, 1 - weight * (1 - clamp((distance - 0.65) / 5.25, 0, 1)))
  }
  for (const a of g.world?.here.neighbours.active ?? []) {
    const x = a.x - eye.x,
      z = a.z - eye.z
    const range = Math.hypot(x, z)
    if (range < 4 && x * d.x + z * d.z > range * 0.86)
      exposure = Math.min(exposure, clamp((range - 1.55) / 3.3, 0, 1))
  }
  const offset = 0.19 - 0.09 * p.aim
  beam.position.set(eye.x + offset * Math.cos(p.yaw), eye.y - 0.166, eye.z - offset * Math.sin(p.yaw))
  beam.target.position.set(eye.x + 8 * d.x, eye.y + 8 * d.y - 0.25 * (1 - p.aim), eye.z + 8 * d.z)
  beam.color.setHex(0xfff4df)
  beam.distance = Math.min(22 + 7 * p.aim, Math.max(4, range + 4.5))
  beam.angle = 0.49 - 0.16 * p.aim
  beam.penumbra = 0.79
  beam.intensity = 1.25 + (room ? 17 : 25) * exposure ** 1.35 * (1 + 0.14 * p.aim)
}
