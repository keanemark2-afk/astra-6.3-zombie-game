import * as T from 'three'
import { matte, neon, Shapes, shade, paint, panel } from './geometry'
import { rng, TAU } from './math'
import { regions } from './routes'
import { roadside, woodland, type Tile, type Lot } from './roadside'
import { landmarks, type Motion } from './landmarks'
import { terrain, verges, pools } from './verges'
import { roadEvents } from './roadEvents'

const steel = 0x3a4755,
  cream = 0xffe7ba
const signs = new Map<string, T.Texture>()
function entrySign(group: T.Group, s: Shapes, t: Shapes, { x0, length, section, axis }: Tile, strip: boolean) {
  const zone = section.zone,
    region = regions[zone],
    color = region.accent
  if (section.part !== 0 || zone === 'tunnel') return
  const x = x0 - length * 0.16,
    z = axis(x),
    side = strip ? -1 : 1
  const key = zone
  if (!signs.has(key)) {
    const c = '#' + color.toString(16).padStart(6, '0')
    signs.set(
      key,
      paint(640, 224, (ctx) => {
        ctx.fillStyle = '#092533'
        ctx.fillRect(0, 0, 640, 224)
        ctx.lineWidth = 6
        ctx.strokeStyle = c
        ctx.strokeRect(6, 6, 628, 212)
        ctx.fillStyle = c
        ctx.font = 'bold 42px "IBM Plex Mono", monospace'
        ctx.textAlign = 'center'
        ctx.fillText('ROUTE 9   /   ' + (zone === 'alpine' ? 'ELEV 2400 M' : 'ENTERING'), 320, 65, 570)
        ctx.fillStyle = '#fff4db'
        ctx.font = 'italic 900 111px "Barlow Condensed", sans-serif'
        ctx.fillText(region.name.toUpperCase(), 320, 178, 587)
      }),
    )
  }
  const y = 4.45,
    p = z + side * 14.25
  for (const n of [-2, 2]) s.box(x, y * 0.47, p + n, 0.21, y, 0.19, steel)
  s.box(x, y, p, 0.33, 2.68, 7.5, 0x102033)
  panel(group, signs.get(key)!, x + 0.18, y, p, 7.36, 2.56, Math.PI / 2)
  t.box(x, y - 1.31, p, 0.38, 0.115, 7.52, color)
}

// The near ground is driveable in Open World. Push the non-colliding skyline
// past the county fence, while the closed tracks get a deeper second tree line.
function skyline(s: Shapes, t: Shapes, tile: Tile, open: boolean) {
  const {
    length,
    axis,
    x0,
    section: { zone },
    seed,
  } = tile
  const r = rng(seed + 371)
  const snowy = zone === 'alpine' || zone === 'tunnel'
  for (const side of [-1, 1]) {
    const water = zone === 'bridge' || (zone === 'coast' && side < 0)
    if (water) {
      const width = open ? 129 : 214
      for (let j = 0; j < 80; j++) {
        const x = x0 - length * r(),
          z = axis(x) + side * (open ? 124 + r() * width : 29 + r() * width)
        t.box(
          x,
          open ? -0.37 : zone === 'bridge' ? -3.32 : -0.046,
          z,
          0.4 + r() * 3,
          0.022,
          0.08 + r() * 0.32,
          j % 2 ? 0x478fb2 : 0x78bfc5,
        )
      }
      if (zone === 'coast' || sectionHasBoat(tile)) {
        const x = x0 - length * 0.65,
          z = axis(x) + side * (open ? 132 : 45 + r() * 29)
        const y = zone === 'bridge' ? -3.48 : -0.57
        s.rod([x, y + 1, z - 6], [x, y + 1, z + 6], 1.16, 0xe5e5da, 0.96, 7)
        s.rod([x, y + 1, z], [x, y + 14, z], 0.11, steel)
        for (const k of [-1, 1])
          s.face(
            [
              [x, y + 3, z + 0.3 * k],
              [x + 0.81, y + 3, z + k * 5],
              [x, y + 14 - (k + 1) * 0.84, z + 0.3 * k],
            ],
            k < 0 ? cream : 0xd86f3b,
          )
      }
      continue
    }
    if (zone === 'city' || zone === 'suburb') {
      for (let j = 0; j < 11; j++) {
        const x = x0 - r() * length,
          z = open ? 10 + side * (123 + r() * 26) : axis(x) + side * (67 + r() * 55)
        const h = zone === 'city' ? 15 + r() * 44 : 4 + r() * 19
        s.box(x, h * 0.5 - 1, z, 8, h + 2, 12, 0x344359)
        t.box(x, h - 0.37, z, 8.13, 0.19, 12.16, zone === 'city' ? 0xf95887 : 0xffdc92)
      }
    }
    if (woodland(zone) || zone === 'suburb' || zone === 'village' || zone === 'farm') {
      const n = woodland(zone) ? 47 : 20
      for (let i = 0; i < n; i++) {
        const x = x0 - r() * length,
          z = open ? 10 + side * (114 + 20 * r()) : axis(x) + side * (45 + 31 * r())
        const h = (zone === 'farm' ? 5 : 11) + r() * (woodland(zone) ? 21 : 9)
        const color = zone === 'fall' ? 0xaf5226 : snowy ? 0x697f8b : 0x21443a
        s.rod([x, -1, z], [x, h, z], h * 0.26, color, 0.18, 6)
        if (snowy) s.rod([x, h * 0.33, z], [x, h + 0.51, z], h * 0.183, 0xc5dded, 0.12, 6)
      }
    }
    const n = snowy ? 11 : 8
    for (let j = 0; j < n; j++) {
      const x = x0 - r() * length,
        z = (open ? 10 : axis(x)) + side * ((open ? 144 : 94) + r() * 49)
      const high = snowy ? 42 + r() * 74 : zone === 'canyon' ? 24 + r() * 46 : 9 + r() * 27
      const w = snowy ? 31 + r() * 13 : 27 + r() * 14
      const hue = snowy
        ? 0x526e87
        : zone === 'canyon' || zone === 'flats'
          ? 0xae5642
          : zone === 'farm'
            ? 0x5e7249
            : 0x455868
      const u = (r() - 0.5) * 22
      s.rod([x, -9, z], [x + u, high, z], w, hue, zone === 'canyon' ? 13 : 1, 7)
      if (snowy) s.rod([x + u * 0.61, high * 0.61, z], [x + u, high + 0.7, z], w * 0.43, 0xe3f4ff, 0.67, 7)
    }
  }
}
const sectionHasBoat = ({ section }: Tile) => section.part === 1
function scatter(s: Shapes, tile: Tile, open: boolean) {
  const {
    section: { zone },
    axis,
    x0,
    length,
    seed,
  } = tile
  if (zone === 'bridge' || zone === 'tunnel' || zone === 'city') return
  const r = rng(6447 + seed)
  const snow = zone === 'alpine',
    woods = woodland(zone)
  const base = snow
    ? 0xe1f7ff
    : zone === 'fall'
      ? 0xef8728
      : zone === 'canyon'
        ? 0x8b4d39
        : zone === 'flats'
          ? 0x9c7d4c
          : 0x578344
  for (let i = 0; i < (woods ? 225 : 90); i++) {
    const x = x0 - r() * length,
      z = axis(x) + (i % 2 ? -1 : 1) * (10.42 + (woods ? 12 : 5) * r())
    const w = 0.17 + r() * (woods ? 0.94 : 0.42)
    if (!open || woods)
      s.oval(
        x,
        -0.068,
        z,
        w,
        open ? 0.16 : w * (snow ? 0.61 : 0.85),
        w * 0.8,
        shade(base, 0.56 + 0.61 * r()),
        true,
      )
    if (open && woods && i % 3 === 0 && x0 - x > 9 && x0 - x < length - 9) {
      const tint = snow ? 0xc5dbe7 : zone === 'fall' ? 0xa56531 : 0x355239
      // Low clustered ground cover leaves driveways and cross streets clear.
      for (let j = 0; j < 5; j++) {
        const angle = r() * TAU
        const cx = x + Math.sin(angle) * w,
          cz = z + Math.cos(angle) * w
        const size = 0.19 + r() * 0.55
        s.oval(
          cx,
          -0.037,
          cz,
          size,
          size * (snow ? 0.33 : 0.62),
          size * 0.8,
          shade(tint, 0.64 + r() * 0.83),
          true,
        )
        if (snow) continue
        const reach = (r() - 0.5) * 0.49
        for (const k of [-1, 1])
          s.face(
            [
              [cx - 0.09, 0, cz],
              [cx + reach + k * 0.18, size * 1.1, cz + 0.11 * k],
              [cx + 0.08, 0, cz],
            ],
            shade(0x819047, 0.6 + r() * 0.8),
          )
      }
    }
    if (woods && !snow && !open) {
      const y = 0.44 + 0.71 * r()
      s.face(
        [
          [x - 0.25, 0, z],
          [x + 0.08, y, z],
          [x + 0.12, 0, z],
        ],
        0x8d9b3f,
      )
      s.face(
        [
          [x, 0, z - 0.15],
          [x - 0.44, y * 0.85, z],
          [x, 0, z + 0.15],
        ],
        0x4d893d,
      )
    }
  }
}
function margins(s: Shapes, t: Shapes, { x0, length, axis, section: { zone, part } }: Tile, strip: boolean) {
  const { accent } = regions[zone]
  const wood = woodland(zone),
    urban = zone === 'village' || zone === 'suburb'
  const snow = zone === 'alpine'
  const width = strip ? 9.8 : 9.16
  const lake = zone === 'bridge'
  for (let j = 0; j < length; j += 4) {
    const x = x0 - j - 2,
      z = axis(x)
    const rise = axis(x - 2) - axis(x + 2),
      a = Math.atan(rise / 4),
      len = Math.hypot(rise, 4)
    for (const side of [-1, 1]) {
      const e = z + side * width
      if (urban) {
        s.box(x, 0.041, e + 0.99 * side, len + 0.08, 0.22, 2.1, zone === 'village' ? 0xceae92 : 0xb3aca4, 0, a)
        s.box(x, 0.25, e, len + 0.08, 0.49, 0.31, 0xb9a796, 0, a)
        t.box(x, 0.51, e, len + 0.09, 0.039, 0.29, j % 12 ? 0xe7d2ad : accent, 0, a)
        if (j % 16 === 0) {
          s.box(x, 0.6, e + 0.62 * side, 0.17, 1.3, 0.17, steel)
          t.box(x, 1.22, e + 0.62 * side, 0.18, 0.14, 0.18, accent)
        }
      } else if (wood || zone === 'farm' || zone === 'flats') {
        const edge = zone === 'farm' ? 0x774534 : snow ? 0x738696 : 0x664f3e
        s.box(x, 0.49, e, 0.22, 1.28, 0.27, edge)
        for (const h of [0.41, 0.89]) s.box(x, h, e, len + 0.071, 0.17, 0.21, edge, 0, a)
        t.box(x, 1.1, e, 0.23, 0.135, 0.28, j % 8 ? accent : cream)
        if (snow) s.box(x, 1, e, len + 0.059, 0.11, 0.26, 0xebf9ff, 0, a)
      } else {
        s.box(
          x,
          0.47,
          e,
          len + 0.073,
          0.96,
          0.41,
          lake ? 0x1a2d40 : zone === 'canyon' ? 0xa35338 : 0x48475a,
          0,
          a,
        )
        t.box(x, 0.97, e, len + 0.06, 0.067, 0.33, j % 16 ? accent : cream, 0, a)
        if (lake) s.box(x, -0.42, e, len + 0.12, 1.1, 0.95, 0x213042, 0, a)
      }
      if (zone === 'farm') {
        for (let u = 28; u < 87; u += 5)
          s.box(x, 0.07, e + side * u, len + 0.033, 0.24, 2.92, u % 2 ? 0xc89c42 : 0xd2ab4b, 0, a)
      }
      if (zone === 'wood' || zone === 'fall' || zone === 'tunnel' || (j + part * 4) % (urban ? 20 : 24))
        continue
      const h = urban ? 4.9 : 7.36,
        k = e + side * 0.61
      s.rod([x, 0, k], [x, h, k], 0.121, steel, 0.079, 7)
      if (urban) {
        t.box(x, h, k, 0.47, 0.89, 0.47, cream)
        s.box(x, h + 0.49, k, 0.59, 0.15, 0.59, steel)
      } else {
        s.rod([x, h, k], [x, h + 0.59, k - 2.21 * side], 0.08, steel)
        t.box(x, h + 0.48, k - 2 * side, 0.43, 0.13, 1.38, lake ? mintLight : cream)
      }
    }
  }
}
const mintLight = 0x97fbe6
export function landscape(group: T.Group, tile: Tile, strip: boolean, countyLots?: Lot[]) {
  const solid = Shapes.scenery(),
    lights = Shapes.scenery(),
    motion: Motion[] = []
  terrain(group, tile, !!countyLots)
  verges(solid, lights, tile, strip)
  if (strip) pools(group, tile)
  if (!countyLots) margins(solid, lights, tile, strip)
  skyline(solid, lights, tile, !!countyLots)
  if (tile.section.zone !== 'tunnel' || !countyLots) {
    landmarks(group, solid, lights, countyLots ?? roadside(tile), tile.section.zone, motion)
    scatter(solid, tile, !!countyLots)
    roadEvents(group, solid, lights, tile, motion)
    if (!countyLots) entrySign(group, solid, lights, tile, strip)
  }
  if (solid.size) solid.mesh(group, matte)
  if (lights.size) lights.mesh(group, neon, false, false)
  return (time: number) => {
    for (const fn of motion) fn(time)
  }
}
