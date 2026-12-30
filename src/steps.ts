import { within } from './residences'
import type { Game } from './game'
import { paved } from './county'
import { insideBuilding } from './district'
import { top, towerAt } from './heights'
import { lane, mileage } from './highway'
import { clamp, type Vec } from './math'
import { storey } from './motel'
import { STORE } from './shop'
import { insideVenue, WEST } from './west'

export type Surface = 'street' | 'trail' | 'lobby' | 'wet'

// Sample the position of the foot, including its floor. The same room test
// controls early reflections from weapons, footsteps and infected voices.
export function surfaceAt(g: Game, p: Vec): Surface {
  const { x, y, z } = p
  if (x < WEST.edge) {
    if (!g.world) return 'street'
    if (g.world.here.plan.rooms.some((l) => within(l, p))) return 'lobby'
    for (const s of g.world.here.plan.sites) {
      if (Math.abs(x - s.x) <= 12 && Math.abs(z - s.z) <= 8) return 'lobby'
    }
    const zone = g.world.here.plan.blocks[Math.floor(mileage(x) / 96)]?.section.zone
    const sidewalk = zone === 'suburb' || zone === 'village' || zone === 'city'
    if ((sidewalk && Math.abs(z - lane(x)) <= 12.74) || paved(g.world.here.plan, p)) return 'street'
    return 'trail'
  }
  if (
    y < 0 ||
    (y < top && towerAt(g.arena.blocks, p)) ||
    (y === 0 &&
      (insideVenue(p) ||
        insideBuilding(g.arena.buildings, p) ||
        (Math.abs(x) < STORE.halfWidth && z >= STORE.front && z <= STORE.back))) ||
    (g.arena.multi && y < 2 * storey && ((z < -19 && Math.abs(x) <= 23) || (x > 23 && z <= 19)))
  )
    return 'lobby'
  // Damp courtyards blend into dry concrete on the elevated routes and circuit.
  if (y > 0 || x < WEST.lot || z > 24) return 'street'
  return 'wet'
}

export type Footfall = { type: 'foot'; side: number; pace: number; force: number; p?: Vec }

export class Steps {
  private side = 1
  private phase = 0.74
  private still = 0
  get bob() {
    // The lowest point of the camera and weapon arc is heel contact.
    return (this.phase + (this.side === 1 ? -0.5 : 0.5)) * Math.PI
  }
  rest() {
    this.phase = 0.74
    this.still = 0
  }
  advance(distance: number, dt: number, sprint: number, aiming: number, slope: number): Footfall | undefined {
    const speed = distance / dt
    if (speed < 0.16) {
      this.still += dt
      if (this.still > 0.18) this.rest()
      return
    }
    this.still = 0
    // Movement is faster than real time in the arenas. Shorten the stride
    // with a light stick or on stairs, and cap cadence with stacked perks.
    const pace = sprint * clamp((speed - 2.1) / 2.5, 0, 1)
    const length =
      (0.78 + Math.min(speed, 5) * 0.282 + pace * 0.06) *
      (1 - clamp(slope, 0, 1) * 0.16) *
      (this.side < 0 ? 1.014 : 0.986)
    this.phase += Math.min(distance / length, (2.57 + 1.08 * pace) * dt)
    if (this.phase < 1) return
    this.phase--
    this.side *= -1
    const force = (0.43 + 0.57 * clamp(speed / 4.65, 0, 1) + 0.31 * pace) * (1 - aiming * 0.19)
    return { type: 'foot', side: this.side, pace, force }
  }
}

// The foot travels back under the pelvis while planted, then folds up
// behind the runner before the knee leads the foot into its next contact.
// Phase shares the heel-strike clock used by the sound mixer.
export function runningFoot(bob: number, side: number, movement: number, sprint: number, slope: number) {
  const cycle = (((bob / Math.PI + (side > 0 ? 0.5 : 1.5)) % 2) + 2) % 2
  const support = 0.76 - 0.36 * sprint
  const t = clamp((cycle - support) / (2 - support), 0, 1)
  const swing = Math.sin(t * Math.PI)
  const roll = t * t * (3 - 2 * t)
  const span = 0.68 + 0.15 * sprint
  const forward =
    movement *
    (span * (0.46 - Math.min(1, cycle / support) + roll) - (0.067 + 0.112 * sprint) * Math.sin(2 * Math.PI * t))
  const toe = clamp((cycle / support - 0.65) / 0.35, 0, 1)
  const heel = clamp(1 - cycle / (support * 0.22), 0, 1)
  const tilt =
    movement *
    ((0.31 + 0.24 * sprint) * (toe * toe - roll) -
      0.115 * (heel ** 2 + roll) +
      (0.21 + 0.63 * sprint) * swing * Math.sin(Math.PI * t * 1.61) +
      Math.atan(slope))
  const sole = 0.137 * Math.cos(tilt) + Math.abs(Math.sin(tilt)) * (tilt > 0 ? 0.082 : 0.212)
  const height = sole + clamp(slope * forward, -0.19, 0.19) + movement * (0.086 + 0.26 * sprint) * swing ** 2
  return { forward, height, tilt }
}
