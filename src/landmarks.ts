import { shell } from './interiors'
import * as T from 'three'
import { Shapes, matte, shade, type Color, type XYZ } from './geometry'
import { rng, TAU } from './math'
import type { Lot } from './roadside'
import type { Region } from './routes'

export type Motion = (seconds: number) => void
const cream = 0xf8e4be,
  black = 0x1a2834,
  slate = 0x344457,
  warm = 0xffc865,
  wood = 0x754a39
const houses = [0xd87c5c, 0x79a79b, 0xffdb9b, 0xd7d2bf, 0x99b5cb, 0xd0a276]
const roofs = [0x853e35, 0x3d5060, 0x9c5042, 0x2b4552, 0x714548]
const foliage = [0x497d43, 0x2f6c52, 0x79a341, 0x386753, 0x64953b]
const leaves = [0xd34428, 0xe98023, 0xffb426, 0xde5b19, 0xffc844, 0xb92d29]
const pick = (r: () => number, colors: number[]) => colors[Math.floor(r() * colors.length)]
// Irregular split faces with snow collecting on the shallower upper slopes.
function outcrop(s: Shapes, { w, d, h }: Lot, snow: boolean, r: () => number) {
  const rock = snow ? [0x455260, 0x738391, 0x889da4] : [0x823f32, 0x9a4e37, 0xc16b41]
  const lean = (r() - 0.5) * w * 0.34
  let ring: XYZ[] = []
  for (let level = 0; level <= 4; level++) {
    const rim: XYZ[] = []
    for (let i = 0; i < 10; i++) {
      const theta = (i * TAU) / 10
      const radius = (0.45 + 0.11 * r()) * (1 - level * (0.13 + 0.079 * r()))
      const x = Math.cos(theta) * w * radius + (lean * level) / 4
      const y = level ? h * (level / 4 - r() * 0.17) : -0.3
      rim.push([x, y, Math.sin(theta) * d * radius])
    }
    for (let i = 0; i < ring.length; i++) {
      const next = (i + 1) % ring.length
      const snowy = snow && level === 4
      const color = snowy ? 0xc2d5df : rock[Math.min(2, level - 1)]
      s.face([ring[i], rim[i], ring[next]], shade(color, 0.67 + r() * 0.43), false)
      s.face([rim[i], rim[next], ring[next]], shade(color, 0.87 + r() * 0.32), false)
    }
    ring = rim
  }
  s.face(ring.reverse(), snow ? 0xe9f4fa : 0xbd734b)
}
function evergreen(s: Shapes, h: number, snow: boolean, r: () => number) {
  const w = h * (0.16 + 0.075 * r()),
    green = pick(r, [0x144539, 0x246458, 0x184d42, 0x2c6552])
  s.rod([0, -0.3, 0], [0, 0.73 * h, 0], 0.29, 0x5c392c, 0.125, 6)
  // Staggered, lobed boughs. Each tier has a lighter upper face.
  for (let i = 0; i < 4; i++) {
    const y = h * (0.18 + i * 0.166),
      radius = w * (1 - i * 0.164)
    const top = y + h * (0.45 - 0.044 * i)
    const a: XYZ[] = [],
      b: XYZ[] = []
    const n = 13
    for (let j = 0; j < n; j++) {
      const angle = (j * TAU) / n + i * 1.61
      const reach = radius * (0.65 + 0.47 * r())
      a.push([Math.sin(angle) * reach, y - r() * 0.063 * h, Math.cos(angle) * reach])
      b.push([Math.sin(angle) * reach * 0.87, y + 0.034 * h + r() * 0.069 * h, Math.cos(angle) * reach * 0.87])
    }
    const lower = shade(green, 0.7 + 0.18 * i),
      upper = snow ? shade(0xe4f5ff, 0.81 + 0.095 * i) : shade(green, 0.93 + 0.24 * i)
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n
      // Drooping tips break up the silhouette of each branch.
      const tip: XYZ = [
        (a[j][0] + a[k][0]) * 0.59,
        Math.min(a[j][1], a[k][1]) - 0.048 * h,
        (a[j][2] + a[k][2]) * 0.59,
      ]
      s.face([a[j], tip, a[k]], lower)
      s.face([a[j], a[k], b[k], b[j]], lower, false)
      s.face([b[j], b[k], [0, top, 0]], upper, false)
    }
    s.face(a.reverse(), shade(green, 0.48), false)
  }
}
function broadleaf(s: Shapes, h: number, autumn: boolean, r: () => number, blossom = false) {
  const color = pick(r, blossom ? [0xd88c91, 0xeebfac, 0xce777e] : autumn ? leaves : foliage)
  const bark = autumn ? 0x8e705b : 0x5b3a31
  s.rod([0, -0.15, 0], [0, h * 0.72, 0], 0.29, bark, 0.155, 7)
  const w = h * (autumn ? 0.245 : 0.32)
  for (let j = 0; j < 6; j++) {
    const reach = j ? w * 0.66 : 0
    const x = Math.cos(j * 2.4) * reach,
      z = Math.sin(j * 2.4) * reach,
      y = h * (j ? 0.56 + j * 0.043 : 0.881)
    if (j) s.rod([0, h * 0.38, 0], [x, y, z], 0.12, bark, 0.036, 5)
    if (blossom) {
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + j
        s.oval(
          x + 0.64 * w * Math.cos(a),
          y + h * (r() - 0.47) * 0.24,
          z + 0.62 * w * Math.sin(a),
          0.39 * w,
          0.115 * h,
          0.34 * w,
          pick(r, [0xeebfc3, 0xb45b69, 0xd99689, 0xf4d8ca]),
          true,
          0,
          a,
        )
      }
    }
    s.oval(
      x,
      y,
      z,
      w * (0.69 + 0.2 * r()),
      h * (0.198 + 0.051 * r()),
      w * 0.74,
      shade(color, 0.57 + r() * 0.63),
      true,
      0,
      j,
    )
  }
}
function palm(s: Shapes, h: number) {
  s.rod([0, -0.16, 0], [0, h, 0], 0.3, wood, 0.151, 7)
  for (let j = 0; j < 15; j++) {
    const reach = 2.82 + (j % 3) * 0.6,
      fall = 1.98 - (j % 4) * 1.12
    s.at(0, h, 0, j * 2.4, () => {
      for (const side of [-1, 1]) {
        const edge: XYZ = [reach * 0.57, 0.9 + fall * 0.39, side * 0.57]
        const rib: XYZ = [reach * 0.49, 1.3 + fall * 0.33, 0]
        const color = j % 3 ? 0x266553 : 0x417d42
        s.face([[0, 0, 0], rib, edge], color)
        s.face([rib, [reach, fall, 0], edge], color)
      }
    })
  }
}
function gable(
  s: Shapes,
  w: number,
  d: number,
  h: number,
  rise: number,
  wall: Color,
  roof: Color,
  snow = false,
) {
  for (const k of [-1, 1]) {
    s.face(
      [
        [-w / 2, h, (k * d) / 2],
        [w / 2, h, (k * d) / 2],
        [0, h + rise, (k * d) / 2],
      ],
      wall,
    )
    const a = Math.atan2(rise, w / 2)
    const span = Math.hypot(rise, w / 2) + 0.65
    s.box((k * w) / 4, h + rise * 0.5, 0, span, 0.24, d + 1, roof, 0, 0, -k * a)
    s.box((k * w) / 4, h + rise * 0.5 - 0.11, -d / 2 - 0.5, span, 0.21, 0.14, cream, 0, 0, -k * a)
    if (snow) s.box((k * w) / 4, h + rise * 0.5 + 0.19, 0, span, 0.22, d + 1.08, 0xeafaff, 0, 0, -k * a)
  }
  s.box(0, h + rise + 0.14, 0, 0.33, 0.24, d + 1.1, snow ? 0xf0fcff : roof)
}
function home(s: Shapes, t: Shapes, l: Lot, area: Region, r: () => number) {
  const { w, d, h, kind } = l,
    front = -d / 2
  const village = kind === 'cottage',
    snow = area === 'alpine',
    shop = l.room ? !['home', 'loft', 'lodge'].includes(l.room.theme) : area === 'village' && r() < 0.57
  const plaster = snow ? 0x975634 : pick(r, houses)
  const roof = pick(r, roofs)
  shell(s, t, l, plaster)
  if (!l.room) s.box(0, 0.31, 0, w + 0.15, 0.63, d + 0.12, village ? 0x775f59 : 0x968279)
  gable(s, w, d, h, village ? 3.3 : 2.42, plaster, roof, snow)
  const chimney = r() > 0.5 ? 1 : -1
  s.box(chimney * w * 0.285, h + 1.47, 1.6, 0.91, 3.08, 1.08, 0x94564b)
  s.box(chimney * w * 0.285, h + 3, 1.6, 1.12, 0.22, 1.29, slate)
  for (const k of [-1, 1]) {
    s.box(k * (w * 0.5 - 0.17), h * 0.5, 0, 0.29, h, d + 0.16, village ? wood : cream)
    for (let i = -1; i <= 1; i += 2) {
      s.box(k * (w * 0.5 + 0.07), h - 1.43, d * 0.26 * i, 0.15, 1.68, 1.82, black)
      t.box(k * (w * 0.5 + 0.17), h - 1.43, d * 0.26 * i, 0.063, 1.38, 1.48, r() > 0.59 ? warm : 0x314357)
      s.box(k * (w * 0.5 + 0.22), h - 1.43, d * 0.26 * i, 0.06, 1.38, 0.095, cream)
    }
  }
  const window = (x: number, y: number, width = 1.82, height = 1.62) => {
    s.box(x, y, front - 0.062, width + 0.28, height + 0.28, 0.18, cream)
    t.box(x, y, front - 0.166, width, height, 0.06, r() > 0.45 ? warm : 0x264152)
    s.box(x, y, front - 0.21, 0.11, height, 0.064, slate)
    s.box(x, y + 0.19, front - 0.21, width, 0.097, 0.06, slate)
    if (village)
      for (const k of [-1, 1])
        s.box(x + k * (width / 2 + 0.29), y, front - 0.1, 0.36, height + 0.21, 0.17, 0x355658)
  }
  if (h > 4.8) {
    for (const i of [-1, 0, 1]) window(i * w * 0.294, h - 1.23, 1.49, 1.33)
    s.box(0, 3.22, 0, w + 0.11, 0.225, d + 0.21, village ? wood : cream)
    if (l.room && h > 5.55) {
      const y = h - 2.08
      s.box(0, y, front - 0.41, 3.32, 0.18, 0.96, cream)
      for (const k of [-1, 1]) {
        s.box(k * 1.56, y + 0.48, front - 0.46, 0.085, 0.077, 0.8, wood)
        s.box(k * 1.56, y + 0.26, front - 0.86, 0.11, 0.57, 0.11, wood)
      }
      for (let i = -6; i <= 6; i++) s.box(i * 0.228, y + 0.22, front - 0.86, 0.064, 0.44, 0.064, slate)
      s.box(0, y + 0.48, front - 0.86, 3.29, 0.082, 0.11, wood)
    }
  }
  if (village) window(0, h + 0.96, 1.19, 1.1)
  if (!l.room) {
    s.box(0.05, 1.36, front - 0.16, 1.55, 2.74, 0.19, black)
    t.box(0.05, 1.74, front - 0.27, 0.98, 1.1, 0.08, 0xeda75b)
  }
  if (shop) {
    for (const k of [-1, 1]) window(k * w * 0.268, 1.49, w * 0.29, 1.82)
    const color = pick(r, [0xc1342a, 0x147b6c, 0xe56a2d])
    for (let i = 0; i < 15; i++) {
      const x = w * ((i + 0.5) / 15 - 0.5),
        c = i % 2 ? cream : color
      s.box(x, 3.07, front - 0.85, w / 15 + 0.012, 0.12, 1.89, c, -0.27)
      s.box(x, 2.68, front - 1.74, w / 15 + 0.012, 0.35, 0.12, c)
    }
  } else {
    window(-w * 0.28, 1.76, 2.19, 1.36)
    if (village) window(w * 0.28, 1.76)
    else {
      s.box(w * 0.282, 1.31, front - 0.17, 4.45, 2.67, 0.22, slate)
      for (let i = 0; i < 6; i++)
        s.box(w * 0.282, 0.24 + 0.42 * i, front - 0.32, 4.26, 0.38, 0.1, i === 4 ? 0x586777 : 0xcdcabe)
      s.box(w * 0.28, -0.017, front - 3.4, 4.68, 0.065, 6.8, 0xaea395)
      s.box(-w * 0.24, 0.68, front - 3.65, 0.114, 1.4, 0.14, cream)
      s.box(-w * 0.24, 1.36, front - 3.65, 0.4, 0.39, 0.66, 0x344f66)
      s.box(-w * 0.24 + 0.21, 1.56, front - 3.76, 0.061, 0.33, 0.23, 0xe53520)
    }
    s.box(0, 2.89, front - 0.77, 3.14, 0.19, 1.75, roof, -0.19)
    for (const k of [-1, 1]) s.box(k * 1.36, 1.39, front - 1.34, 0.14, 2.8, 0.14, cream)
    if (!l.room) s.box(0, 0.085, front - 0.97, 3.13, 0.21, 2.04, 0xa99a86)
    if (!l.room)
      for (let j = 0; j < 4; j++)
        s.oval(-w * 0.42 + j * 0.8, 0.48, front - 0.8, 0.79, 0.73, 0.69, pick(r, foliage), true)
  }
}
function clock(s: Shapes, t: Shapes, l: Lot) {
  const { w, d } = l
  if (l.room) {
    shell(s, t, l, 0xc18e65)
    s.box(0, 4.95, 0, w, 3.54, d, 0xc18e65)
    const front = -d / 2
    for (const k of [-1, 1]) {
      for (const x of [k * 2.52, k * 5.24]) {
        s.box(x, 4.87, front - 0.18, 0.35, 3.18, 0.46, cream)
        for (const y of [3.51, 6.21]) s.box(x, y, front - 0.19, 0.59, 0.2, 0.57, wood)
      }
      const x = k * 3.84
      s.box(x, 4.64, front - 0.06, 1.64, 1.87, 0.23, wood)
      s.rod([x, 5.57, front], [x, 5.57, front - 0.175], 0.82, wood, 0.82, 20)
      t.rod([x, 5.57, front - 0.18], [x, 5.57, front - 0.21], 0.65, warm, 0.65, 20)
      t.box(x, 4.72, front - 0.19, 1.3, 1.7, 0.05, 0xffb672)
      for (let i = -1; i <= 1; i++) s.box(x + i * 0.37, 4.96, front - 0.23, 0.067, 2.31, 0.067, slate)
      s.box(x, 5.55, front - 0.24, 1.46, 0.085, 0.081, slate)
    }
    // Stained glass rosette and gilded mullions above the main entrance.
    s.rod([0, 4.87, front - 0.26], [0, 4.87, front - 0.42], 1.34, slate, 1.34, 32)
    t.rod([0, 4.87, front - 0.43], [0, 4.87, front - 0.45], 1.19, 0x246472, 1.19, 32)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        x = Math.sin(a),
        y = Math.cos(a)
      t.oval(
        x * 0.77,
        4.87 + y * 0.77,
        front - 0.46,
        0.125,
        0.34,
        0.05,
        i % 2 ? 0xff9476 : 0xffda88,
        false,
        0,
        0,
        -a,
      )
      s.rod(
        [x * 0.24, 4.87 + y * 0.24, front - 0.53],
        [x * 0.52, 4.87 + y * 0.52, front - 0.53],
        0.036,
        0xe2ad5b,
      )
    }
    t.rod([0, 4.87, front - 0.48], [0, 4.87, front - 0.54], 0.31, 0xffecab, 0.31, 16)
  } else s.box(0, 3.32, 0, w, 6.8, d, 0xc18e65)
  gable(s, w, d, 6.72, 3.65, 0xd5a977, 0x634a48)
  s.box(0, l.room ? 8.6 : 7, -1.88, 5.21, l.room ? 10.8 : 14, 5.78, 0xe7cda7)
  for (const h of [6.4, 10, 13.71]) s.box(0, h, -1.88, 5.72, 0.32, 6.13, 0x734e42)
  for (const a of [0, Math.PI / 2, -Math.PI / 2]) {
    const at = (q: Shapes, fn: () => void) => q.at(0, 0, -1.88, a, fn)
    at(s, () => {
      s.rod([0, 11.86, -2.62], [0, 11.86, -2.98], 1.47, black, 1.47, 24)
      s.box(0, 12.3, -3.048, 0.093, 0.92, 0.08, slate)
      s.rod([0, 11.86, -3.07], [0.71, 11.69, -3.07], 0.071, black)
      for (let i = 0; i < 12; i++)
        s.box(
          Math.sin(i * 0.5236) * 1.11,
          11.86 + Math.cos(i * 0.5236) * 1.11,
          -3.06,
          0.087,
          0.23,
          0.067,
          black,
          0,
          0,
          -i * 0.5236,
        )
    })
    at(t, () => t.rod([0, 11.86, -2.98], [0, 11.86, -3.012], 1.29, 0xffe499, 1.29, 24))
  }
  s.form(
    [
      [13.9, 4.3, 4.58, 0, -1.88],
      [16.1, 2.16, 2.35, 0, -1.88],
      [21, 0.16, 0.16, 0, -1.88],
    ],
    0x276166,
    4,
  )
  t.oval(0, 21.07, -1.88, 0.34, 0.34, 0.34, warm, true)
  if (!l.room) s.box(0, 2, -4.88, 2.6, 4, 0.48, wood)
  if (!l.room) s.rod([0, 4, -4.76], [0, 4, -5.14], 1.3, wood, 1.3, 12)
}

function farmstead(s: Shapes, t: Shapes, l: Lot) {
  const { kind, w, h, d } = l
  if (kind === 'barn') {
    shell(s, t, l, 0xb63c2c)
    gable(s, w, d, h, h * 0.56, 0x96312a, slate)
    for (const k of [-1, 1]) {
      s.box(k * 7.85, h * 0.5, 0, 0.32, h, d + 0.28, cream)
      s.box(k * (l.room ? 3.5 : 1.87), 2.54, -5.12, 3.71, 5.11, 0.25, 0x8c2a24)
      s.box(k * 3.81, 2.65, -5.27, 0.26, 5.42, 0.18, cream)
      s.rod([(l.room ? 1.69 : 0.03) * k, 0.24, -5.29], [k * (l.room ? 5.32 : 3.72), 4.98, -5.29], 0.13, cream)
      for (let j = -1; j < 2; j++) t.box(8.04 * k, 4.72, 2.82 * j, 0.13, 1.9, 1.48, warm)
      for (let i = -2; i <= 2; i++) s.box(k * 8.12, h / 2, i * 2, 0.14, h, 0.15, 0xd05a39)
    }
    s.box(0, 5.24, -5.24, 8.12, 0.32, 0.26, cream)
    t.box(0, 7.88, -5.04, 2, 1.55, 0.12, warm)
  } else if (kind === 'mill') {
    if (l.room) shell(s, t, l, 0xe6c390)
    s.rod([0, l.room ? 3.22 : -0.4, 0], [0, 10, 0], l.room ? 3.89 : 4.41, 0xe6c390, 2.62, 14)
    s.rod([0, 10, 0], [0, 13.6, 0], 3.24, 0xa33a2a, 0.3, 12)
    s.rod([0, 4.1, 0], [0, 4.48, 0], 4.09, wood, 4.09, 14)
    for (let i = 0; i < 8; i++) s.at(0, 0, 0, (i * TAU) / 8, () => t.box(0, 6.6, -3.16, 1.1, 1.8, 0.32, warm))
    s.rod([0, 9.5, 0], [0, 9.5, -4.85], 0.43, black)
  } else if (kind === 'silo') {
    if (l.room) shell(s, t, l, 0x71879a)
    s.rod([0, l.room ? 3.23 : -0.3, 0], [0, h, 0], 3, 0xcbc9bd, 3, 12)
    for (const y of l.room ? [5, 8, 11.8] : [2, 5, 8, 11.8])
      s.rod([0, y, 0], [0, y + 0.17, 0], 3.15, slate, 3.15, 12)
    s.rod([0, h, 0], [0, h + 2.2, 0], 3.26, slate, 0.5, 12)
  } else {
    s.rod([-1.56, 0.99, 0], [1.56, 0.99, 0], 1.05, 0xeab657, 1.05, 10)
    for (const k of [-1, 1]) s.rod([k * 0.97, 0.99, 0], [k * 1.04, 0.99, 0], 1.09, wood, 1.09, 10)
  }
}
function highrise(s: Shapes, t: Shapes, l: Lot, r: () => number) {
  const { w, h, d } = l,
    band = pick(r, [0xff5687, 0x65efff, 0xffb159, 0xae7bff, 0x3ff9ba])
  const wall = pick(r, [0x263456, 0x36475e, 0x292438, 0x202938])
  shell(s, t, l, wall)
  s.box(0, h + 0.58, 0, w * 0.64, 1.17, d * 0.7, slate)
  t.box(0, h - 0.24, 0, w + 0.13, 0.31, d + 0.13, band)
  for (const k of [-1, 1]) {
    t.box(k * (w * 0.5 - 0.37), h * 0.5, -d * 0.5 - 0.04, 0.2, h, 0.18, band)
    if (h > 24) {
      s.rod([k * 3, h, 2], [k * 3, h + 6, 2], 0.22, slate, 0.104)
      t.oval(k * 3, h + 6, 2, 0.21, 0.28, 0.21, 0xff4e35, true)
    }
  }
  const deep = d > 16
  for (let y = l.room ? 5.7 : 2.8; y < h - 1.42; y += deep ? 3.8 : 2.78) {
    for (let j = -2; j <= 2; j++) {
      const color = r() > 0.8 ? band : r() > 0.5 ? warm : 0x92c7ee
      if (r() > 0.35) t.box(j * w * 0.17, y, -d * 0.5 - 0.039, w * 0.132, 1.04, 0.111, color)
      for (const k of [-1, 1])
        if (r() > 0.5) t.box(k * (w * 0.5 + 0.04), y, j * d * 0.17, 0.107, 0.93, d * 0.115, color)
    }
  }
  if (!deep || l.room) {
    s.box(0, 3.85, -d * 0.5 - 0.93, w + 0.1, 0.53, 2.3, black)
    t.box(0, 3.81, -d * 0.5 - 2.12, w, 0.26, 0.17, band)
    if (l.room) return
    s.box(0, 1.53, -d * 0.5 - 0.12, 4, 3.1, 0.25, black)
    t.box(0, 1.84, -d * 0.5 - 0.28, 3.24, 2.59, 0.12, 0x518da8)
  }
}
function lookout(s: Shapes, t: Shapes, l: Lot) {
  if (l.room) shell(s, t, l, 0x80624a)
  const watch = l.kind === 'watch',
    top = watch ? 12 : 13.8,
    w = watch ? 2.23 : 2.9
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      s.rod([a * w, -0.3, b * w], [a * w * 0.84, top, b * w * 0.84], 0.21, wood, 0.17, 6)
      for (let i = l.room ? 1 : 0; i < 3; i++)
        s.rod([a * w, (i * top) / 3, b * w], [-a * w, ((i + 1) * top) / 3, b * w], 0.12, wood, 0.12, 5)
    }
  if (watch) {
    s.box(0, 12, 0, 7, 0.41, 7, wood)
    s.box(0, 13, 0, 5.4, 2, 5.4, 0xad4930)
    t.box(0, 14.32, 0, 5.3, 1.68, 5.3, warm)
    for (let i = -2; i <= 2; i++)
      for (const a of [-1, 1]) {
        s.box(a * 2.7, 14.31, i * 1.32, 0.14, 1.88, 0.13, wood)
        s.box(i * 1.32, 14.31, a * 2.7, 0.14, 1.88, 0.13, wood)
      }
    s.form(
      [
        [15.17, 5, 5],
        [17, 0.31, 0.31],
      ],
      slate,
      4,
    )
    s.rod([0, 16, 0], [0, 20.8, 0], 0.12, black)
    t.oval(0, 20.9, 0, 0.2, 0.2, 0.2, 0xff403c, true)
  } else {
    s.rod([0, 10.92, 0], [0, 13, 0], 0.69, slate, 4.4, 16)
    s.rod([0, 13, 0], [0, 18, 0], 4.4, 0xd8e2d1, 4.4, 16)
    s.rod([0, 14.65, 0], [0, 15.9, 0], 4.44, 0xc54b39, 4.44, 16)
    s.rod([0, 18, 0], [0, 19.8, 0], 4.63, 0x4e7c80, 0.3, 16)
    t.oval(0, 20, 0, 0.2, 0.2, 0.2, 0xff4131, true)
  }
}
function beacon(s: Shapes, t: Shapes, l: Lot) {
  if (l.room) shell(s, t, l, cream)
  for (let j = l.room ? 1 : 0; j < 6; j++)
    s.rod(
      [0, l.room && j === 1 ? 3.22 : 3 * j - 0.14, 0],
      [0, 3 * (j + 1), 0],
      3.62 - 0.23 * j,
      j % 2 ? 0xcf392a : cream,
      3.39 - 0.23 * j,
      14,
    )
  s.rod([0, 18, 0], [0, 18.81, 0], 3.6, black, 3.6, 14)
  t.rod([0, 18.81, 0], [0, 21.4, 0], 2.24, 0xffe480, 2.24, 12)
  for (let j = 0; j < 10; j++) {
    const a = (j * TAU) / 10
    s.box(2.32 * Math.sin(a), 20.1, 2.32 * Math.cos(a), 0.2, 2.74, 0.2, black)
  }
  s.rod([0, 21.4, 0], [0, 23.9, 0], 3.02, 0xc13329, 0.38, 12)
}
function movingParts(group: T.Group, lot: Lot, motion: Motion[]) {
  if (lot.kind === 'mill') {
    const rotor = new Shapes()
    for (let i = 0; i < 4; i++)
      rotor.at(
        0,
        0,
        0,
        0,
        () => {
          rotor.box(0, 4.1, 0, 0.23, 8.37, 0.16, wood)
          for (let j = 0; j < 6; j++) rotor.box(0.9, 3.33 + 0.86 * j, 0, 1.64, 0.72, 0.11, cream)
          rotor.box(1.73, 5.41, 0, 0.1, 5.2, 0.13, wood)
        },
        0,
        i * Math.PI * 0.5,
      )
    rotor.rod([0, 0, -0.42], [0, 0, 0.42], 0.63, 0xc73324)
    const vane = rotor.mesh(group, matte, false)
    // Keep the moving sails above the market sign and the front walkway.
    if (lot.room) vane.scale.set(0.7, 0.7, 1)
    vane.position.set(lot.x, 9.5, lot.z - lot.side * 5.22)
    vane.rotation.order = 'YXZ'
    vane.rotation.y = lot.side > 0 ? 0 : Math.PI
    motion.push((t) => {
      vane.rotation.z = t * 0.66 + (lot.seed % 61)
    })
  } else if (lot.kind === 'lighthouse') {
    const lamp = new Shapes()
    lamp.rod([0, 0, 0], [0, -3, 52], 0.61, 0xffe78e, 5, 12)
    const beam = lamp.mesh(
      group,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.115,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
      false,
      false,
    )
    beam.position.set(lot.x, 20.1, lot.z)
    motion.push((t) => {
      beam.rotation.y = t * 0.74
    })
  }
}
export function landmarks(group: T.Group, s: Shapes, t: Shapes, lots: Lot[], area: Region, motion: Motion[]) {
  for (const l of lots) {
    const { kind, x, z, side, h, seed } = l
    const r = rng(seed),
      yaw = side > 0 ? 0 : Math.PI
    const snow = area === 'alpine'
    s.at(x, 0, z, yaw, () =>
      t.at(x, 0, z, yaw, () => {
        switch (kind) {
          case 'house':
          case 'cottage':
            home(s, t, l, area, r)
            break
          case 'clock':
            clock(s, t, l)
            break
          case 'silo':
          case 'barn':
          case 'hay':
          case 'mill':
            farmstead(s, t, l)
            break
          case 'tower':
            highrise(s, t, l, r)
            break
          case 'pine':
            evergreen(s, h, snow, r)
            break
          case 'tree':
          case 'aspen':
            broadleaf(s, h, kind === 'aspen', r, (area === 'suburb' || area === 'village') && seed % 4 === 0)
            break
          case 'palm':
            palm(s, h)
            break
          case 'tank':
          case 'watch':
            lookout(s, t, l)
            break
          case 'lighthouse':
            beacon(s, t, l)
            break
          case 'stone':
            outcrop(s, l, snow, r)
            break
          case 'cactus':
            s.rod([0, -0.24, 0], [0, h, 0], 0.34, 0x386352, 0.21, 7)
            for (const k of [-1, 1]) {
              s.rod([0, h * 0.38, 0], [k, h * 0.5, 0], 0.21, 0x487354, 0.16, 7)
              s.rod([k, h * 0.5, 0], [k, h * (0.64 + 0.29 * r()), 0], 0.17, 0x487354, 0.16, 7)
            }
        }
      }),
    )
    movingParts(group, l, motion)
  }
}
