import type { Pt } from './math'

export const SOUTH = 73
export const streetName = (cinema: boolean) => (cinema ? 'Moonlight Row' : 'Palm Avenue')

const motelShops = [
  ['wash', 'Spin City', '24 HOUR LAUNDRY', '#80faff', 0x287497],
  ['clinic', 'Remedy', 'PHARMACY', '#72ffac', 0x19685c],
  ['records', 'Vinyl Club', 'RECORDS  &  TAPES', '#ff6cb4', 0x8b3857],
  ['market', 'Quick Mart', 'OPEN 24 HOURS', '#ffca5b', 0xc24e2f],
] as const
const cinemaShops = [
  ['tires', 'Pit Stop', 'AUTO SERVICE', '#ff7852', 0x9c3827],
  ['cream', 'Frost Pop', 'ICE CREAM', '#ff8be8', 0x644195],
  ['video', 'Rewind', 'VIDEO RENTAL', '#ffde50', 0x295ba6],
  ['pins', 'Lucky Lanes', 'BOWLING', '#54edff', 0x206a83],
] as const

// Each footprint feeds movement, sight lines, the three-dimensional shop and the floor plan.
export function district(cinema: boolean) {
  return (cinema ? cinemaShops : motelShops).map(([kind, name, caption, neon, paint], i) => {
    const x = -33 + 16 * i,
      z = [34, 35.5, 36.5, 34.5][i]
    const w = [5.9, 5, 6, 5.5][i],
      d = [6, 6.5, 6, 6.5][i]
    const h = [4.1, 3.8, 4.5, 4][i],
      entry = i === 0 ? 2.85 : 1.95
    const walls = [],
      counters = [],
      shelves = []
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const gap = end < 0 ? entry : 1.45
        walls.push(
          { x: x + (side * (w + gap)) / 2, z: z + end * d, w: w - gap, d: 0.24, h },
          { x: x + side * w, z: z + (end * (d + 1.5)) / 2, w: 0.24, d: d - 1.5, h },
        )
      }
      const hand = side * (i % 2 === 0 ? 1 : -1)
      const across = i === 1 || i === 2
      counters.push({
        x: x + hand * (w - 2),
        z: z + side * (d - 2.35),
        w: across ? 2.75 : 1.25,
        d: across ? 1.25 : 2.75,
        h: 0.87,
        yaw: side < 0 ? 0 : Math.PI,
      })
      shelves.push({
        x: x - hand * (w - 0.88),
        z: z + (side * (d + 1.5)) / 2,
        w: 1.32,
        d: d - 1.94,
        h: 2.17,
        yaw: (hand * Math.PI) / 2,
      })
    }
    return { kind, name, caption, neon, paint, x, z, w, d, h, entry, walls, counters, shelves }
  })
}
export type Building = ReturnType<typeof district>[number]
export const insideBuilding = (shops: Building[], p: Pt) =>
  shops.find((b) => Math.abs(p.x - b.x) < b.w && Math.abs(p.z - b.z) < b.d)
