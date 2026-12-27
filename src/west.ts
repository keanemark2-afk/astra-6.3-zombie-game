import type { Pt } from './math'

// Both venues have four open entrances and a service lane behind the building.
export const WEST = {
  edge: -91,
  lot: -41,
  entry: -23,
  x: -31.5,
  halfWidth: 5.5,
  halfDepth: 8,
  doorway: 2.5,
  roof: 3.85,
}
export const VAULT = { x: WEST.x, z: 0, radius: 2.1, seconds: 4, credits: 35 }
export const insideVenue = (p: Pt) => Math.abs(p.x - WEST.x) < WEST.halfWidth && Math.abs(p.z) < WEST.halfDepth
export const venueName = (cinema: boolean) => (cinema ? 'Starlight Arcade' : 'Paradise Diner')

// World-space footprints are also the anchors for the booth seats and arcade cabinets.
export function venuePlan(cinema: boolean) {
  const { x, halfWidth: w, halfDepth: d, doorway: gap, roof } = WEST
  const walls = [],
    furnishings = []
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      walls.push(
        { x: x + a * w, z: (b * (d + gap)) / 2, w: 0.22, d: d - gap, h: roof },
        { x: x + (a * (w + gap)) / 2, z: b * d, w: w - gap, d: 0.22, h: roof },
      )
      furnishings.push({
        x: x + a * (w - 1.05),
        z: b * (d - 2.05),
        w: 1.9,
        d: 3.9,
        h: cinema ? 2.15 : 1.32,
        yaw: (-a * Math.PI) / 2,
      })
    }
  }
  return { walls, furnishings }
}
