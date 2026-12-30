import { freewaySection, regions } from './routes'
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
  const distance = mileage(x),
    d = distance % stretch
  if (d < 96 || d > 672) return exitZ
  const a = ((d - 96) * Math.PI) / 288
  // Every stretch joins a straight with the same tangent. Wide bends,
  // alternating S bends and a long sweep vary the sight lines.
  const i = Math.floor(distance / stretch) % 4
  const s = Math.sin(a) ** 3,
    k = Math.sin(2 * a) ** 3
  if (i === 1) return exitZ - 15 * s + 5 * k
  if (i === 2) return exitZ + 19 * Math.sin(a / 2) ** 3 - 4 * s
  if (i === 3) return exitZ + 10 * s - 8 * k
  return exitZ + 20 * s + 4 * k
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
export const districtAt = (x: number, cinema = false) =>
  regions[freewaySection(Math.floor(mileage(x) / 96), cinema).zone].name.toUpperCase()
