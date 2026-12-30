import type { Lot } from './roadside'
import type { Region } from './routes'
import type { Pt } from './math'

export const venues = {
  home: 'Maple House',
  loft: 'The Loft',
  cafe: 'Honey Café',
  books: 'Night Owl Books',
  flora: 'Wildflower',
  studio: 'Studio Nine',
  hotel: 'Hotel Sol',
  workshop: 'Tool Library',
  hall: 'Clock Hall',
  beacon: 'Harbour Light',
  lodge: 'Pine Lodge',
  farm: 'Farm Market',
}
export type Venue = keyof typeof venues
export type Fixture = 'couch' | 'shelf' | 'counter' | 'bed' | 'plants' | 'bench' | 'table' | 'piano'
export interface Piece {
  x: number
  z: number
  w: number
  d: number
  h: number
  bottom: number
  kind: Fixture | 'wall' | 'upper'
}
export type Room = ReturnType<typeof floorPlan>
export type Residence = Lot & { room: Room }
export const within = (l: Lot, p: Pt) => Math.abs(p.x - l.x) < l.w / 2 && Math.abs(p.z - l.z) < l.d / 2
export const localPoint = (l: Lot, x: number, z: number) => ({ x: l.x + x * l.side, z: l.z + z * l.side })
export function venue(l: Lot, zone: Region): Venue | undefined {
  switch (l.kind) {
    case 'house':
      return zone === 'coast' ? 'loft' : 'home'
    case 'cottage':
      if (zone === 'alpine' || zone === 'wood') return 'lodge'
      if (zone === 'fall') return 'flora'
      return (['home', 'books', 'loft', 'cafe', 'flora', 'studio', 'home'] as const)[l.seed % 7]
    case 'tower':
      return (['hotel', 'studio', 'cafe', 'loft'] as const)[l.seed % 4]
    case 'clock':
      return 'hall'
    case 'barn':
    case 'mill':
      return 'farm'
    case 'lighthouse':
      return 'beacon'
    case 'watch':
      return 'lodge'
    case 'silo':
    case 'tank':
      return 'workshop'
  }
}
// Local -Z is the street. The same portal and furniture dimensions feed rendering,
// pedestrian movement, sight lines and the map. Vehicle barriers keep the full lot.
export function floorPlan(l: Lot, theme: Venue) {
  const { w, d, seed } = l
  const ceiling = l.kind === 'tower' || l.kind === 'barn' ? 4.65 : Math.min(l.h - 0.16, 3.18)
  const gap = w >= 13 ? 1.55 : 1.1
  const pieces: Piece[] = []
  function put(kind: Piece['kind'], x: number, z: number, w: number, d: number, h: number, bottom = 0) {
    pieces.push({ kind, x, z, w, d, h, bottom })
  }
  for (const k of [-1, 1]) {
    put('wall', k * (w / 2 - 0.12), 0, 0.24, d, ceiling)
    for (const end of [-1, 1])
      put('wall', (k * (w / 2 + gap)) / 2, end * (d / 2 - 0.12), w / 2 - gap, 0.24, ceiling)
    put('wall', 0, k * (d / 2 - 0.12), gap * 2, 0.24, ceiling - 2.62, 2.62)
  }
  put('upper', 0, 0, w, d, l.h - ceiling, ceiling)
  const mirror = seed % 2 ? 1 : -1
  const layouts: Record<Venue, Fixture[]> = {
    home: ['couch', 'bed', 'table', 'shelf'],
    loft: ['piano', 'couch', 'bed', 'plants'],
    cafe: ['counter', 'table', 'table', 'bench'],
    books: ['shelf', 'bench', 'counter', 'shelf'],
    flora: ['plants', 'counter', 'plants', 'table'],
    studio: ['piano', 'bench', 'couch', 'shelf'],
    hotel: ['counter', 'plants', 'couch', 'couch'],
    workshop: ['counter', 'shelf'],
    hall: ['bench', 'shelf', 'piano', 'bench'],
    beacon: ['table', 'shelf'],
    lodge: ['couch', 'shelf', 'bed', 'table'],
    farm: ['counter', 'plants', 'shelf', 'plants'],
  }
  const narrow = w <= 8
  const count = Math.min(narrow ? 2 : 4, layouts[theme].length)
  for (let i = 0; i < count; i++) {
    const kind = layouts[theme][i]
    const width = narrow
      ? 0.73
      : kind === 'bed'
        ? 2.12
        : kind === 'table'
          ? 1.54
          : kind === 'shelf'
            ? 0.62
            : 1.16
    const depth = narrow ? 1.96 : kind === 'table' ? 1.58 : Math.min(2.92, d * 0.31)
    const x =
      (w / 2 - width / 2 - (narrow ? 0.32 : kind === 'table' || kind === 'counter' ? 1.68 : 0.36)) *
      (i % 2 ? mirror : -mirror)
    const z = narrow ? 0 : (i < 2 ? -1 : 1) * d * 0.23
    put(
      kind,
      x,
      z,
      width,
      depth,
      kind === 'shelf' ? 2.23 : kind === 'piano' ? 1.38 : kind === 'bed' ? 0.66 : 0.92,
    )
  }
  const palette = seed % 6
  const name = theme === 'home' || theme === 'loft' ? venues[theme] + ' ' + ((seed % 90) + 10) : venues[theme]
  return { pieces, theme, name, ceiling, gap, palette }
}
