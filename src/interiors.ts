import * as T from 'three'
import { matte, neon, paint, panel, Shapes, shade, type Color } from './geometry'
import { rng, TAU, type Pt } from './math'
import { venues, type Residence, type Piece } from './residences'
import type { Lot } from './roadside'

const cream = 0xffe8bb,
  ink = 0x182437,
  oak = 0x995834,
  light = 0xffda84,
  brass = 0xd99349
// Upholstery, paint and flower colours.
const colours = [
  [0x18665e, 0xf2c79d, 0xfa6a5a],
  [0x8c364e, 0xe9b792, 0xffc330],
  [0x224b86, 0x8ebec4, 0xff8c45],
  [0x5b477e, 0xe2a494, 0xf8bacc],
  [0x23576a, 0xa7cfb2, 0xff606a],
  [0xae5033, 0xffdb92, 0x7adaab],
]
export function shell(s: Shapes, t: Shapes, l: Lot, wall: Color) {
  const { w, d, h, room } = l
  if (!room) {
    s.box(0, h / 2 - 0.08, 0, w, h + 0.16, d, wall)
    return
  }
  const { ceiling, gap, palette } = room
  const [trim, plaster, bloom] = colours[palette]
  const tower = l.kind === 'tower'
  for (const p of room.pieces) {
    if (p.kind !== 'wall') continue
    s.box(p.x, p.bottom + p.h / 2, p.z, p.w, p.h, p.d, wall)
    if (!p.bottom) {
      s.box(p.x, 0.31, p.z, p.w + 0.025, 0.62, p.d + 0.025, trim)
      s.box(p.x, 0.65, p.z, p.w + 0.04, 0.055, p.d + 0.04, brass)
    }
  }
  s.box(0, ceiling + 0.05, 0, w, 0.1, d, plaster)
  s.box(0, ceiling + 0.16, 0, w + 0.22, 0.18, d + 0.24, tower ? ink : trim)
  for (const side of [-1, 1]) {
    const z = (side * d) / 2
    s.box(0, 2.66, z, 2 * gap + 0.32, 0.16, 0.5, trim)
    t.box(0, 2.563, z, 2 * gap + 0.05, 0.042, 0.43, light)
    for (const k of [-1, 1]) {
      const x = k * gap
      s.box(x, 1.32, z, 0.14, 2.64, 0.54, trim)
      t.box(x, 1.35, z + side * 0.28, 0.04, 2.55, 0.034, tower ? 0x69faff : light)
      if (w > 6) {
        s.box(x + k * 0.23, 2.12, z + side * 0.12, 0.19, 0.56, 0.24, ink)
        t.box(x + k * 0.23, 2.12, z + side * 0.16, 0.21, 0.39, 0.26, light)
      }
      if (w > 9 && (side === 1 || tower || l.kind === 'clock')) {
        const xx = k * (w / 4 + gap / 2)
        const ww = w / 2 - gap - 1.52
        s.box(xx, 1.75, z, ww + 0.18, 1.82, 0.18, trim)
        t.box(xx, 1.75, z + 0.11 * side, ww, 1.62, 0.08, tower ? 0x347092 : 0xf6ba64)
        for (let i = -1; i <= 1; i++) s.box(xx + (i * ww) / 4, 1.75, z + side * 0.165, 0.064, 1.7, 0.055, ink)
        s.box(xx, 2.22, z + side * 0.166, ww, 0.055, 0.056, ink)
      }
    }
  }
  if (['house', 'cottage', 'barn', 'tower'].includes(l.kind))
    s.box(0, (ceiling + h) / 2, 0, w, h - ceiling, d, wall)
  if (tower) {
    for (const k of [-1, 1]) {
      for (let i = 0; i < 5; i++) s.box(k * (gap + 0.6 + i * 0.13), 1.7, -d / 2 - 0.12, 0.064, 3.4, 0.26, brass)
      t.box(k * (gap + 0.34), 1.76, -d / 2 - 0.14, 0.1, 3.52, 0.2, bloom)
    }
  }
}
function fern(s: Shapes, x: number, y: number, z: number, scale: number, c: Color) {
  s.at(
    x,
    y,
    z,
    0,
    () => {
      s.rod([0, 0, 0], [0, 0.38, 0], 0.17, c, 0.25, 9)
      s.rod([0, 0.34, 0], [0, 0.395, 0], 0.264, brass)
      for (let i = 0; i < 10; i++)
        s.at(0, 0, 0, i * 2.4, () => {
          const h = 0.44 + 0.29 * Math.cos(i * 1.18)
          s.oval(
            0.19,
            0.43 + h * 0.47,
            0,
            0.096,
            h * 0.65,
            0.048,
            i % 2 ? 0x418654 : 0x73af55,
            true,
            0,
            0,
            -0.49,
          )
        })
    },
    0,
    0,
    [scale, scale, scale],
  )
}
function fixture(s: Shapes, t: Shapes, p: Piece, color: number, flower: number, r: () => number) {
  const { x, z, w, d, h, kind } = p
  const k = Math.sign(x),
    front = x - (k * w) / 2,
    back = x + (k * w) / 2
  if (kind === 'bed') {
    s.box(x, 0.25, z, w, 0.48, d, oak)
    s.box(x, 0.54, z, w, 0.24, d, cream)
    s.box(x - k * 0.31, 0.66, z, w - 0.59, 0.11, d + 0.04, color)
    for (const end of [-1, 1]) s.oval(back - 0.36 * k, 0.72, z + (end * d) / 4, 0.3, 0.14, 0.46, cream)
  } else if (kind === 'couch' || kind === 'bench') {
    const cloth = kind === 'bench' ? oak : color
    s.box(x, 0.27, z, w, 0.28, d, shade(cloth, 0.58))
    s.box(back - k * 0.14, 0.64, z, 0.28, 0.62, d, cloth)
    for (let i = -1; i < 2; i++)
      s.box(x - k * 0.12, 0.48, z + (i * d) / 3, w - 0.25, 0.21, d / 3 - 0.028, cloth)
    for (const end of [-1, 1]) {
      for (const side of [-1, 1])
        s.box(x + side * (w / 2 - 0.12), 0.075, z + end * (d / 2 - 0.13), 0.13, 0.17, 0.13, oak)
      s.box(x, 0.51, z + end * (d / 2 - 0.09), w, 0.42, 0.18, cloth)
      if (kind === 'couch')
        s.box(
          x + k * 0.13,
          0.78,
          z + end * (d / 2 - 0.47),
          0.18,
          0.53,
          0.52,
          end > 0 ? cream : flower,
          0.26 * end,
          0,
          -k * 0.3,
        )
    }
  } else if (kind === 'shelf') {
    s.box(back, 1.11, z, 0.09, h, d, ink)
    for (const end of [-1, 1]) s.box(x, h / 2, z + end * d * 0.5, w, h, 0.074, oak)
    for (let j = 0; j < 5; j++) {
      s.box(x, 0.17 + j * 0.5, z, w, 0.075, d, oak)
      for (let i = 0; i < 13 && j < 4; i++) {
        const hh = 0.21 + r() * 0.19
        s.box(
          x - k * 0.08,
          0.21 + j * 0.5 + hh / 2,
          z + ((i - 6) * d) / 14,
          0.33,
          hh,
          d / 14 - 0.016,
          [color, cream, 0xc54936, 0x318590, brass][Math.floor(5 * r())],
        )
      }
    }
  } else if (kind === 'piano') {
    s.box(back - k * 0.33, h / 2, z, 0.66, h, d, ink)
    s.box(x, 0.78, z, w, 0.14, d, oak)
    s.box(x, 1.38, z, 0.76, 0.066, d + 0.07, ink)
    for (let i = -16; i <= 16; i++) {
      s.box(front + k * 0.22, 0.87, z + (i * d) / 35, 0.44, 0.071, d / 35 - 0.006, cream)
      if (![2, 6].includes((i + 21) % 7))
        s.box(front + k * 0.32, 0.94, z + ((i + 0.5) * d) / 35, 0.24, 0.08, 0.035, ink)
    }
    s.box(front + k * 0.49, 1.16, z, 0.036, 0.26, 0.63, cream)
  } else {
    if (kind === 'table') s.rod([x, 0, z], [x, 0.86, z], 0.34, oak, 0.12)
    else {
      s.box(x, 0.44, z, w - 0.05, 0.88, d - 0.05, color)
      for (let j = -7; j <= 7; j++) s.box(front, 0.46, z + (j * d) / 16, 0.04, 0.73, 0.047, oak)
    }
    s.box(x, 0.87, z, w, 0.1, d, kind === 'table' ? oak : cream)
    if (kind === 'plants') {
      for (let i = -1; i <= 1; i++) fern(s, x, 0.92, z + i * 0.73, 0.86 + 0.33 * r(), i ? flower : cream)
    } else if (kind === 'counter') {
      s.box(x, 1.18, z, 0.16, 0.5, 0.72, ink)
      t.box(x - k * 0.085, 1.2, z, 0.025, 0.35, 0.59, 0x62bcb3)
      for (let i = -1; i <= 1; i++) t.box(front, 0.78, z + i * d * 0.29, 0.07, 0.024, d * 0.27, light)
      fern(s, x, 0.92, z + d * 0.33, 0.54, flower)
    } else {
      for (const end of [-1, 1]) {
        const a = z + end * 0.48
        s.rod([x, 0.93, a], [x, 0.96, a], 0.21, cream, 0.22, 12)
        s.rod([x + 0.32, 0.92, a], [x + 0.32, 1.11, a], 0.077, flower)
      }
      fern(s, x, 0.92, z, 0.57, cream)
    }
  }
}
const signs = new Map<string, T.Texture>()
function plaque(name: string) {
  if (!signs.has(name))
    signs.set(
      name,
      paint(512, 96, (c) => {
        c.fillStyle = '#162439'
        c.fillRect(0, 0, 512, 96)
        c.strokeStyle = '#e3ae64'
        c.lineWidth = 4
        c.strokeRect(5, 5, 502, 86)
        c.fillStyle = '#ffe9b7'
        c.textAlign = 'center'
        c.font = 'bold 64px "Barlow Condensed", sans-serif'
        c.fillText(name.toUpperCase(), 256, 70, 468)
      }),
    )
  return signs.get(name)!
}
function decorate(root: T.Group, l: Residence) {
  const { w, d, room, seed } = l
  const { ceiling, gap, theme, palette } = room
  const [trim, plaster, bloom] = colours[palette],
    r = rng(seed)
  const s = Shapes.scenery(),
    t = Shapes.scenery()
  const wide = w > 9,
    city = l.kind === 'tower'
  const front = -d / 2,
    rail = ceiling - 0.17
  // Parquet, woven runner, contrasting border and inlaid diamonds.
  s.box(0, -0.028, 0, w, 0.074, d, ink)
  for (let i = 0; i < 24; i++)
    s.box(
      0,
      0.011,
      ((i - 11.5) * d) / 24,
      w,
      0.016,
      d / 24 - 0.009,
      shade(city ? 0x596173 : 0xb77b56, 0.71 + 0.3 * r()),
    )
  s.box(0, 0.027, 0, gap * 1.83, 0.014, d - 0.3, trim)
  for (const k of [-1, 1]) s.box(k * gap * 0.81, 0.036, 0, 0.045, 0.008, d - 0.36, brass)
  for (let j = -Math.floor(d / 2) + 1; j < d / 2 - 0.6; j++) {
    s.box(0, 0.036, j, 0.45, 0.008, 0.45, plaster, 0, Math.PI / 4)
    s.box(0, 0.042, j, 0.29, 0.006, 0.29, trim, 0, Math.PI / 4)
  }
  for (const p of room.pieces) {
    if (p.kind === 'upper' || p.kind === 'wall') continue
    fixture(s, t, p, trim, bloom, r)
    if (theme === 'cafe' && p.kind === 'counter') {
      const x = p.x,
        z = p.z - 0.84,
        k = Math.sign(x)
      s.box(x, 1.2, z, 0.54, 0.56, 0.74, 0xb73926)
      s.box(x - k * 0.28, 1.16, z, 0.19, 0.38, 0.64, ink)
      s.box(x - k * 0.31, 0.97, z, 0.38, 0.089, 0.72, brass)
      for (const side of [-1, 1]) {
        const a = z + side * 0.15
        s.rod([x - k * 0.395, 1.01, a], [x - k * 0.395, 1.13, a], 0.063, cream, 0.085, 12)
        s.rod([x - k * 0.395, 1.123, a], [x - k * 0.395, 1.134, a], 0.072, oak, 0.072, 12)
        s.rod([x - k * 0.39, 1.26, a], [x - k * 0.39, 1.35, a], 0.039, brass)
        s.rod([x, 1.48, a], [x, 1.67, a], 0.076, cream, 0.095, 10)
      }
    }
  }
  if (city || theme === 'hall') {
    const y = ceiling - 0.63
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12,
        b = (TAU * (i + 1)) / 12
      const x = 1.39 * Math.sin(a),
        z = 1.39 * Math.cos(a)
      s.rod([x, y, z], [1.39 * Math.sin(b), y, 1.39 * Math.cos(b)], 0.034, brass)
      if (i % 3 === 0) s.rod([x, y, z], [0, ceiling, 0], 0.018, brass)
      const drop = city ? 0.24 + 0.64 * (1 + Math.sin(a * 3)) : 0.12
      s.rod([x, y, z], [x, y - drop, z], 0.018, ink)
      s.rod([x, y - drop + 0.04, z], [x, y - drop - 0.076, z], 0.066, brass)
      t.oval(x, y - drop - 0.13, z, 0.096, 0.144, 0.096, i % 2 ? light : bloom)
    }
  }
  for (const k of [-1, 1]) {
    const wall = k * (w / 2 - 0.24)
    s.box(wall, ceiling / 2, 0, 0.022, ceiling, d - 0.48, plaster)
    s.box(wall, 0.51, 0, 0.046, 1, d - 0.48, trim)
    for (const y of [0.14, 1, rail]) s.box(wall, y, 0, 0.095, 0.085, d - 0.42, brass)
    // Studio record covers and framed sunset panoramas.
    s.at(wall - 0.068 * k, 1.87, 0, (-k * Math.PI) / 2, () => {
      if (theme === 'studio' || theme === 'loft') {
        for (const side of [-1, 1]) {
          const x = 0.72 * side
          s.box(x, 0, 0, 1.34, 1.34, 0.1, brass)
          s.box(x, 0, 0.05, 1.25, 1.25, 0.03, side > 0 ? bloom : trim)
          s.rod([x, 0, 0.08], [x, 0, 0.11], 0.54, ink, 0.54, 32)
          s.rod([x, 0, 0.11], [x, 0, 0.13], 0.21, cream, 0.21, 20)
          s.rod([x, 0, 0.13], [x, 0, 0.14], 0.042, ink)
        }
        return
      }
      s.box(0, 0, 0, 2.42, 1.45, 0.1, ink)
      s.box(0, 0, 0.055, 2.3, 1.33, 0.025, brass)
      s.box(0, 0, 0.079, 2.21, 1.24, 0.03, bloom)
      s.rod([0.41, 0.18, 0.1], [0.41, 0.18, 0.11], 0.296, cream, 0.296, 24)
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.36
        s.face(
          [
            [Math.max(-1.1, x - 0.6), -0.51, 0.12],
            [x, r() * 0.63 - 0.25, 0.12],
            [Math.min(1.1, x + 0.6), -0.51, 0.12],
          ],
          i % 2 ? trim : ink,
        )
      }
      s.box(0, -0.433, 0.132, 2.21, 0.37, 0.018, trim)
      for (let i = 0; i < 9; i++)
        s.box(r() * 1.76 - 0.88, -0.31 - 0.25 * r(), 0.153, 0.06 + 0.29 * r(), 0.02, 0.01, cream)
    })
    if (wide) {
      const x = k * (gap + (w / 2 - gap) * 0.51)
      for (const end of [-1, 1]) {
        const z = end * (d / 2 - 0.27)
        s.box(x, 1.72, z, 2.16, 1.67, 0.061, ink)
        t.box(x, 1.72, z, 2.02, 1.54, 0.082, city ? 0x456686 : 0xecac75)
        for (const u of [-1, 1]) {
          s.box(x + u, 1.75, z - end * 0.08, 0.38, 1.93, 0.14, trim, 0, 0, u * 0.096)
          s.box(x + u * 0.32, 1.71, z, 0.055, 1.68, 0.13, ink)
        }
        s.box(x, 2.01, z, 2.12, 0.06, 0.14, ink)
      }
    }
    const y = 2.52 + (ceiling - 3.18) * 0.46
    const z = k * d * 0.24
    s.box(0, ceiling - 0.056, z, w, 0.11, 0.19, oak)
    s.rod([0, y, z], [0, ceiling, z], 0.023, ink)
    s.rod([0, y + 0.2, z], [0, y + 0.39, z], 0.37, brass, 0.1, 12)
    t.oval(0, y + 0.12, z, 0.19, 0.18, 0.19, light)
    if (wide) {
      const x = k * (w / 2 - 1.32)
      s.box(x, 0.31, front - 0.44, 2.35, 0.75, 0.73, oak)
      s.box(x, 0.65, front - 0.44, 2.41, 0.08, 0.79, brass)
      for (let i = -3; i <= 3; i++) {
        const a = x + i * 0.303
        s.oval(a, 0.81, front - 0.48, 0.36, 0.32 * r() + 0.19, 0.41, i % 2 ? 0x49834b : 0x225941, true)
        for (let n = 0; n < 3; n++)
          s.oval(
            a + r() * 0.29 - 0.14,
            0.89 + r() * 0.24,
            front - 0.84 + r() * 0.14,
            0.099,
            0.11,
            0.099,
            n ? bloom : cream,
            true,
          )
      }
      if (!city) {
        // Climbing blooms wind around the corners, clear of both exits.
        for (let j = 0; j < 13; j++) {
          const xx = k * (w / 2 - 0.17) + 0.14 * Math.sin(j * 0.8),
            y = 1 + j * 0.19
          s.oval(xx, y, front - 0.17, 0.23 + 0.19 * r(), 0.25, 0.22, j % 2 ? 0x548642 : 0x296747, true)
          for (let i = 0; i < 2; i++)
            s.oval(
              xx + (r() - 0.5) * 0.36,
              y + r() * 0.13,
              front - 0.34,
              0.084,
              0.084,
              0.079,
              i ? bloom : cream,
              true,
            )
        }
      }
    }
  }
  // Porch lanterns and stepping stones stop short of the carriageway.
  for (let i = 0; i < 4; i++)
    s.box(0, 0.007, front - 0.38 - i * 0.72, gap * 1.76, 0.077, 0.67, i % 2 ? 0xb7ae9e : 0xd2c7b4)
  if (wide) {
    for (const x of [0, 0.5 * w - 0.325, 0.325 - 0.5 * w]) {
      s.rod([x, 3.25, front], [x, 3.25, front - 1.94], 0.052, ink)
      s.rod([x, 2.85, front], [x, 3.25, front - 1.45], 0.041, brass)
    }
    const count = 16
    for (let i = 0; i <= count; i++) {
      const x = (i / count - 0.5) * (w - 0.65)
      const y = 3.23 - 0.34 * Math.sin((TAU * i) / count) ** 2
      s.rod([x, y, front - 1.91], [x, y - 0.15, front - 1.91], 0.017, ink)
      t.oval(x, y - 0.19, front - 1.91, 0.067, 0.099, 0.067, i % 4 ? light : bloom, true)
      if (i)
        s.rod(
          [x, y, front - 1.91],
          [x - (w - 0.65) / count, 3.23 - 0.34 * Math.sin((TAU * (i - 1)) / count) ** 2, front - 1.91],
          0.013,
          ink,
        )
    }
  }
  const title = theme === 'home' || theme === 'loft' ? room.name : venues[theme]
  const signZ = front - (city ? 2.3 : wide ? 2.05 : 0.38),
    signY = city ? 3.36 : 2.99
  s.box(0, signY, signZ + 0.079, city ? 4.76 : 2.8, city ? 0.93 : 0.56, 0.154, ink)
  if (!wide || city) s.box(0, signY, signZ + 0.21, 1.36, 0.25, 0.38, ink)
  panel(root, plaque(title), 0, signY, signZ, city ? 4.7 : 2.74, city ? 0.88 : 0.51, Math.PI)
  s.mesh(root, matte)
  t.mesh(root, neon, false, false)
}
export function interiors(root: T.Group, rooms: Residence[]) {
  const light = new T.PointLight(0xffd39a, 0, 10, 1.65)
  root.add(light)
  const furnished = new Map<Residence, T.Group>()
  return (p: Pt) => {
    light.intensity = 0
    for (const l of rooms) {
      const dx = Math.abs(l.x - p.x) - l.w / 2,
        dz = Math.abs(l.z - p.z) - l.d / 2
      let group = furnished.get(l)
      if (dx > 31 || dz > 31) {
        if (group) group.visible = false
        continue
      }
      if (!group) {
        group = new T.Group()
        group.position.set(l.x, 0, l.z)
        group.rotation.y = l.side === 1 ? 0 : Math.PI
        decorate(group, l)
        furnished.set(l, group)
        root.add(group)
      }
      group.visible = true
      const brightness = 28 * Math.max(0, Math.min(1, 1 - Math.max(dx, dz) / 3))
      if (brightness > light.intensity) {
        light.intensity = brightness
        light.position.set(l.x, l.room.ceiling - 0.69, l.z)
      }
    }
  }
}
