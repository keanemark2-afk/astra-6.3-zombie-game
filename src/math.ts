export const TAU = 2 * Math.PI
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const approach = (v: number, goal: number, rate: number, dt: number) =>
  mix(v, goal, 1 - Math.exp(-rate * dt))
export const mod = (n: number, m: number) => ((n % m) + m) % m
export type Pt = { x: number; z: number; y?: number }
export type Vec = { x: number; y: number; z: number }
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z)
export const along = (a: Vec, d: Vec, t: number): Vec => ({
  x: a.x + d.x * t,
  y: a.y + d.y * t,
  z: a.z + d.z * t,
})
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function direction(yaw: number, pitch: number): Vec {
  const c = Math.cos(pitch)
  return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c }
}
export function sphereHit(o: Vec, d: Vec, p: Vec, r: number): number {
  const x = p.x - o.x,
    y = p.y - o.y,
    z = p.z - o.z
  const t = x * d.x + y * d.y + z * d.z
  const det = t * t - x * x - y * y - z * z + r * r
  if (det < 0 || t < -r) return Infinity
  return Math.max(0, t - Math.sqrt(det))
}
