import { clamp, type Pt, type Vec } from './math'

export type Prop =
  | 'car'
  | 'cab'
  | 'wagon'
  | 'crate'
  | 'boxes'
  | 'bin'
  | 'planter'
  | 'sign'
  | 'cooler'
  | 'pump'
  | 'wall'
  | 'palm'
  | 'van'
  | 'column'
  | 'block'
  | 'booth'
export interface Obstacle extends Pt {
  w: number
  d: number
  h: number
  type: Prop
  x1: number
  x2: number
  z1: number
  z2: number
  turn: number
}
export const X = 23,
  Z = 19
type Placer = (type: Prop, x: number, z: number, w: number, d: number, h: number, turn?: number) => void
function buildLayout(name: string, theme: 'motel' | 'cinema', populate: (place: Placer) => void) {
  const props: Obstacle[] = []
  function place(type: Prop, x: number, z: number, w: number, d: number, h: number, turn = 0) {
    if (turn % 2) [w, d] = [d, w]
    props.push({ x, z, w, d, h, type, x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2, turn })
  }
  place('wall', 0, -Z - 1, X * 2 + 4, 2, 12)
  place('wall', 0, Z + 1, X * 2 + 4, 2, 12)
  place('wall', -X - 1, 0, 2, Z * 2, 12)
  place('wall', X + 1, 0, 2, Z * 2, 12)
  populate(place)
  const doors: Pt[] = [
    { x: -2, z: -18.25 },
    { x: 2.9, z: -18.25 },
    { x: 9, z: -18.25 },
    { x: -14, z: -18.25 },
    { x: -22, z: -8.3 },
    { x: -22, z: 2.5 },
    { x: -22, z: 15.5 },
    { x: -11, z: 18.25 },
    { x: 0, z: 18.25 },
    { x: 12, z: 18.25 },
    { x: 22.2, z: 10.1 },
    { x: 22.2, z: -0.6 },
    { x: 22.2, z: -10.4 },
    { x: 19, z: -18.25 },
  ]
  function free(p: Pt, r: number) {
    if (Math.abs(p.x) > X - r || Math.abs(p.z) > Z - r) return false
    return !props.some((b) => (p.x - clamp(p.x, b.x1, b.x2)) ** 2 + (p.z - clamp(p.z, b.z1, b.z2)) ** 2 < r * r)
  }
  function slide(p: Pt, dx: number, dz: number, r: number) {
    p.x = clamp(p.x + dx, -X + r, X - r)
    p.z = clamp(p.z + dz, -Z + r, Z - r)
    for (const b of props) {
      if (p.x < b.x1 - r || p.x > b.x2 + r || p.z < b.z1 - r || p.z > b.z2 + r) continue
      const x = p.x - clamp(p.x, b.x1, b.x2),
        z = p.z - clamp(p.z, b.z1, b.z2)
      const sq = x * x + z * z
      if (sq < r * r && sq > 0) {
        const n = r / Math.sqrt(sq) - 1
        p.x += x * n
        p.z += z * n
      }
    }
  }
  // The same slab test supplies impact distance, ricochet normal and ground impacts.
  function trace(o: Vec, d: Vec, max: number, pad = 0, floor = true) {
    let t = max,
      axis = -1
    if (floor && d.y < 0 && (pad - o.y) / d.y < t) {
      t = Math.max(0, (pad - o.y) / d.y)
      axis = 1
    }
    const ix = 1 / (d.x || 1e-10),
      iy = 1 / (d.y || 1e-10),
      iz = 1 / (d.z || 1e-10)
    for (const b of props) {
      const x = ((ix > 0 ? b.x1 - pad : b.x2 + pad) - o.x) * ix
      const z = ((iz > 0 ? b.z1 - pad : b.z2 + pad) - o.z) * iz
      const y = ((iy > 0 ? -1 : b.h + pad) - o.y) * iy
      const near = Math.max(x, z, y)
      if (near > t) continue
      const far = Math.min(
        ((ix > 0 ? b.x2 + pad : b.x1 - pad) - o.x) * ix,
        ((iz > 0 ? b.z2 + pad : b.z1 - pad) - o.z) * iz,
        ((iy > 0 ? b.h + pad : -1) - o.y) * iy,
      )
      if (far >= Math.max(near, 0)) {
        t = Math.max(near, 0)
        axis = near === x ? 0 : near === y ? 1 : 2
      }
    }
    return { t, axis }
  }
  function clear(a: Pt, b: Pt, r: number, y = 0.45) {
    return trace({ x: a.x, y, z: a.z }, { x: b.x - a.x, y: 0, z: b.z - a.z }, 1, r, false).axis === -1
  }

  return { name, theme, props, doors, free, slide, trace, clear }
}
function motel(place: Placer) {
  // Sightlines meet under the sign. A clear perimeter keeps a route open around each island.
  place('sign', -5.4, -6.2, 2.25, 1.52, 0.66)
  place('column', -5.4, -6.2, 0.55, 0.52, 6)
  place('car', -11.1, -9.4, 2.12, 4.65, 1.34)
  place('planter', -16.8, -10, 2.55, 2.55, 0.67)
  place('palm', -16.8, -10, 0.42, 0.42, 9)
  place('boxes', -20.7, -4.8, 2.1, 1.85, 2.4)
  place('bin', -13.6, 1.7, 2.35, 1.4, 1.38, 1)
  place('wagon', -7.8, 5.3, 2.14, 4.98, 1.53, 1)
  place('crate', -11.05, 5.6, 1.38, 1.38, 1.38)
  place('van', -17.4, 12.1, 2.15, 5.25, 2.5)
  place('block', -6, 14.8, 3.72, 0.74, 0.94)
  place('planter', 6.3, 6.4, 2.5, 2.5, 0.67)
  place('palm', 6.3, 6.4, 0.42, 0.42, 9)
  place('cab', 8.65, -4.9, 2.1, 4.72, 1.45, 1)
  place('crate', 11.96, -4.75, 1.48, 1.48, 1.48)
  place('boxes', 5.3, -12.6, 2.2, 1.58, 2.56)
  place('car', 15.4, -12.1, 2.1, 4.75, 1.4, 2)
  place('bin', 12.45, 2.8, 2.35, 1.4, 1.38)
  place('pump', 16.8, 7.2, 1.05, 1.3, 2)
  place('pump', 16.8, 13.1, 1.05, 1.3, 2)
  place('cooler', -21.96, -15.75, 1.3, 1, 2.23, 1)
  place('cooler', 22.12, -3.7, 1.3, 1, 2.23, 3)
  place('cab', 6.8, 14.4, 2.06, 4.68, 1.4, 3)
  place('block', -2.2, -14.1, 3.62, 0.76, 0.93)
}

function driveIn(place: Placer) {
  // Staggered parking rows flank the projection lane and a boarded ticket booth.
  place('car', -7.1, -9.1, 2.12, 4.65, 1.34)
  place('wagon', -11.52, -10.5, 2.13, 4.95, 1.5)
  place('car', -15.9, -8.4, 2.12, 4.65, 1.35)
  place('cab', 6.38, -9.64, 2.1, 4.68, 1.46)
  place('van', 10.7, -8.51, 2.15, 5.34, 2.53)
  place('wagon', 15.53, -10.3, 2.14, 4.96, 1.53)
  place('block', -0.18, -13.54, 3.9, 0.74, 0.95)
  place('boxes', -19.5, -12.6, 2.24, 1.61, 2.56)
  place('bin', 18.88, -15.8, 2.35, 1.4, 1.38)
  place('crate', -15.76, -4.82, 1.36, 1.36, 1.36)
  place('crate', -4.41, -6, 1.36, 1.36, 1.36)
  place('wagon', -6.61, 2.05, 2.14, 4.98, 1.5, 1)
  place('cab', -12.72, 1.66, 2.1, 4.74, 1.4)
  place('car', -17.86, 3.64, 2.12, 4.65, 1.34)
  place('car', 5.58, 2.16, 2.12, 4.65, 1.34)
  place('boxes', 7.8, 4.08, 2.24, 1.61, 2.56)
  place('booth', 13.68, 1.61, 4.26, 4.14, 3.53)
  place('bin', 19.48, 4.88, 2.35, 1.4, 1.38, 1)
  place('van', -4.55, 12.42, 2.15, 5.34, 2.53)
  place('wagon', -13.54, 12.15, 2.14, 4.96, 1.53)
  place('cab', 5.52, 11.82, 2.1, 4.71, 1.41)
  place('car', 16.24, 12.54, 2.12, 4.65, 1.34, 3)
  place('block', 10.05, 14.15, 3.88, 0.75, 0.96, 1)
  place('cooler', -21.96, 8.52, 1.3, 1, 2.23, 1)
  place('cooler', 22.1, -5.82, 1.3, 1, 2.23, 3)
}

export const MOTEL = buildLayout('Sunset Motel', 'motel', motel)
export const CINEMA = buildLayout('Midnight Drive-In', 'cinema', driveIn)
export const ARENAS = [MOTEL, CINEMA]
export type Layout = typeof MOTEL
const W = X * 4,
  H = Z * 4
const grid = (p: Pt) =>
  clamp(Math.floor((p.x + X) * 2), 0, W - 1) + clamp(Math.floor((p.z + Z) * 2), 0, H - 1) * W
const center = (i: number) => ({ x: (i % W) * 0.5 - X + 0.25, z: Math.floor(i / W) * 0.5 - Z + 0.25 })
const steps = [1, -1, W, -W]
export class Flow {
  private goal = -1
  private walk = new Uint8Array(W * H)
  private queue = new Uint16Array(W * H)
  private field = new Int16Array(W * H)
  constructor(
    private radius = 0.42,
    private arena: Layout = MOTEL,
  ) {
    for (let i = 0; i < W * H; i++) this.walk[i] = Number(arena.free(center(i), radius))
  }
  private closest(p: Pt) {
    const start = grid(p)
    if (this.walk[start]) return start
    let best = Infinity,
      n = -1
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx <= 3; dx++) {
        const i = start + dx + dz * W
        if (!this.walk[i]) continue
        const c = center(i),
          d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2
        if (d < best) {
          best = d
          n = i
        }
      }
    return n
  }
  update(p: Pt) {
    const last = this.closest(p)
    if (last === this.goal || last < 0) return
    this.goal = last
    this.field.fill(-1)
    let end = 0
    this.field[last] = 0
    this.queue[end++] = last
    for (let i = 0; i < end; i++) {
      const at = this.queue[i]
      for (const step of steps) {
        const j = at + step
        if (this.walk[j] && this.field[j] < 0) {
          this.field[j] = this.field[at] + 1
          this.queue[end++] = j
        }
      }
    }
  }
  target(a: Pt, b: Pt): Pt {
    if (this.arena.clear(a, b, this.radius - 0.04)) return b
    let i = this.closest(a)
    if (i < 0 || this.field[i] < 0) return b
    let aim = center(i)
    for (let k = 0; k < 8 && this.field[i] > 0; k++) {
      const j: number = steps.map((n) => n + i).find((n) => this.field[n] === this.field[i] - 1) ?? i
      const c = center(j)
      if (k > 0 && !this.arena.clear(a, c, this.radius - 0.08)) break
      aim = c
      i = j
    }
    return aim
  }
}
