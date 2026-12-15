import { SOUTH } from './district'
import { clamp, mix, type Pt, type Vec } from './math'
import { WEST } from './west'

// Both wings use local coordinates along the facade (u) and into the building (v).
export const storey = 3.4,
  depth = 7.5,
  run = 5,
  balcony = 2.5,
  lane = 2.5,
  steps = 18
export const wings = [
  { east: false, start: -23, end: 23, stair: 2.5, ladder: -8.5, left: 4, right: 3, first: 1 },
  { east: true, start: -16.5, end: 19, stair: 1.25, ladder: -8.75, left: 2, right: 2, first: 8 },
]
export const roof = 2 * storey
// The north balcony stops short of the east roof, leaving a 2.5 m gap.
export const notch = 19.75
export const jumpPads = [
  { x: 21.75, y: roof, z: -20.6 },
  { x: 21.75, y: roof, z: -14.9 },
]
export type Wing = (typeof wings)[number]
export function world(w: Wing, u: number, v: number) {
  return w.east ? { x: 23 + v, z: u } : { x: u, z: -19 - v }
}
export function rooms(w: Wing) {
  const side = (start: number, end: number, n: number, first: number) => {
    const width = (end - start) / n
    return Array.from({ length: n }, (_, i) => {
      const x = start + width * (i + 0.5)
      return { x, width, door: x - 1.08, number: first + i }
    })
  }
  return [
    ...side(w.start, w.stair - lane * 1.5, w.left, w.first),
    ...side(w.stair + lane * 1.5, w.end, w.right, w.first + w.left),
  ]
}

// A staircase occupies the navigation layer of its lower landing. Each column
// can contain several walkable surfaces, including the roof above the first flight.
export function floorAt(p: Pt, level: number) {
  const w = p.z < -16.5 ? wings[0] : wings[1]
  const u = w.east ? p.z : p.x,
    v = w.east ? p.x - 23 : -19 - p.z
  if (level === 0 && v <= 0 && p.z <= SOUTH && p.x >= WEST.edge && p.x <= 23) return 0
  if (u < w.start || u > w.end || v < -balcony || v > depth) return NaN
  if (level === 2 && !w.east && u > notch && v < 0) return NaN
  const x = u - w.stair
  if (v > 0 && Math.abs(x) < lane * 1.5) {
    if (v >= run) return level === 0 ? NaN : level * storey
    if (x < -lane / 2) return level === 0 ? (storey * v) / run : level === 2 ? 2 * storey : NaN
    if (x > lane / 2) return level === 1 ? storey * (2 - v / run) : NaN
    if (level === 0) return NaN
  }
  return level * storey
}
export function nearestFloor(p: Pt, height: number) {
  let best = NaN,
    gap = Infinity
  for (let i = 0; i < 3; i++) {
    const y = floorAt(p, i)
    if (Math.abs(y - height) < gap) {
      best = y
      gap = Math.abs(y - height)
    }
  }
  return best
}

export type Block = {
  u: number
  v: number
  width: number
  length: number
  bottom: number
  top: number
  color: number
  surface: boolean
}
// Drawing and collision share these walls, lintels, stairs, railings and furniture.
function plan(w: Wing) {
  const blocks: Block[] = []
  function box(
    u: number,
    v: number,
    width: number,
    length: number,
    bottom: number,
    top: number,
    color: number,
    surface = false,
  ) {
    blocks.push({ u, v, width, length, bottom, top, color, surface })
  }
  const mid = (w.start + w.end) / 2,
    span = w.end - w.start,
    a = w.stair
  const wall = 0xb4765a,
    rail = 0x26414b,
    floor = 0x485860
  const slab = (lo: number, hi: number, front: number, back: number, y: number, c = floor) =>
    box((lo + hi) / 2, (front + back) / 2, hi - lo, back - front, y - 0.18, y, c, true)
  box(mid, depth, span, 0.2, 0, roof, wall)
  for (const u of [w.start, w.end]) {
    box(u, depth / 2, 0.2, depth, 0, roof, wall)
    if (!w.east && u === w.end) box(u, -balcony / 2, 0.2, balcony, 0, storey, wall)
    const front = !w.east && u === w.end ? 0 : -balcony
    box(u, (depth + front) / 2, 0.18, depth - front, roof, roof + 0.89, rail)
    box(u, -balcony / 2, 0.13, balcony, storey, storey + 0.91, rail)
  }
  for (const y of [storey, roof]) {
    const end = y === roof && !w.east ? notch : w.end
    slab(w.start, end, -balcony, 0, y)
    if (y === roof) {
      for (const [l, r] of [
        [w.start, w.ladder - 0.6],
        [w.ladder + 0.6, end],
      ])
        box((l + r) / 2, -balcony, r - l, 0.13, y, y + 0.83, rail)
      if (!w.east) {
        box(notch, -balcony / 2, 0.15, balcony, y, y + 0.83, rail)
        box((notch + w.end) / 2, 0, w.end - notch, 0.15, y, y + 0.83, rail)
      }
    } else box(mid, -balcony, span, 0.13, y, y + 0.83, rail)
  }
  box(mid, depth, span, 0.19, roof, roof + 0.89, rail)
  slab(w.start, a + lane / 2, 0, depth, roof)
  slab(a + 1.5 * lane, w.end, 0, depth, roof)
  slab(a + lane / 2, a + 1.5 * lane, run, depth, roof)
  slab(w.start, a - 1.5 * lane, 0, depth, storey)
  slab(a + 1.5 * lane, w.end, 0, depth, storey)
  slab(a - lane / 2, a + lane / 2, 0, run, storey)
  slab(a - 1.5 * lane, a + 1.5 * lane, run, depth, storey)
  for (const dx of [-1.5, 1.5]) box(a + dx * lane, depth / 2, 0.19, depth, 0, roof, wall)
  for (const dx of [-0.5, 0.5]) box(a + dx * lane, run / 2, 0.17, run, 0, roof, 0x38616a)
  // Close unused openings below and above each landing.
  box(a + lane / 2, 0, 2 * lane, 0.19, 0, storey, 0x28414a)
  box(a - lane, 0, lane, 0.13, storey, storey + 0.85, rail)
  box(a + lane, 0, lane, 0.19, storey, roof, 0x28414a)
  for (const dx of [0.5, 1.5]) box(a + dx * lane, run / 2, 0.14, run, roof, roof + 0.84, rail)
  box(a + lane, run, lane, 0.14, roof, roof + 0.84, rail)
  for (let i = 0; i < steps; i++) {
    const v = ((i + 0.5) * run) / steps
    box(a - lane, v, lane, run / steps, 0, (storey * (i + 1)) / steps, 0x62646c, true)
    box(a + lane, run - v, lane, run / steps, storey, storey + (storey * (i + 1)) / steps, 0x62646c, true)
  }
  for (const { x, width, door, number } of rooms(w)) {
    const l = x - width / 2,
      r = x + width / 2
    if (l > w.start + 0.01 && Math.abs(l - a - 1.5 * lane) > 0.01) box(l, depth / 2, 0.18, depth, 0, roof, wall)
    for (const y of [0, storey]) {
      const c = y ? wall : 0x326e70
      box((l + door - 1.04) / 2, 0, door - 1.04 - l, 0.21, y, y + storey, c)
      box((r + door + 1.04) / 2, 0, r - door - 1.04, 0.21, y, y + storey, c)
      box(door, 0, 2.08, 0.21, y + 2.91, y + storey, c, true)
      if (number === 4 && !y) {
        box(x + 0.95, 3.95, 3.25, 0.88, 0, 1.08, 0x70362c)
      } else {
        box(x + 1.15, 5.8, 2.04, 2.86, y, y + 0.71, 0x402939)
        box(x - 0.31, 6.86, 0.78, 0.84, y, y + 0.68, 0x61362c)
      }
    }
  }
  // Low roof vents double as cover.
  for (const u of [w.start + 4, w.end - 4]) box(u, 4.8, 2.65, 1.8, roof, roof + 1.16, 0x52606a)
  return { w, blocks, rooms: rooms(w) }
}
export const lodges = wings.map(plan)

// A panel slides into the wall in the positive u direction. Its moving edge
// is shared by rendering, character collisions, visibility and projectile traces.
export class RoomDoor {
  readonly surface = false
  readonly top: number
  readonly x: number
  readonly z: number
  x1: number
  x2: number
  z1: number
  z2: number
  offset = 0
  private hold = 0
  constructor(
    readonly w: Wing,
    readonly u: number,
    readonly bottom: number,
  ) {
    const p = world(w, u, 0)
    this.x = p.x
    this.z = p.z
    this.top = bottom + 2.91
    this.x1 = p.x - (w.east ? 0.055 : 1.04)
    this.x2 = 2 * p.x - this.x1
    this.z1 = p.z - (w.east ? 1.04 : 0.055)
    this.z2 = 2 * p.z - this.z1
  }
  private distance(p: Vec) {
    if (Math.abs(p.y - this.bottom) > 0.55) return Infinity
    const dx = Math.abs(p.x - this.x),
      dz = Math.abs(p.z - this.z)
    if ((this.w.east ? dz : dx) > 1.19) return Infinity
    return this.w.east ? dx : dz
  }
  update(dt: number, player: Vec, enemies: (Vec & { hp: number })[]) {
    let distance = this.distance(player)
    for (const z of enemies) if (z.hp > 0) distance = Math.min(distance, this.distance(z))
    const before = this.offset
    // Leave the middle of the 2.5 m walkway clear for people passing by.
    const sensor = 1.13
    this.hold = distance < sensor ? 0.52 : Math.max(0, this.hold - dt)
    // A dash can cover the last metre in two simulation steps.
    this.offset = clamp(Math.max((sensor - distance) * 4.95, before + dt * (this.hold ? 15 : -6)), 0, 2.08)
    if (this.w.east) this.z1 = this.z - 1.04 + this.offset
    else this.x1 = this.x - 1.04 + this.offset
    return (before === 0 && this.offset > 0) || (before === 2.08 && this.offset < before)
  }
}
export function guestDoors() {
  return lodges.flatMap(({ w, rooms }) =>
    rooms.flatMap(({ door, number }) =>
      (number === 4 ? [storey] : [0, storey]).map((y) => new RoomDoor(w, door, y)),
    ),
  )
}

export const ladders = wings.map((w) => ({
  bottom: { ...world(w, w.ladder, -balcony - 0.94), y: 0 },
  top: { ...world(w, w.ladder, -balcony + 1.18), y: roof },
  w,
}))
export function crossing(p: Vec) {
  if (p.y === roof) {
    for (let i = 0; i < jumpPads.length; i++) {
      const pad = jumpPads[i]
      if (Math.abs(p.x - pad.x) <= 1.42 && Math.abs(p.z - pad.z) <= 1.61)
        return { action: 'jump' as const, to: jumpPads[1 - i], duration: 0.82 }
    }
  }
  if (p.y !== 0 && p.y !== roof) return
  for (const { bottom, top, w } of ladders) {
    const end = p.y ? top : bottom
    const dx = Math.abs(p.x - end.x),
      dz = Math.abs(p.z - end.z)
    if ((w.east ? dz : dx) <= 1.06 && (w.east ? dx : dz) <= 1.48)
      return {
        action: p.y ? ('down' as const) : ('up' as const),
        to: p.y ? bottom : top,
        base: bottom,
        duration: 1.85,
      }
  }
}
export type Crossing = NonNullable<ReturnType<typeof crossing>> & { from: Vec; elapsed: number }
export function advance(p: Vec, trip: Crossing, dt: number) {
  const { from, to, duration, action } = trip
  trip.elapsed = Math.min(trip.elapsed + dt, duration)
  const t = trip.elapsed / duration
  if (action === 'jump') {
    p.x = mix(from.x, to.x, t)
    p.z = mix(from.z, to.z, t)
    // Longer launch pads need a higher arc to clear rooftop signs.
    const arc = Math.max(1.58 + Math.abs(to.y - from.y) * 0.38, Math.hypot(to.x - from.x, to.z - from.z) * 0.26)
    p.y = mix(from.y, to.y, t) + 4 * arc * t * (1 - t)
  } else {
    // Move outside the balcony before descending. Step over the lip only
    // once both feet have cleared the deck on the way back up.
    const up = action === 'up'
    const h = up ? t : 1 - t
    const bottom = up ? from : to
    const top = up ? to : from
    const blend = (a: number, b: number, c: number) => {
      const f = clamp((h - 0.81) / 0.19, 0, 1)
      return mix(mix(a, b, clamp(h / 0.12, 0, 1)), c, f * f * (3 - 2 * f))
    }
    p.x = blend(bottom.x, trip.base.x, top.x)
    p.z = blend(bottom.z, trip.base.z, top.z)
    p.y = top.y * clamp((h - 0.07) / 0.76, 0, 1)
  }
  if (t === 1) Object.assign(p, to)
  return t === 1
}

export function motelArea(p: Vec) {
  const { w, rooms } = p.z < -16.5 ? lodges[0] : lodges[1]
  const u = w.east ? p.z : p.x,
    v = w.east ? p.x - 23 : -19 - p.z
  if (p.y === roof) return 'ROOF TERRACE'
  if (p.y !== 0 && p.y !== storey) return 'STAIRS'
  if (v < 0) return p.y ? 'UPPER WALKWAY' : ''
  const room = rooms.find((r) => Math.abs(u - r.x) < r.width / 2)
  if (!room) return v >= run ? 'LANDING' : 'UPPER HALL'
  if (room.number === 4 && !p.y) return 'RECEPTION'
  return 'ROOM ' + ((p.y ? 200 : 100) + room.number)
}
