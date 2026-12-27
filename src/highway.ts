import { WEST } from './west'
import { clamp, type Pt } from './math'

// The infield's westbound lane continues through the cut in the perimeter.
// Every 768 m the road rejoins the same tangent. Rendering and physics sample
// this same curve so a return drive retraces the outbound route.
export const exitZ = 10.05,
  shoulder = 9,
  stretch = 768
export const junction = { x: WEST.edge + 2, z: exitZ }
export const mileage = (x: number) => Math.max(0, WEST.edge - x)
export function lane(x: number) {
  const d = mileage(x) % stretch
  if (d < 96 || d > 672) return exitZ
  const a = ((d - 96) * Math.PI) / 288
  return exitZ + 20 * Math.sin(a) ** 3 + 4 * Math.sin(a * 2) ** 3
}
export const slope = (x: number) => lane(x + 0.5) - lane(x - 0.5)
export function rail(p: Pt & { yaw: number; w: number; l: number }) {
  const b = slope(p.x),
    sign = Math.sign(p.z - lane(p.x)) || 1
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw)
  const width = p.w * Math.abs(sin + cos * b) + p.l * Math.abs(cos - sin * b)
  const depth = Math.abs(p.z - lane(p.x)) + width - shoulder
  const n = Math.hypot(1, b)
  if (depth > 0) return { depth: depth / n, nx: (sign * b) / n, nz: -sign / n }
}
export function stayOnRoad(p: Pt, radius: number) {
  const z = lane(p.x)
  p.z = clamp(p.z, z - shoulder + radius, z + shoulder - radius)
}
export const districts = ['SALT FLATS', 'RED ROCK PASS', 'STARLIGHT BRIDGE', 'NEON VALLEY']
export const districtAt = (x: number) => districts[Math.floor(mileage(x) / 192) % districts.length]
