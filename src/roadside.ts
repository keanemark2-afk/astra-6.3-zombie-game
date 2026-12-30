import type { Room } from './residences'
import type { Section } from './routes'
import { rng } from './math'

// A lot describes the solid at ground level, not its overhanging foliage or eaves.
// Open World uses exactly these positions for pedestrians, cars, shots and the map.
export type LotKind =
  | 'house'
  | 'cottage'
  | 'barn'
  | 'mill'
  | 'clock'
  | 'pine'
  | 'tree'
  | 'aspen'
  | 'palm'
  | 'watch'
  | 'tower'
  | 'cactus'
  | 'stone'
  | 'hay'
  | 'lighthouse'
  | 'silo'
  | 'tank'
export type Lot = {
  kind: LotKind
  room?: Room
  x: number
  z: number
  w: number
  d: number
  h: number
  side: number
  seed: number
}
export type Axis = (x: number) => number
export type Tile = { section: Section; x0: number; length: number; axis: Axis; seed: number }
export const middle = (s: Section) => s.part === Math.floor(s.length / 2)
export const railCrossing = (s: Section) => middle(s) && (s.zone === 'farm' || s.zone === 'city')
export const woodland = (zone: Section['zone']) => zone === 'wood' || zone === 'alpine' || zone === 'fall'
export function roadside(tile: Tile, admit?: (lot: Lot) => boolean) {
  const { section, x0, length, axis, seed } = tile
  const zone = section.zone,
    r = rng(seed),
    lots: Lot[] = []
  if (zone === 'bridge' || zone === 'tunnel') return lots
  const add = (kind: LotKind, side: number, a: number, b: number, w: number, d: number, h: number) => {
    const x = x0 - a
    // Buildings are square to the block. Sample the curve at both end walls,
    // keeping the whole footprint outside the shoulder even on an inside turn.
    const z = side * (Math.max(...[-1, 0, 1].map((k) => side * axis(x + k * w * 0.5))) + b)
    const l: Lot = { kind, x, z, w, d, h, side, seed: Math.floor(r() * 0x7fffffff) }
    if (railCrossing(section) && Math.abs(a - length * 0.5) < w / 2 + 4.4 && h > 6) return false
    if (admit && !admit(l)) return false
    if (lots.some((q) => Math.abs(q.x - x) < 0.7 + (q.w + w) / 2 && Math.abs(q.z - z) < 0.65 + (q.d + d) / 2))
      return false
    lots.push(l)
    return true
  }
  for (const side of [-1, 1]) {
    const tree = (a: number, b: number, h: number, kind: LotKind = 'tree') =>
      add(kind, side, a, b, 0.52, 0.52, h)
    const x = (i: number, n: number) => ((i + 0.5) * length) / n
    const right = side < 0
    const first = !section.part
    if (zone === 'suburb') {
      for (let j = 0; j < 5; j++) {
        const a = x(j, 5),
          depth = 19 + r() * 3
        add('house', side, a, depth, 12 + r() * 1.6, 8 + r(), j % 3 === 0 ? 5.86 : 3.6)
        tree(a + 7, 13 + r() * 2, 5.5 + r() * 4)
        if (j % 2) tree(a - 8, depth + 4, 7 + r() * 4, 'pine')
      }
      if (first && right) add('tank', side, 62, 34, 8, 8, 17)
      for (let j = 0; j < 4; j++) {
        add('house', side, x(j, 4), 40 + r() * 2, 13, 10, 4 + r() * 3)
        tree(x(j, 4) - 8, 33, 9 + r() * 6)
      }
    }
    if (zone === 'farm') {
      if (right || section.part % 2) add('mill', side, right ? 23 : 68, 26, 9, 8, 14)
      const at = right ? 72 : 23
      add('barn', side, at, 30, 16, 10, 7)
      add('silo', side, at - 12, 32, 6, 6, 12)
      for (let j = 0; j < 7; j++) {
        const a = x(j, 7)
        if (r() < 0.34) tree(a, 16, 7 + r() * 4, 'tree')
        else add('hay', side, a, 16 + r() * 2, 3.5, 3.5, 1.89)
      }
    }
    if (zone === 'village') {
      for (let j = 0; j < 6; j++) {
        const a = x(j, 6)
        const clock = right && middle(section) && j === 3
        add(
          clock ? 'clock' : 'cottage',
          side,
          a,
          17.7 + r() * 1.7,
          clock ? 11 : 11 + r() * 2,
          9,
          clock ? 16 : 4.9 + r() * 2.6,
        )
        if (j % 2) tree(a - 7.7, 13.4, 5 + r() * 1.7)
      }
      for (let j = 0; j < 5; j++) add('cottage', side, x(j, 5), 34 + r() * 3, 12, 10, 7 + r() * 4)
    }
    if (zone === 'city') {
      for (let j = 0; j < 6; j++) {
        const a = x(j, 6)
        if (railCrossing(section) && Math.abs(a - length / 2) < 10) continue
        add('tower', side, a, 21, 13 + r() * 2, 14, 10 + r() * 26)
        if (j % 2) tree(a - 6, 12.7, 7 + r() * 3, 'palm')
      }
      for (let j = 0; j < 4; j++) add('tower', side, x(j, 4), 46, 20, 18, 22 + r() * 30)
    }
    if (woodland(zone)) {
      const snow = zone === 'alpine'
      if (!snow && middle(section) && right) add('watch', side, 28, 19, 5, 5, 16)
      if (admit && !snow && !right) add('cottage', side, 34, 26, 13, 10, 5.9)
      if (snow && right && !first) add('cottage', side, 63, 21, 13, 10, 6)
      if (snow) for (let i = 0; i < 5; i++) add('stone', side, x(i, 5), 31 + r() * 10, 13, 14, 6 + r() * 15)
      for (let j = 0; j < (admit ? 21 : 40); j++) {
        const a = 2 + r() * (length - 4),
          b = j < 10 ? 12.85 + 4 * r() : 19 + r() * 28
        if (zone === 'fall' && r() > 0.13) tree(a, b, 8 + r() * 8, 'aspen')
        else tree(a, b, snow ? 7 + r() * 10 : 10 + r() * 14, 'pine')
      }
    }
    if (zone === 'coast') {
      if (right && middle(section)) add('lighthouse', side, 48, 24, 7, 7, 23)
      for (let j = 0; j < 8; j++) tree(x(j, 8), 13.7 + r() * 5, 7 + r() * 5, 'palm')
      if (!right) for (let j = 0; j < 4; j++) add('house', side, x(j, 4), 29, 14, 10, 4 + r() * 4)
    }
    if (zone === 'canyon' || zone === 'flats') {
      for (let j = 0; j < 8; j++) {
        tree(x(j, 8), 12.5 + r() * 5, 2 + r() * 4, 'cactus')
        if (zone === 'canyon') add('stone', side, x(j, 8), 23 + r() * 6, 11, 13, 6 + r() * 26)
        else if (j % 3 === 0) add('stone', side, x(j, 8), 23 + r() * 8, 9, 11, 2 + r() * 4)
      }
    }
  }
  // Orchards behind the homes give the rear entrances their own view.
  // Place these last so the trees leave existing houses and paths intact.
  if (admit && (zone === 'suburb' || zone === 'village' || zone === 'city')) {
    for (const side of [-1, 1])
      for (let j = 0; j < 10; j++) {
        const a = 5 + j * 9.4 + r() * 3,
          b = (zone === 'city' ? 61 : 52) + r() * 9
        const x = x0 - a
        if (
          lots.some(
            (q) =>
              q.side === side &&
              q.w >= 5 &&
              Math.abs(q.x - x) < 2.6 &&
              Math.abs(q.z - axis(x) - side * b) < q.d / 2 + 5,
          )
        )
          continue
        add(zone === 'city' ? 'palm' : j % 4 ? 'tree' : 'pine', side, a, b, 0.56, 0.56, 7 + r() * 5)
      }
  }
  return lots
}
