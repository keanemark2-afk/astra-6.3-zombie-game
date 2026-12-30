import { clamp, mod, rng } from './math'

// A tile is 96 m on Route 9 and 100 m on the test road. Sections are specified
// in tiles so scenery, weather, road signs and navigation share the same borders.
export const regions = {
  suburb: {
    name: 'Maple Heights',
    ground: 0x64814c,
    accent: 0xffc468,
    fog: 0xe99476,
    sky: 0x5c9fcb,
    dusk: 0.13,
  },
  farm: { name: 'Golden Acres', ground: 0xbd9047, accent: 0xffdf76, fog: 0xffc981, sky: 0x6cb5dd, dusk: 0.04 },
  village: { name: 'Bellwick', ground: 0x888458, accent: 0xff9d56, fog: 0xff9772, sky: 0xa47dc4, dusk: 0.25 },
  wood: { name: 'Pine Hollow', ground: 0x35563f, accent: 0x78f9b3, fog: 0x6cafa1, sky: 0x50878e, dusk: 0.28 },
  alpine: { name: 'Frostline', ground: 0xe0effa, accent: 0x5adeff, fog: 0x9ccbe1, sky: 0x357fbd, dusk: 0.04 },
  tunnel: { name: 'Summit Pass', ground: 0x353d52, accent: 0x52eae8, fog: 0x2e4158, sky: 0x3878b5, dusk: 0.52 },
  bridge: {
    name: 'Starlight Bridge',
    ground: 0x1e7091,
    accent: 0x64fff1,
    fog: 0x7f9fd4,
    sky: 0x748fda,
    dusk: 0.45,
  },
  city: { name: 'Neon Valley', ground: 0x32354a, accent: 0xff4f93, fog: 0x554880, sky: 0x5e50bc, dusk: 0.91 },
  canyon: {
    name: 'Red Rock Pass',
    ground: 0xb86b41,
    accent: 0xff852d,
    fog: 0xe5855c,
    sky: 0xee7949,
    dusk: 0.08,
  },
  fall: { name: 'Amber Woods', ground: 0x977134, accent: 0xffad43, fog: 0xec9554, sky: 0x709caa, dusk: 0.11 },
  coast: { name: 'Pelican Bay', ground: 0xe4bd87, accent: 0x57e7ff, fog: 0x6ed4df, sky: 0x309aca, dusk: 0 },
  flats: { name: 'Salt Flats', ground: 0xd7b587, accent: 0xff7336, fog: 0xe2957a, sky: 0xbe7469, dusk: 0.12 },
} as const
export type Region = keyof typeof regions
export type Section = { zone: Region; part: number; length: number }
type Itinerary = [Region, number][]
const route = (list: Itinerary) =>
  list.flatMap(([zone, length]) => Array.from({ length }, (_, part): Section => ({ zone, part, length })))
const highway = [
  route([
    ['suburb', 2],
    ['village', 2],
    ['bridge', 2],
    ['wood', 3],
    ['alpine', 3],
    ['tunnel', 1],
    ['fall', 3],
    ['farm', 3],
    ['canyon', 3],
    ['flats', 2],
    ['coast', 3],
    ['city', 3],
    ['bridge', 2],
  ]),
  route([
    ['city', 2],
    ['coast', 2],
    ['bridge', 2],
    ['fall', 3],
    ['village', 3],
    ['wood', 3],
    ['alpine', 3],
    ['tunnel', 2],
    ['canyon', 3],
    ['farm', 3],
    ['suburb', 2],
    ['flats', 2],
    ['bridge', 2],
  ]),
]
export const highwayTiles = highway[0].length
export const freewaySection = (index: number, cinema: boolean) =>
  highway[Number(cinema)][mod(index, highwayTiles)]

const county = [
  route([
    ['suburb', 3],
    ['farm', 3],
    ['village', 3],
    ['wood', 3],
    ['alpine', 3],
    ['tunnel', 1],
  ]),
  route([
    ['city', 3],
    ['coast', 3],
    ['fall', 3],
    ['village', 2],
    ['wood', 2],
    ['alpine', 2],
    ['tunnel', 1],
  ]),
]
export const countySection = (index: number, cinema: boolean) => county[Number(cinema)][clamp(index, 0, 15)]
const drag = route([
  ['city', 2],
  ['suburb', 2],
  ['farm', 3],
  ['village', 2],
  ['fall', 2],
  ['alpine', 3],
  ['bridge', 3],
  ['coast', 3],
])
const battle = route([
  ['suburb', 2],
  ['farm', 3],
  ['village', 3],
  ['wood', 3],
  ['alpine', 3],
  ['tunnel', 2],
  ['bridge', 3],
  ['coast', 2],
  ['canyon', 3],
  ['fall', 3],
  ['city', 3],
])
const tour = route([
  ['suburb', 3],
  ['farm', 4],
  ['village', 3],
  ['wood', 4],
  ['alpine', 4],
  ['tunnel', 2],
  ['fall', 3],
  ['bridge', 4],
  ['coast', 4],
  ['city', 4],
  ['flats', 3],
  ['canyon', 4],
])
export const places: Region[] = [...new Set(tour.map((p) => p.zone))]
const grid = route([['flats', 4]])
export const placeOf = (zone: Region) => places.indexOf(zone)
const sections = new Map(places.map((zone) => [zone, tour.filter((p) => p.zone === zone)]))
const rotate = (order: Region[], by: number) => [...order.slice(by), ...order.slice(0, by)]
function shuffled(order: Region[], random: () => number) {
  const result = order.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1))
    ;[result[i], result[k]] = [result[k], result[i]]
  }
  return result
}
const itinerary = (order: Region[]) => order.flatMap((zone) => sections.get(zone)!)

// Reruns keep the same start and seed. Always move a whole district at
// once so the two ends of a tunnel or bridge can never become separated.
export class TrackRoute {
  private tiles: Section[]
  private order: Region[]
  private trips = new Map<number, Section[]>()
  constructor(
    course: number,
    start?: Region,
    private seed = 0,
  ) {
    this.order = seed ? shuffled(places, rng(seed)) : places
    if (start) this.order = rotate(this.order, this.order.indexOf(start))
    this.tiles = start || seed ? itinerary(this.order) : course === 3 ? battle : course === 2 ? tour : drag
  }
  private continuation(trip: number) {
    const cached = this.trips.get(trip)
    if (cached) return cached
    // Rotate by five stops and shuffle within three groups. The new
    // first three stops (5–7) cannot be the previous last three (9–11).
    // This keeps scenery clear of the rear camera and reuses all meshes.
    const order = rotate(this.order, (5 * trip) % places.length)
    const random = rng(this.seed + Math.imul(trip, 0x9e3779b9))
    const list = itinerary([
      ...shuffled(order.slice(0, 3), random),
      ...shuffled(order.slice(3, -3), random),
      ...shuffled(order.slice(-3), random),
    ])
    if (this.trips.size >= 2) this.trips.delete(this.trips.keys().next().value!)
    this.trips.set(trip, list)
    return list
  }
  at(i: number): Section {
    if (i < 0) return grid[mod(i, grid.length)]
    if (i < this.tiles.length) return this.tiles[i]
    const tile = i - this.tiles.length
    return this.continuation(1 + Math.floor(tile / tour.length))[tile % tour.length]
  }
}
export function crossing(distance: number, span: number) {
  const index = Math.floor(distance / span)
  const f = distance / span - index
  // Cross-fade fog and sky across the middle third on each side of a boundary.
  const left = f < 0.5 ? index - 1 : index
  const u = f < 0.5 ? clamp(f * 1.4 + 0.5, 0, 1) : clamp(f * 1.4 - 0.9, 0, 1)
  return { left, blend: u * u * (3 - 2 * u) }
}
