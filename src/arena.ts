import type { Collision } from './crash'
import type { CountyPlan } from './county'
import { Car, gates, isVehicle, overlap, type Make } from './driving'
import { exitZ, shoulder, rail, stayOnRoad, junction, lane } from './highway'
import {
  deckAt,
  ladder,
  skyline,
  towers,
  towerAt,
  towerFloor,
  tunnelZ,
  type Skyline,
  type Tower,
} from './heights'
import { STORE } from './shop'
import { district, SOUTH } from './district'
import { caseSites, westTable } from './loot'
import { WEST, venuePlan } from './west'
import { ladders, floorAt, lodges, nearestFloor, storey, world, type RoomDoor } from './motel'
import { clamp, type Pt, type Vec } from './math'

export type Prop =
  | Make
  | 'crate'
  | 'boxes'
  | 'bin'
  | 'planter'
  | 'sign'
  | 'cooler'
  | 'pump'
  | 'wall'
  | 'palm'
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
  const multi = theme === 'motel'
  if (!multi) place('wall', 0, -Z - 1, X * 2, 2, 12)
  place('wall', (WEST.entry + WEST.edge) / 2, -Z - 1, WEST.entry - WEST.edge, 2, 12)
  place('wall', (X + WEST.edge) / 2, SOUTH + 1, X - WEST.edge + 4, 2, 12)
  for (const [a, b] of [
    [-Z, exitZ - shoulder],
    [exitZ + shoulder, SOUTH],
  ])
    place('wall', WEST.edge - 1, (a + b) / 2, 2, b - a, 12)
  place('wall', X + 1, multi ? (Z + SOUTH) / 2 : (SOUTH - Z) / 2, 2, multi ? SOUTH - Z : SOUTH + Z, 12)
  // A clear westbound lane runs from the starter coupe into the circuit.
  place('car', -4.1, 10.05, 2.12, 4.65, 1.34, 1)
  populate(place)
  for (const gate of gates)
    for (const side of [-1, 1])
      place(
        'wall',
        gate.x + (gate.across ? 0 : side * 6.5),
        gate.z + (gate.across ? side * 6.5 : 0),
        0.55,
        0.55,
        5,
      )
  // Pit garages and a fuel island in the infield, with a cut-through between them.
  const bays = [
    { x: -66, z: 5, w: 15, d: 3.2, h: 5 },
    { x: -66, z: 15, w: 15, d: 3.2, h: 5 },
  ]
  if (!multi)
    bays.push({ x: 0, z: 21.73, w: 10.31, d: 5, h: 6.68 }, { x: 13.68, z: 1.61, w: 4.26, d: 4.14, h: 3.53 })
  for (const { x, z, w, d } of bays)
    for (const k of [-1, 1]) {
      place('wall', x + k * (w / 2 - 0.1), z, 0.2, d, 3)
      const span = w / 2 - 1.15
      for (const end of [-1, 1]) place('wall', x + k * (1.15 + span / 2), z + end * (d / 2 - 0.1), span, 0.2, 3)
      if (w > 5) place('wall', x + k * (w / 2 - 0.78), z, 1.18, d - 0.52, 1.6)
    }
  for (const z of [39, 49]) place('pump', -66, z, 1.05, 1.3, 2)
  for (const z of [1, 19, 35, 55])
    for (const x of [-73, -59]) {
      place('planter', x, z, 2.15, 2.15, 0.67)
      place('palm', x, z, 0.46, 0.46, 9)
    }
  place('car', -61, 23, 2.12, 4.65, 1.34, 1)
  place('wagon', -71, 31, 2.14, 4.98, 1.53, 3)
  place('van', -76, 4, 2.15, 5.25, 2.5, 2)
  place('cab', -57, 44, 2.1, 4.72, 1.45, 2)
  place('boxes', -69, 18, 2.2, 1.58, 2.56)
  place('bin', -63, 2, 2.35, 1.4, 1.38)
  place('wall', -41, 26.1, 0.17, 0.17, 7.48)
  const venue = venuePlan(!multi)
  for (const b of [...venue.walls, ...venue.furnishings]) place('wall', b.x, b.z, b.w, b.d, b.h)
  const buildings = district(!multi)
  const blocks = towers(!multi),
    sky = skyline(buildings, blocks, !multi)
  const sites = caseSites(buildings, !multi, blocks)
  for (const b of buildings)
    for (const item of [...b.walls, ...b.counters, ...b.shelves])
      place('wall', item.x, item.z, item.w, item.d, item.h)
  place('wall', westTable.x, westTable.z, westTable.w, westTable.d, westTable.y)
  for (const x of [-25, -9, 7]) place('planter', x, 47.6, 2.3, 2.3, 0.68)
  place('car', -15, 69, 2.12, 4.65, 1.34, 1)
  place('cab', 4, 69.25, 2.12, 4.65, 1.34, 1)
  place('wall', 0, STORE.back - 0.09, STORE.halfWidth * 2, 0.18, 3.16)
  place('van', -28.5, 22.75, 2.15, 5.25, 2.5, 1)
  place('cab', -11.8, 24.35, 2.1, 4.72, 1.45, 3)
  place('wagon', 12.75, 22.2, 2.14, 4.98, 1.53, 1)
  place('bin', -24.8, 42.3, 2.35, 1.4, 1.38)
  place('boxes', 6.7, 43.35, 2.2, 1.58, 2.56)
  for (const x of [-21, 18.8]) {
    place('planter', x, 22, 2.5, 2.5, 0.67)
    place('palm', x, 22, 0.42, 0.42, 9)
  }
  if (multi) {
    place('wagon', -28.6, -13.2, 2.14, 4.98, 1.53, 1)
    place('boxes', -36.2, -13.9, 2.2, 1.58, 2.56)
    place('cab', -34.5, 13.1, 2.1, 4.72, 1.45, 3)
    place('planter', -26.5, 14.4, 2.5, 2.5, 0.67)
    place('palm', -26.5, 14.4, 0.42, 0.42, 9)
  } else {
    place('van', -34.6, -13.45, 2.15, 5.34, 2.53, 1)
    place('crate', -27.5, -14, 1.36, 1.36, 1.36)
    place('car', -29.3, 13.3, 2.12, 4.65, 1.34, 3)
    place('boxes', -36.4, 13.1, 2.2, 1.58, 2.56)
  }
  const { halfWidth, front, counter, back } = STORE
  for (const side of [-1, 1])
    place('wall', side * (halfWidth - 0.1), (front + back) / 2, 0.2, back - front, 3.4)
  place('wall', 0, (counter + back) / 2, halfWidth * 2, back - counter, 1.05)
  const fleet = () => props.filter(isVehicle).map((b) => new Car(b))
  const fixed = props.filter((b) => !isVehicle(b))
  const solids = fixed
    .filter((b) => b.type !== 'booth')
    .map((b) => ({
      x1: b.x1,
      x2: b.x2,
      z1: b.z1,
      z2: b.z2,
      bottom: 0,
      top: b.h,
      surface: false,
    }))
  for (const { x, z, w, d, h } of bays)
    solids.push({
      x1: x - w / 2,
      x2: x + w / 2,
      z1: z - d / 2,
      z2: z + d / 2,
      bottom: 3,
      top: h,
      surface: true,
    })
  // The camera and shots see the gantries. Walking and driving pass under them.
  for (const { x, z, across } of gates) {
    const w = across ? 0.36 : 6.81,
      d = across ? 6.81 : 0.36
    solids.push({ x1: x - w, x2: x + w, z1: z - d, z2: z + d, bottom: 4.2, top: 5.44, surface: true })
  }
  for (const x of [-6.68, 6.68])
    solids.push({ x1: x - 3.11, x2: x + 3.11, z1: 14.57, z2: 14.89, bottom: 2.94, top: 4.35, surface: true })
  solids.push({
    x1: -halfWidth,
    x2: halfWidth,
    z1: front - 0.4,
    z2: back,
    bottom: 3.15,
    top: 3.45,
    surface: true,
  })
  solids.push({
    x1: WEST.x - WEST.halfWidth - 0.6,
    x2: WEST.x + WEST.halfWidth + 0.6,
    z1: -WEST.halfDepth - 0.6,
    z2: WEST.halfDepth + 0.6,
    bottom: WEST.roof - 0.24,
    top: WEST.roof + 0.35,
    surface: true,
  })
  for (const { x, z, w, d, h } of buildings)
    solids.push({
      x1: x - w - 0.4,
      x2: x + w + 0.4,
      z1: z - d - 0.4,
      z2: z + d + 0.4,
      bottom: h - 0.22,
      top: h + 0.3,
      surface: true,
    })
  if (multi) {
    for (const { w, blocks } of lodges)
      for (const b of blocks) {
        const p = world(w, b.u, b.v)
        const dx = (w.east ? b.length : b.width) / 2,
          dz = (w.east ? b.width : b.length) / 2
        solids.push({
          x1: p.x - dx,
          x2: p.x + dx,
          z1: p.z - dz,
          z2: p.z + dz,
          bottom: b.bottom,
          top: b.top,
          surface: b.surface,
        })
      }
    // The gas station canopy is above the courtyard paths.
    solids.push({ x1: 12.9, x2: 20.7, z1: 4.45, z2: 16.15, bottom: 4.2, top: 4.87, surface: true })
  }
  for (const building of blocks)
    for (const { x, z, w, d, bottom, top, surface } of building.pieces)
      solids.push({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2, bottom, top, surface })
  for (const b of buildings) {
    const x = b.x + 0.33 * b.w,
      z = b.z + 2.25
    solids.push({
      x1: x - 1.62,
      x2: x + 1.62,
      z1: z - 1.21,
      z2: z + 1.21,
      bottom: b.h + 0.3,
      top: b.h + 1.09,
      surface: false,
    })
  }
  solids.push({ x1: -73.5, x2: -58.5, z1: 3.4, z2: 16.6, bottom: 5, top: 6.65, surface: true })
  solids.push({ x1: -72, x2: -60, z1: 36, z2: 52, bottom: 4.6, top: 5.25, surface: true })
  const doors: Pt[] = [
    { x: -2, z: -18.25 },
    { x: 2.9, z: -18.25 },
    { x: 9, z: -18.25 },
    { x: -14, z: -18.25 },
    { x: -22, z: -8.3 },
    { x: -22, z: 2.5 },
    { x: -22, z: 15.5 },
    { x: -11, z: 18.25 },
    { x: 4.3, z: 18.25 },
    { x: 12, z: 18.25 },
    { x: 22.2, z: 10.1 },
    { x: 22.2, z: -0.6 },
    { x: 22.2, z: -10.4 },
    { x: 19, z: -18.25 },
    { x: -26, z: -18.1 },
    { x: -40, z: -10.5 },
    { x: -40, z: 10.5 },
    { x: -29, z: 18.1 },
    { x: -40, z: 24 },
    { x: -40, z: 42.5 },
    { x: -31, z: 46 },
    { x: -16, z: 46 },
    { x: 2, z: 46 },
    { x: 18, z: 46 },
    { x: 22, z: 39 },
    { x: 22, z: 24 },
    { x: -9, z: 32 },
    { x: 7, z: 30 },
  ]
  for (const x of [-40, -25, -9, 7, 22]) doors.push({ x, z: 71 }, { x, z: 50 })
  for (const x of [-89, -55]) for (const z of [-16, 8, 29, 50, 70]) doors.push({ x, z })
  doors.push({ x: -66, z: 26 }, { x: -69, z: 57 })
  // Keep vehicles outside interiors and away from the foot of each ladder.
  const barriers = fixed.map((b) => ({ x: b.x, z: b.z, w: b.w / 2, l: b.d / 2 }))
  for (const { x, z, w, d } of bays) barriers.push({ x, z, w: w / 2, l: d / 2 })
  for (const b of buildings) barriers.push({ x: b.x, z: b.z, w: b.w, l: b.d })
  for (const b of blocks) barriers.push({ x: b.x, z: b.z, w: 6.5, l: 7 })
  barriers.push(
    { x: WEST.x, z: 0, w: WEST.halfWidth, l: WEST.halfDepth },
    { x: 0, z: (STORE.front + STORE.back) / 2, w: halfWidth, l: (STORE.back - STORE.front) / 2 },
  )
  if (multi) barriers.push({ x: 0, z: -20, w: X, l: 1 }, { x: X + 1, z: 0, w: 1, l: Z })
  for (const p of [...sky.decks.map((d) => d.base), ...(multi ? ladders.map((d) => d.bottom) : [])])
    barriers.push({ x: p.x, z: p.z, w: 0.58, l: 0.58 })
  const contact = (car: Car, cars: Car[], county?: CountyPlan): Collision | undefined => {
    if (county && car.x < WEST.edge + 4) {
      for (const box of county.boxes) {
        const hit = overlap(car, box, box.w / 2, box.d / 2)
        if (hit) return hit
      }
      for (const building of county.sites) {
        const hit = overlap(car, building, 12, 8)
        if (hit) return hit
      }
    } else if (car.x <= WEST.edge) {
      const wall = rail(car)
      if (wall) return wall
    }
    if (car.x > WEST.edge - 5)
      for (const b of barriers) {
        const hit = overlap(car, b, b.w, b.l)
        if (hit) return hit
      }
    for (const b of cars)
      if (b !== car && car.air < b.air + b.h && b.air < car.air + car.h) {
        const hit = overlap(car, b, b.w, b.l, b.yaw)
        if (hit) return { ...hit, other: b }
      }
  }
  const collision = (panels: RoomDoor[], cars: Car[] = fleet(), county?: CountyPlan) => {
    const geometry = [...solids, ...panels]
    if (county) {
      for (const { x, z, w, d, h, residence } of county.boxes) {
        if (residence) {
          for (const piece of residence.room.pieces) {
            const cx = x + residence.side * piece.x,
              cz = z + residence.side * piece.z
            geometry.push({
              x1: cx - piece.w / 2,
              x2: cx + piece.w / 2,
              z1: cz - piece.d / 2,
              z2: cz + piece.d / 2,
              bottom: piece.bottom,
              top: piece.bottom + piece.h,
              surface: piece.bottom > 0,
            })
          }
          continue
        }
        geometry.push({
          x1: x - w / 2,
          x2: x + w / 2,
          z1: z - d / 2,
          z2: z + d / 2,
          bottom: 0,
          top: h,
          surface: false,
        })
      }
      for (const { x, z } of county.sites)
        geometry.push({ x1: x - 12, x2: x + 12, z1: z - 8, z2: z + 8, bottom: 4.8, top: 5.4, surface: true })
    }
    return collisions(multi, geometry, blocks, sky, cars, !!county)
  }
  return {
    name,
    theme,
    props,
    doors,
    multi,
    buildings,
    blocks,
    sky,
    sites,
    fleet,
    contact,
    collision,
    ...collision([]),
  }
}
interface Solid {
  x1: number
  x2: number
  z1: number
  z2: number
  bottom: number
  top: number
  surface: boolean
}
function collisions(multi: boolean, solids: Solid[], blocks: Tower[], sky: Skyline, cars: Car[], open = false) {
  // Layer -1 is shared by the four cellars and the utility passage.
  function surfaceAt(p: Pt, level: number) {
    if (p.x < WEST.edge) return level === 0 && (open || Math.abs(p.z - lane(p.x)) <= shoulder) ? 0 : NaN
    if (p.z >= 52 && p.z <= 66) {
      const tower = towerAt(blocks, p)
      if (tower) return towerFloor(tower, p, level)
      if (level === -1 && Math.abs(p.z - tunnelZ) <= 1.25 && p.x > -33 && p.x < 15) return -storey
    }
    if (level < 0 || level > 2) return NaN
    if (level === 1) {
      const b = sky.decks.find((b) => Math.abs(p.x - b.x) <= b.w && Math.abs(p.z - b.z) <= b.d)
      if (b) return b.y
    }
    return multi ? floorAt(p, level) : level === 0 ? 0 : NaN
  }
  function floorNear(p: Pt, y: number) {
    if (p.x < WEST.edge) return surfaceAt(p, 0)
    if (p.z < 51 || p.z > 67) {
      if (y !== 0 && deckAt(sky, p)) return y
      return multi ? nearestFloor(p, y) : 0
    }
    if (y === 0 && !towerAt(blocks, p)) return 0
    let best = NaN,
      gap = Infinity
    for (let level = -1; level <= 3; level++) {
      const h = surfaceAt(p, level)
      if (Math.abs(h - y) < gap) {
        best = h
        gap = Math.abs(h - y)
      }
    }
    return best
  }

  const walls = solids.filter((b) => !b.surface)
  // The new blocks are far from the original arena. Keep their geometry out of
  // the inner collision loop until a character or ray enters their district.
  const north = walls.filter((b) => b.z1 < 51),
    south = walls.filter((b) => b.z2 > 49)
  const northSolids = solids.filter((b) => b.z1 < 51)
  const circuitWalls = walls.filter((b) => b.x1 < WEST.lot + 1)
  // Short casts dominate navigation. Index the long county by overlapping
  // strips so a street crossing doesn't test the walls of every house.
  const strips = new Map<number, { walls: Solid[]; solids: Solid[] }>()
  if (open)
    for (const b of solids) {
      for (let i = Math.floor((b.x1 - 1) / 32); i <= Math.floor((b.x2 + 1) / 32); i++) {
        let cell = strips.get(i)
        if (!cell) strips.set(i, (cell = { walls: [], solids: [] }))
        cell.solids.push(b)
        if (!b.surface) cell.walls.push(b)
      }
    }
  const nearby = (p: Pt, r: number) => {
    if (open && r <= 1) return strips.get(Math.floor(p.x / 32))?.walls ?? []
    return p.x < WEST.lot ? circuitWalls : p.z < 50 ? north : south
  }
  function free(p: Pt, r: number) {
    const y = p.y ?? 0
    if (!open && p.x < WEST.edge + r && Math.abs(p.z - lane(p.x)) > shoulder - r) return false
    if (
      floorNear(p, y) !== y ||
      (!multi && p.x >= WEST.edge && (p.x > X - r || p.z < -Z + r || p.z > SOUTH - r))
    )
      return false
    if (
      y === 0 &&
      cars.some(
        (car) => !car.occupied && Math.abs(car.x - p.x) < 4 && Math.abs(car.z - p.z) < 4 && car.distance(p) < r,
      )
    )
      return false
    return !nearby(p, r).some(
      (b) =>
        p.x >= b.x1 - r &&
        p.x <= b.x2 + r &&
        p.z >= b.z1 - r &&
        p.z <= b.z2 + r &&
        y + 0.45 < b.top &&
        y + 1.85 > b.bottom &&
        (p.x - clamp(p.x, b.x1, b.x2)) ** 2 + (p.z - clamp(p.z, b.z1, b.z2)) ** 2 < r * r,
    )
  }
  function slide(p: Pt, dx: number, dz: number, r: number) {
    // Fast dashes and stacked impulses must never skip over a thin door or wall.
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / Math.max(0.05, r * 0.9)))
    for (let i = 0; i < steps; i++) slideStep(p, dx / steps, dz / steps, r)
  }
  function slideStep(p: Pt, dx: number, dz: number, r: number) {
    const y = p.y ?? 0,
      oldX = p.x,
      oldZ = p.z
    p.x += dx
    p.z += dz
    for (const b of nearby(p, r)) {
      if (
        p.x < b.x1 - r ||
        p.x > b.x2 + r ||
        p.z < b.z1 - r ||
        p.z > b.z2 + r ||
        y + 0.45 >= b.top ||
        y + 1.85 <= b.bottom
      )
        continue
      const x = p.x - clamp(p.x, b.x1, b.x2),
        z = p.z - clamp(p.z, b.z1, b.z2)
      const sq = x * x + z * z
      if (sq < r * r && sq > 0) {
        const n = r / Math.sqrt(sq) - 1
        p.x += x * n
        p.z += z * n
      }
    }
    if (y === 0) for (const car of cars) if (!car.occupied) car.separate(p, r)
    if (!open && p.x < WEST.edge) stayOnRoad(p, r)
    if (multi || p.z >= 51 || y !== 0) {
      const height = floorNear(p, y)
      if (Math.abs(height - y) <= 0.45) p.y = height
      else {
        p.x = oldX
        p.z = oldZ
      }
    }
  }
  // The same slab test supplies impact distance, ricochet normal and ground impacts.
  function trace(o: Vec, d: Vec, max: number, pad = 0, floor = true, walking = false, observer?: Car) {
    let normal: { x: number; z: number } | undefined
    let t = max,
      axis = -1
    if (floor && d.y < 0 && o.y >= 0) {
      const ground = Math.max(0, (pad - o.y) / d.y)
      if (ground < t && !towerAt(blocks, { x: o.x + d.x * ground, z: o.z + d.z * ground })) {
        t = ground
        axis = 1
      }
    }
    const ix = 1 / (d.x || 1e-10),
      iy = 1 / (d.y || 1e-10),
      iz = 1 / (d.z || 1e-10)
    const local = Math.max(o.z, o.z + d.z * t) + pad < 51
    const west = walking && Math.max(o.x, o.x + d.x * t) + pad < WEST.lot
    const cell =
      open && pad <= 1 && Math.floor(o.x / 32) === Math.floor((o.x + d.x * t) / 32)
        ? strips.get(Math.floor(o.x / 32))
        : undefined
    const candidates = cell
      ? walking
        ? cell.walls
        : cell.solids
      : west
        ? circuitWalls
        : walking
          ? local
            ? north
            : walls
          : local
            ? northSolids
            : solids
    for (const b of candidates) {
      if (
        (d.x >= 0
          ? b.x2 + pad < o.x || b.x1 - pad > o.x + d.x * t
          : b.x1 - pad > o.x || b.x2 + pad < o.x + d.x * t) ||
        (d.z >= 0
          ? b.z2 + pad < o.z || b.z1 - pad > o.z + d.z * t
          : b.z1 - pad > o.z || b.z2 + pad < o.z + d.z * t)
      )
        continue
      const lo = b.bottom - (walking ? 0 : pad),
        hi = b.top + (walking ? 0 : pad)
      const x = ((ix > 0 ? b.x1 - pad : b.x2 + pad) - o.x) * ix
      const z = ((iz > 0 ? b.z1 - pad : b.z2 + pad) - o.z) * iz
      const y = ((iy > 0 ? lo : hi) - o.y) * iy
      const near = Math.max(x, z, y)
      if (near > t) continue
      const far = Math.min(
        ((ix > 0 ? b.x2 + pad : b.x1 - pad) - o.x) * ix,
        ((iz > 0 ? b.z2 + pad : b.z1 - pad) - o.z) * iz,
        ((iy > 0 ? hi : lo) - o.y) * iy,
      )
      if (far >= Math.max(near, 0)) {
        t = Math.max(near, 0)
        axis = near === x ? 0 : near === y ? 1 : 2
      }
    }
    if ((o.y <= 3 + pad || o.y + d.y * t <= 3 + pad) && (o.y >= -pad || o.y + d.y * t >= -pad))
      for (const car of cars) {
        if (
          car === observer ||
          car.occupied ||
          Math.abs(car.x - o.x - d.x * t * 0.5) > 3 + pad * 2 + Math.abs(d.x * t * 0.5) ||
          Math.abs(car.z - o.z - d.z * t * 0.5) > 3 + pad * 2 + Math.abs(d.z * t * 0.5)
        )
          continue
        const hit = car.trace(o, d, t, pad, walking)
        if (hit) {
          t = hit.t
          axis = hit.axis
          normal = hit.normal
        }
      }
    return normal ? { t, axis, normal } : { t, axis }
  }
  function visible(a: Vec, b: Vec, observer?: Car) {
    return trace(a, { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, 1, 0, false, false, observer).axis === -1
  }
  function clear(a: Pt, b: Pt, r: number, y = 0.5) {
    const dy = (b.y ?? 0) - (a.y ?? 0)
    // Path shortcuts stay on a single surface. Sight lines may cross storeys.
    if (r && Math.abs(dy) > 0.01) return false
    if (
      trace({ x: a.x, y: (a.y ?? 0) + y, z: a.z }, { x: b.x - a.x, y: dy, z: b.z - a.z }, 1, r, false, !!r)
        .axis !== -1
    )
      return false
    // Straight shortcuts must not walk across an open stairwell or between roofs.
    if (r && ((Math.max(a.x, b.x) > WEST.lot && Math.max(a.z, b.z) > 51) || (a.y ?? 0) > 0)) {
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.42)
      for (let i = 1; i < steps; i++) {
        const p = { x: a.x + ((b.x - a.x) * i) / steps, z: a.z + ((b.z - a.z) * i) / steps, y: a.y ?? 0 }
        if (floorNear(p, p.y) !== p.y) return false
      }
    }
    return true
  }
  return { free, slide, trace, clear, visible, surfaceAt }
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
  place('van', -17.4, 14.55, 2.15, 5.25, 2.5)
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
  place('cooler', 19.5, -4.8, 1.3, 1, 2.23, 3)
  place('cab', 6.8, 14.4, 2.06, 4.68, 1.4, 3)
  place('block', -3.6, -14.1, 3.62, 0.76, 0.93)
}

function driveIn(place: Placer) {
  // Staggered parking rows flank the projection lane and the ticket booth.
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
  place('van', -8.65, 14.55, 2.15, 5.34, 2.53)
  place('wagon', -13.54, 14.48, 2.14, 4.96, 1.53)
  place('cab', 5.52, 11.82, 2.1, 4.71, 1.41)
  place('car', 16.24, 12.54, 2.12, 4.65, 1.34, 3)
  place('block', 10.05, 14.15, 3.88, 0.75, 0.96, 1)
  place('cooler', -21.96, 6.25, 1.3, 1, 2.23, 1)
  place('cooler', 22.1, -5.82, 1.3, 1, 2.23, 3)
}

export const MOTEL = buildLayout('Sunset Motel', 'motel', motel)
export const CINEMA = buildLayout('Midnight Drive-In', 'cinema', driveIn)
export const ARENAS = [MOTEL, CINEMA]
export type Layout = typeof MOTEL
// Sample walkable surfaces every half metre. Connect adjacent columns only
// where their heights meet, so a chase can cross landings but never a ceiling.
const W = (31 - WEST.edge) * 2,
  H = (SOUTH + 27) * 2,
  plane = W * H
const grid = (p: Pt) =>
  clamp(Math.floor((p.x - WEST.edge) * 2), 0, W - 1) + clamp(Math.floor((p.z + 27) * 2), 0, H - 1) * W
const offsets = [1, -1, W, -W]
function graph(arena: Layout, radius: number) {
  const nav = arena.collision([], [])
  const layers = 5
  const size = plane * layers,
    nodes: (Vec | undefined)[] = new Array(size)
  const edges = new Int32Array(size * 5).fill(-1)
  for (let cell = 0; cell < plane; cell++) {
    const x = (cell % W) * 0.5 + WEST.edge + 0.25,
      z = Math.floor(cell / W) * 0.5 - 27 + 0.25
    for (let level = 0; level < layers; level++) {
      const y = arena.surfaceAt({ x, z }, level - 1)
      if (Number.isFinite(y) && nav.free({ x, y, z }, radius)) nodes[cell + level * plane] = { x, y, z }
    }
  }
  nodes.forEach((node, i) => {
    if (!node) return
    for (let j = 0; j < 4; j++)
      for (let level = 0; level < layers; level++) {
        const next = (i % plane) + offsets[j] + level * plane,
          neighbor = nodes[next]
        if (neighbor && Math.abs(neighbor.y - node.y) < 0.45 && Math.abs(neighbor.x - node.x) < 1)
          edges[5 * i + j] = next
      }
  })
  // A fifth edge is a climb. Walkers follow it as a timed animation.
  const climbs = new Map<number, ReturnType<typeof ladder>>()
  for (const deck of arena.sky.decks) {
    const ground = grid(deck.base) + plane,
      upper = grid(deck.landing) + plane * 2
    if (!nodes[ground] || !nodes[upper]) throw Error('Unreachable ladder at ' + deck.name)
    edges[ground * 5 + 4] = upper
    edges[upper * 5 + 4] = ground
    climbs.set(ground, ladder(deck, true))
    climbs.set(upper, ladder(deck, false))
  }
  return { nodes, edges, climbs }
}
const graphs = new Map<Layout, Map<number, ReturnType<typeof graph>>>()
export class Flow {
  private goal = -1
  private blocked = new Uint8Array(plane * 5)
  private clear: Layout['clear']
  private nodes: (Vec | undefined)[]
  private climbs: ReturnType<typeof graph>['climbs']
  private edges: Int32Array
  private queue: Uint32Array
  private field: Int16Array
  constructor(
    private radius = 0.42,
    arena: Layout = MOTEL,
    private cars: Car[] = arena.fleet(),
  ) {
    if (!graphs.has(arena)) graphs.set(arena, new Map())
    const cache = graphs.get(arena)!
    if (!cache.has(radius)) cache.set(radius, graph(arena, radius))
    const { nodes, edges, climbs } = cache.get(radius)!
    this.climbs = climbs
    this.nodes = nodes
    this.edges = edges
    this.queue = new Uint32Array(nodes.length)
    this.field = new Int16Array(nodes.length)
    this.clear = arena.collision([], this.cars).clear
    this.refresh()
  }
  // The walkable graph is shared. Repaint only ground cells under parked cars per run.
  refresh() {
    this.goal = -1
    this.blocked.fill(0)
    for (const car of this.cars) {
      if (car.occupied || car.x < WEST.edge - 4) continue
      const center = grid(car) + plane
      for (let dz = -8; dz <= 8; dz++)
        for (let dx = -8; dx <= 8; dx++) {
          const index = center + dx + dz * W
          const p = this.nodes[index]
          if (p && p.y === 0 && car.distance(p) < this.radius) this.blocked[index] = 1
        }
    }
  }
  private closest(p: Pt) {
    const start = grid(p),
      y = p.y ?? 0
    let best = Infinity,
      n = -1
    for (let base = start; base < this.nodes.length; base += plane) {
      const center = this.nodes[base]
      if (center && !this.blocked[base] && Math.abs(center.y - y) < 0.45) return base
      for (let dz = -3; dz <= 3; dz++)
        for (let dx = -3; dx <= 3; dx++) {
          const i = base + dx + dz * W,
            c = this.nodes[i]
          if (!c || this.blocked[i] || Math.abs(c.y - y) > 1) continue
          const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2 + (c.y - y) ** 2
          if (d < best) {
            best = d
            n = i
          }
        }
    }
    return n
  }
  update(p: Pt) {
    if (p.x < WEST.edge) p = junction
    const last = this.closest(p)
    if (last === this.goal || last < 0) return
    this.goal = last
    this.field.fill(-1)
    let end = 0
    this.field[last] = 0
    this.queue[end++] = last
    for (let i = 0; i < end; i++) {
      const at = this.queue[i]
      for (let k = at * 5; k < at * 5 + 5; k++) {
        const j = this.edges[k]
        if (j >= 0 && !this.blocked[j] && this.field[j] < 0) {
          this.field[j] = this.field[at] + 1
          this.queue[end++] = j
        }
      }
    }
  }
  target(a: Pt, b: Pt): Pt & { climb?: ReturnType<typeof ladder> } {
    // Outside town, steer along the highway without growing the navigation grid.
    if (a.x < WEST.edge || b.x < WEST.edge) {
      if (a.x < WEST.edge || (Math.abs(a.z - exitZ) < shoulder && a.x < WEST.edge + 5)) {
        const end = b.x < WEST.edge ? b : junction
        const x = clamp(end.x, a.x - 13, a.x + 13)
        if (Math.abs(a.x - end.x) > 13) return { x, z: lane(x) }
        if (this.clear(a, end, this.radius - 0.04)) return end
        if (a.x < WEST.edge) {
          const car = this.cars.find((c) => !c.occupied && Math.abs(c.x - a.x) < 6 && c.distance(a) < 1.8)
          if (car) return { x: a.x, z: lane(a.x) + (car.z > lane(a.x) ? -5 : 5) }
          return end
        }
      }
      if (b.x < WEST.edge) b = junction
    }
    if (this.clear(a, b, this.radius - 0.04)) return b
    let i = this.closest(a)
    if (i < 0 || this.field[i] < 0) return b
    let aim = this.nodes[i]!
    for (let k = 0; k < 8 && this.field[i] > 0; k++) {
      const climb = this.climbs.get(i)
      if (climb && this.field[this.edges[i * 5 + 4]] === this.field[i] - 1) {
        if (k === 0) return { ...aim, climb }
        break
      }
      let j = i
      for (let e = i * 5; e < i * 5 + 4; e++) {
        const next = this.edges[e]
        if (next >= 0 && this.field[next] === this.field[i] - 1) {
          j = next
          break
        }
      }
      const c = this.nodes[j]!
      if (k > 0 && !this.clear(a, c, this.radius - 0.08)) break
      aim = c
      i = j
    }
    return aim
  }
}
