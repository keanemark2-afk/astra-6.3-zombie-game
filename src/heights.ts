import type { Building } from './district'
import { dist, type Pt, type Vec } from './math'
import { roof, storey } from './motel'
import { WEST, venueName } from './west'

export const towerZ = 59,
  half = 6.5,
  depth = 7,
  run = 5,
  top = storey * 3,
  tunnelZ = towerZ + 4.75
export const levelNames = ['B1', 'G', '02', '03', 'RF']
export const payout = 45
export type Piece = {
  x: number
  z: number
  w: number
  d: number
  bottom: number
  top: number
  color: number
  surface: boolean
}
export const flights = [-1, 0, 1, 2].map((level) => ({
  level,
  u: level % 2 === 0 ? -4.25 : -1.75,
  dir: level % 2 === 0 ? 1 : -1,
}))
export function towers(cinema: boolean) {
  const names = cinema ? ['Apollo', 'Neptune', 'Orion', 'Gemini'] : ['Oasis', 'Reef', 'Coral', 'Marina']
  return names.map((name, i) => {
    const x = -33 + i * 16,
      z = towerZ
    const color = [0x32efe2, 0xffae38, 0xff60a6, 0x8baaff][i]
    const pieces: Piece[] = []
    function box(
      u: number,
      v: number,
      w: number,
      d: number,
      bottom: number,
      height: number,
      color: number,
      surface = false,
    ) {
      pieces.push({ x: x + u, z: z + v, w, d, bottom, top: bottom + height, color, surface })
    }
    const wall = cinema ? 0x5a4562 : 0x80534a,
      steel = 0x253945,
      floor = 0x364758
    // Each slab has openings at both the foot and head of a stair.
    for (let level = -1; level <= 3; level++) {
      const y = level * storey
      for (const side of [-1, 1]) {
        box(0, side * 4.75, 13, 4.5, y - 0.16, 0.16, floor, true)
        if (level === 3) {
          box(side * half, 0, 0.14, 14, y, 0.73, steel)
          box(0, side * depth, 13, 0.14, y, 0.73, steel)
        } else {
          if (level === 0) {
            box(-3.15, side * depth, 6.7, 0.2, y, storey, wall)
            box(4.95, side * depth, 3.1, 0.2, y, storey, wall)
            box(1.8, side * depth, 3.2, 0.2, y + 2.83, storey - 2.83, wall, true)
          } else box(0, side * depth, 13, 0.2, y, storey, level < 0 ? steel : wall)
          if (level === -1 && (side === 1 ? i < 3 : i > 0)) {
            box(side * half, -1.75, 0.2, 10.5, y, storey, steel)
            box(side * half, 6.5, 0.2, 1, y, storey, steel)
          } else box(side * half, 0, 0.2, 14, y, storey, level < 0 ? steel : wall)
        }
      }
      box(-6, 0, 1, run, y - 0.16, 0.16, floor, true)
      box(3, 0, 7, run, y - 0.16, 0.16, floor, true)
      if (level === -1) box(-4.25, 0, 2.5, run, y - 0.16, 0.16, floor, true)
      if (level === 3) box(-1.75, 0, 2.5, run, y - 0.16, 0.16, floor, true)
      for (const u of [-5.5, -3, -0.5]) {
        if (level === 3 && u === -0.5) continue
        box(u, 0, 0.16, run, y, level === 3 ? 0.84 : storey, steel)
      }
      // Case plinth with clear approach from the main aisle.
      box(4.76, -1.88, 1.75, 1.12, y, 0.79, steel)
      if (level < 3) box(4.88, 1.99, 2.6, 1.24, y, 1.08, steel)
      if (level === -1 || level === 3) box(0.74, 1.66, 1.02, 1.02, y, 1.6, steel)
    }
    for (const { level, u, dir } of flights) {
      const y = level * storey
      box(u, (dir * run) / 2, 2.5, 0.14, y, storey - 0.2, steel)
      box(u, (-dir * run) / 2, 2.5, 0.14, y + storey, 0.82, steel)
      for (let j = 0; j < 18; j++)
        box(
          u,
          dir * ((j + 0.5) / 18 - 0.5) * run,
          2.5,
          run / 18,
          y + (storey * j) / 18 - 0.16,
          0.16 + storey / 18,
          0x617185,
          true,
        )
    }
    // The unused lane at basement level is under the ground-floor stair.
    box(-4.25, 0, 2.5, 5, -storey, storey, steel)
    if (i < 3) {
      box(8, 4.75, 3, 2.5, -storey - 0.16, 0.16, floor, true)
      box(8, 4.75, 3, 2.5, -0.16, 0.16, steel, true)
      for (const v of [3.5, 6]) box(8, v, 3, 0.18, -storey, storey, steel)
    }
    const station = { x: x + 0.74, z: z + 1.66 }
    return { name, i, x, z, color, pieces, station }
  })
}
export type Tower = ReturnType<typeof towers>[number]
export const towerAt = (blocks: Tower[], p: Pt) =>
  blocks.find((b) => Math.abs(p.x - b.x) <= half && Math.abs(p.z - b.z) <= depth)
export function towerFloor(b: Tower, p: Pt, level: number) {
  const u = p.x - b.x,
    v = p.z - b.z
  if (Math.abs(v) < run / 2 && u > -5.5 && u < -0.5) {
    const left = u < -3
    if (level === 3 && !left) return top
    const dir = left ? 1 : -1
    return (level % 2 === 0) === left ? storey * (level + 0.5 + (dir * v) / run) : NaN
  }
  return storey * level
}

// Every low roof has a ground route for the horde and a player shortcut.
export function skyline(shops: Building[], blocks: Tower[], cinema: boolean) {
  const decks: {
    x: number
    z: number
    y: number
    w: number
    d: number
    name: string
    base: Vec
    landing: Vec
  }[] = []
  function deck(
    name: string,
    x: number,
    z: number,
    y: number,
    w: number,
    d: number,
    side: number,
    along: number,
  ) {
    const base = { x: x + side * (w + 0.86), z: z + along, y: 0 }
    const landing = { x: x + side * (w - 1.12), z: z + along, y }
    const a = { x, z, y, w, d, name, base, landing }
    decks.push(a)
    return a
  }
  const row = shops.map((b) => deck(b.name, b.x, b.z, b.h + 0.3, b.w + 0.29, b.d + 0.29, -1, 2.78))
  const west = deck(venueName(cinema), WEST.x, 0, WEST.roof + 0.35, 6, 8.52, -1, -3.5)
  const shop = deck('Shop', 0, 16.47, 3.45, 3, 2.45, 1, 1.03)
  const east = cinema
    ? deck('Tickets', 13.68, 1.61, 3.53, 2.13, 2.07, -1, 0)
    : deck('Pumps', 16.8, 10.3, 4.87, 3.89, 5.83, -1, -1.15)
  const pads: { from: Vec; to: Vec; label: string }[] = []
  type Roof = Pt & { name: string; y: number }
  function link(a: Roof, x: number, z: number, b: Roof, u: number, v: number) {
    const from = { x: a.x + x, z: a.z + z, y: a.y },
      to = { x: b.x + u, z: b.z + v, y: b.y }
    pads.push({ from, to, label: b.name }, { from: to, to: from, label: a.name })
  }
  const high = blocks.map((b) => ({ ...b, y: top }))
  for (let i = 0; i < 4; i++) {
    const b = row[i]
    link(b, -1.34, b.d - 1.33, high[i], 0.6, -5.53)
    if (i > 0) {
      link(row[i - 1], row[i - 1].w - 1.32, -0.53, b, 1.32 - b.w, -0.53)
      link(high[i - 1], 5.04, 4.74, high[i], -5.04, 4.74)
    }
  }
  link(west, 0, 6.98, row[0], 0, 1.68 - row[0].d)
  link(east, 0.25, cinema ? 1 : 4.34, row[3], 0.15, 1.72 - row[3].d)
  if (cinema) {
    const booth = deck('Projector', 0, 21.73, 6.8, 5.15, 2.48, -1, 0)
    link(shop, -1.22, 1, booth, -1.25, 0)
    link(booth, 1.82, 0.95, row[2], 0, 1.72 - row[2].d)
  } else {
    link(shop, -1.22, 1, row[2], 0, 1.72 - row[2].d)
    link(east, 2.46, -2.25, { x: 22, y: roof, z: 8, name: 'East wing' }, 0, 0)
  }
  return { decks, pads }
}
export type Skyline = ReturnType<typeof skyline>
export const deckAt = (sky: Skyline, p: Pt) =>
  sky.decks.find((b) => p.y === b.y && Math.abs(p.x - b.x) <= b.w && Math.abs(p.z - b.z) <= b.d)

export function ladder(b: Skyline['decks'][number], up: boolean) {
  return {
    action: up ? ('up' as const) : ('down' as const),
    to: up ? b.landing : b.base,
    base: b.base,
    duration: b.y * 0.26 + 0.42,
  }
}
export function skyRoute(sky: Skyline, p: Vec) {
  const pad = sky.pads.find((a) => p.y === a.from.y && dist(p, a.from) < 1.36)
  if (pad)
    return {
      action: 'jump' as const,
      to: pad.to,
      label: pad.label,
      duration: Math.max(0.8, dist(p, pad.to) / 12),
    }
  for (const deck of sky.decks) {
    const up = p.y === 0
    if ((up || p.y === deck.y) && dist(p, up ? deck.base : deck.landing) < 1.12) return ladder(deck, up)
  }
}
