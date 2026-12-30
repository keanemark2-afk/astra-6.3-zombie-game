import { floorPlan, venue, type Residence } from './residences'
import { countySection } from './routes'
import { railCrossing, roadside, woodland, type Lot } from './roadside'
import type { GunID } from './content'
import { Car } from './driving'
import { exitZ, lane, mileage, shoulder, stretch } from './highway'
import type { Pt } from './math'
import { WEST } from './west'

// The two town coordinate systems face each other. Their straight highway
// sections overlap inside the pass, where the simulation changes origin.
export const halfRoute = 2 * stretch
export const divide = WEST.edge - halfRoute
export const crossStreets = [96, 192, 384, 576, 768, 960, 1152, 1344, 1440]
export const bypass = 81
export const boundary = 110
// Open tarmac on the inside of the first bend, entered from the supply road.
export const skidPad = { x: WEST.edge - 228, z: exitZ - 6, w: 72, d: 31 }
export const tunnel = 1440 + 12
export const gantries = [64, 314, 510, 688, 912, 1104, 1282, 1410]
export const opposite = (p: Pt) => ({ x: 2 * divide - p.x, z: 2 * exitZ - p.z })
export function turnAround(p: Pt & { yaw?: number }) {
  Object.assign(p, opposite(p))
  if (p.yaw !== undefined) p.yaw += p.yaw > 0 ? -Math.PI : Math.PI
}

const destinations = [
  ['Last Chance', 'Fuel & repair', 'pickup', 'coyote', 0xff773b],
  ['Skywave', 'Radio station', 'patrol', 'volta', 0x40ffde],
  ['Dust Bowl', 'Bowling alley', 'rally', 'breach', 0xff4c94],
  ['Station 13', 'Fire station', 'patrol', 'breach', 0xff4231],
  ['Orbital', 'Observatory', 'rally', 'coyote', 0xa396ff],
  ['Silver Spur', 'Freight depot', 'pickup', 'volta', 0xffbf3a],
] as const

export function stops(cinema: boolean) {
  return [192, 768, 1344].map((d, i) => {
    const id = i + (cinema ? 3 : 0)
    const [name, service, make, weapon, color] = destinations[id]
    const side = i === 2 || (cinema && i === 1) ? -1 : 1
    const x = WEST.edge - d + 23,
      z = exitZ + side * 55
    return { id, d, x, z, side, name, service, make, weapon, color }
  })
}
export type Stop = ReturnType<typeof stops>[number]
export type CountyBox = {
  x: number
  z: number
  w: number
  d: number
  h: number
  plant?: boolean
  residence?: Residence
  style:
    | 'fence'
    | 'pillar'
    | 'wall'
    | 'counter'
    | 'container'
    | 'tank'
    | 'arch'
    | 'tunnel'
    | 'lamp'
    | 'landscape'
}
export function countyPlan(cinema: boolean) {
  const sites = stops(cinema)
  const boxes: CountyBox[] = []
  const rooms: Residence[] = []
  const put = (style: CountyBox['style'], x: number, z: number, w: number, d: number, h: number) =>
    boxes.push({ style, x, z, w, d, h })
  const strip = (a: number, b: number, z: number, h: number, style: CountyBox['style'] = 'fence') =>
    put(style, WEST.edge - (a + b) / 2, exitZ + z, b - a, 0.45, h)
  for (const side of [-1, 1]) {
    strip(0, 42, side * 9, 1.35)
    strip(42, tunnel, side * boundary, 1.55)
    strip(tunnel, halfRoute + 115, side * 9, 8, 'tunnel')
    for (const d of [42, tunnel])
      put('fence', WEST.edge - d, exitZ + (side * (boundary + 9)) / 2, 0.5, boundary - 9, 1.55)
    for (const d of gantries) {
      const x = WEST.edge - d
      put('pillar', x, lane(x) + side * 10.6, 0.5, 0.5, 8.5)
    }
    // Keep junctions and parking aprons clear, including on the inside of bends.
    for (let d = 48; d < tunnel - 12; d += 32) {
      if (crossStreets.some((n) => Math.abs(n - d) < 12)) continue
      const x = WEST.edge - d
      const clear = (z: number) => !sites.some((s) => Math.abs(x - s.x) < 20 && Math.abs(z - s.z) < 26)
      const pole = lane(x) + side * 10.7
      const zone = countySection(Math.floor(d / 96), cinema).zone
      const height = woodland(zone) || zone === 'farm' ? 1.05 : 8
      if (clear(pole) && gantries.every((n) => Math.abs(n - d) > 8)) put('lamp', x, pole, 0.37, 0.37, height)

      if (d % 96 === 48 && d > 96) put('lamp', x, exitZ + side * (bypass + 7), 0.37, 0.37, height)
    }
  }
  for (const { x, z, side, id } of sites) {
    for (const s of [-1, 1]) {
      put('wall', x + s * 12, z, 0.44, 16, 5)
      for (const k of [-1, 1]) put('wall', x + s * 7.2, z + k * 8, 9.6, 0.44, 5)
      put('counter', x + 7 * s, z + side * 2, 5.8, 1.2, 1)
      put('pillar', x + 11 * s, z - side * 13, 0.4, 0.4, 5)
    }
    put('counter', x + 3.6, z + 4.8 * side, 1.7, 1.2, 0.9)
    put('arch', x + 19, z - side * 6, 4, 4, 9)
    for (let i = 0; i < 4; i++)
      put(
        id % 2 ? 'tank' : 'container',
        x - 42 - i * 8,
        exitZ + side * (53 + (i % 2) * 9),
        6.8,
        3.7,
        id % 2 ? 7 : 3,
      )
  }
  const blocks = Array.from({ length: 16 }, (_, i) => {
    const section = countySection(i, cinema)
    const x0 = WEST.edge - i * 96
    const tile = { section, x0, length: 96, axis: lane, seed: 517 + i * 679 + (cinema ? 739 : 0) }
    if (railCrossing(section)) {
      const x = x0 - 48
      for (const side of [-1, 1])
        for (const z of [14, 51]) put('landscape', x, lane(x) + side * z, 2.1, 1.5, 9.8)
    }
    const available = ({ x, z, w, d }: Lot) => {
      const a = WEST.edge - x,
        y = Math.abs(z - exitZ)
      if (
        Math.abs(x - skidPad.x) < (skidPad.w + w) / 2 + 1 &&
        Math.abs(z - skidPad.z) < (skidPad.d + d) / 2 + 1
      )
        return false
      if (a - w / 2 < 47 || a + w / 2 > tunnel - 5 || y + d / 2 > boundary - 1) return false
      if (crossStreets.some((j) => Math.abs(j - a) < 9 + w / 2) || Math.abs(y - bypass) < 9 + d / 2)
        return false
      if (sites.some((st) => Math.abs(x - st.x) < 23 + w / 2 && Math.abs(z - st.z) < 29 + d / 2)) return false
      if (Math.abs(z - lane(x)) < 11 + d / 2) return false
      return !boxes.some((b) => Math.abs(b.x - x) < 1 + (b.w + w) / 2 && Math.abs(b.z - z) < 1 + (b.d + d) / 2)
    }
    const lots = roadside(tile, available)
    for (const lot of lots) {
      const { kind, x, z, w, d, h } = lot
      const theme = venue(lot, section.zone)
      const residence = theme && Object.assign(lot, { room: floorPlan(lot, theme) })
      if (residence) rooms.push(residence)
      const plant = ['pine', 'tree', 'aspen', 'palm', 'cactus'].includes(kind)
      boxes.push({ style: 'landscape', x, z, w, d, h, plant, residence })
    }
    return { ...tile, lots }
  })
  return { sites, boxes, blocks, rooms }
}
export type CountyPlan = ReturnType<typeof countyPlan>
// The marked drift pad and forecourts have the same grip as the roads.
export function paved(plan: CountyPlan, p: Pt) {
  const d = mileage(p.x),
    offset = Math.abs(p.z - exitZ)
  return (
    Math.abs(p.z - lane(p.x)) <= shoulder ||
    (d >= 96 && d <= 1440 && Math.abs(offset - bypass) <= 6) ||
    (offset <= 87 && crossStreets.some((c) => Math.abs(d - c) <= 6)) ||
    (Math.abs(p.x - skidPad.x) <= skidPad.w / 2 && Math.abs(p.z - skidPad.z) <= skidPad.d / 2) ||
    plan.sites.some((s) => Math.abs(p.x - s.x) <= 19.5 && Math.abs(p.z - s.z + s.side * 4) <= 26)
  )
}
export const countyPlans = [countyPlan(false), countyPlan(true)]
export function countyCars(plan: CountyPlan) {
  const cars: Car[] = []
  for (const site of plan.sites) {
    for (const [j, type] of [
      site.make,
      'car',
      site.make === 'patrol' ? 'pickup' : 'patrol',
      'rally',
    ].entries()) {
      const make = type as Stop['make'] | 'car'
      const pickup = make === 'pickup'
      const x = site.x + [-9, -5, 5, 9][j],
        z = site.z - site.side * 18
      cars.push(
        new Car({
          x,
          z,
          type: make,
          turn: site.side > 0 ? 0 : 2,
          w: pickup ? 2.24 : 2.12,
          d: pickup ? 5.4 : 4.65,
          h: pickup ? 1.89 : make === 'patrol' ? 1.55 : 1.36,
        }),
      )
    }
  }
  return cars
}
export const prize = (s: Stop): Pt & { y: number; weapon: GunID } => ({
  x: s.x + 3.6,
  z: s.z + 4.8 * s.side,
  y: 0.9,
  weapon: s.weapon,
})
