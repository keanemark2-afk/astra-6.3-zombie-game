import * as T from 'three'
import { MOTEL, type Layout, type Obstacle } from './arena'
import { driveIn, ticketBooth } from './cinema'
import {
  weather,
  glow,
  matte,
  metal,
  neon,
  paint,
  panel,
  shade,
  Shapes,
  type XYZ,
  type Color,
} from './geometry'
import { rng, TAU } from './math'
import { Ground, sky } from './sky'
import { daylight, tint } from './lighting'

const black = 0x121820,
  glass = 0x213441,
  trim = 0xabb5ad,
  silver = 0x777e84,
  aqua = 0x28dbd2,
  pink = 0xff3833
const pi = Math.PI
weather(matte, 0.335, 0.41)
weather(metal, 0.67, 0.49)
function textMap(
  text: string,
  w: number,
  h: number,
  bg: string,
  ink: string,
  font = '900 120px "Barlow Condensed", sans-serif',
  shine = '',
) {
  return paint(w, h, (c) => {
    if (bg) {
      c.fillStyle = bg
      c.fillRect(0, 0, w, h)
    }
    c.font = font
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = ink
    if (shine) {
      c.shadowColor = shine
      c.shadowBlur = 19
      c.fillText(text, w / 2, h * 0.49, w * 0.94)
      c.shadowBlur = 6
    }
    c.fillText(text, w / 2, h * 0.49, w * 0.94)
  })
}
function motel() {
  return paint(1024, 352, (c) => {
    c.fillStyle = '#321325'
    c.fillRect(0, 0, 1024, 352)
    for (let j = 0; j < 352; j += 6) {
      c.fillStyle = '#671f272f'
      c.fillRect(0, j, 1024, 2)
    }
    c.lineJoin = 'round'
    c.strokeStyle = '#ff5936'
    c.shadowColor = '#ff2105'
    c.shadowBlur = 22
    c.lineWidth = 10
    c.strokeRect(10, 10, 1004, 332)
    c.strokeRect(10, 10, 1004, 332)
    c.strokeStyle = '#ffbe78'
    c.lineWidth = 3
    c.strokeRect(10, 10, 1004, 332)
    c.font = '900 346px "Barlow Condensed",Impact,sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'alphabetic'
    c.save()
    c.translate(512, 289)
    c.scale(919 / c.measureText('MOTEL').width, 1)
    c.fillStyle = '#ff290e'
    c.shadowBlur = 48
    for (let j = 0; j < 4; j++) c.fillText('MOTEL', 0, 0)
    c.strokeStyle = '#ff8965'
    c.lineWidth = 12
    c.shadowBlur = 13
    c.strokeText('MOTEL', 0, 0)
    c.strokeStyle = '#fff4ba'
    c.lineWidth = 5
    c.strokeText('MOTEL', 0, 0)
    c.restore()
    for (let i = 0; i < 29; i++) {
      for (const y of [29, 323]) {
        c.fillStyle = i % 7 === 0 ? '#922b16' : '#fff791'
        c.beginPath()
        c.arc(38 + i * 34, y, 4, 0, TAU)
        c.fill()
      }
    }
  })
}
function palm(s: Shapes, x: number, y: number, z: number, h: number, r: () => number, lean = 0.5) {
  const c = 0x392b2c,
    rr = 0.16 + h * 0.005
  s.at(x, y, z, r() * TAU, () => {
    for (let i = 0; i < 9; i++) {
      const t = i / 9,
        t2 = (i + 1) / 9
      const a: XYZ = [lean * t * t, t * h, 0],
        b: XYZ = [lean * t2 * t2, t2 * h, 0]
      s.rod(a, b, rr * (1.28 - 0.37 * t), shade(c, 0.74 + r() * 0.53), rr * (1.12 - 0.41 * t), 7)
    }
    for (let i = 0; i < 30; i++) {
      const ang = i * 2.4,
        l = (0.23 + r() * 0.18) * h,
        dl = Math.min(4.65, l),
        k = 1 - i / 30
      const up = k * dl * 0.74 + dl * 0.07,
        down = dl * (1 - k) * 0.67
      const col = shade(i < 5 ? 0x55402a : 0x184437, 0.48 + r() * 0.7)
      s.at(lean, h - 0.24 - r() * 0.14, 0, ang, () => {
        const point = (t: number, side: number): XYZ => [
          dl * t * (1 - 0.42 * k),
          up * Math.sin(t * 2.26) - t * t * (down + dl * 0.176) - Math.abs(side) * 0.51,
          side,
        ]
        for (let j = 0; j < 7; j++) {
          const a = j / 7,
            b = (j + 1) / 7,
            t = (a + b) / 2,
            w = Math.sin(pi * (0.07 + 0.9 * t)) * dl * 0.112
          for (const side of [-1, 1]) {
            s.face([point(a, 0), point(b, 0), point(b + 0.053, w * side), point(t, w * side * 0.86)], col)
            if (j !== 6)
              s.face([point(a, 0), point(a + 0.069, w * side), point(b, -0.03 * side)], shade(col, 0.74))
          }
        }
      })
    }
    for (let j = 0; j < 9; j++)
      s.oval(
        lean + r() * 0.56 - 0.28,
        h - 0.48 + r() * 0.35,
        r() * 0.58 - 0.29,
        0.18,
        0.27,
        0.18,
        0x211e1d,
        true,
      )
  })
}
function vehicle(s: Shapes, t: Shapes, b: Obstacle) {
  const van = b.type === 'van',
    cab = b.type === 'cab',
    wagon = b.type === 'wagon'
  const col = van ? 0xbaad98 : cab ? 0xe29234 : wagon ? 0x3e8275 : b.x < 0 ? 0xb3362e : 0x5a7288
  const l = (b.turn % 2 ? b.w : b.d) * 0.5,
    w = (b.turn % 2 ? b.d : b.w) * 0.5
  const top = b.h,
    boot = van ? l - 0.15 : wagon ? l - 0.36 : 1.49,
    front = van ? -1.6 : -1.31
  const base = van ? 1.16 : 0.88
  s.box(0, 0.4, 0, 1.84, 0.36, l * 1.89, black)
  s.shell(0, (base + 0.33) / 2, 0, w * 2, base - 0.33, l * 2 - 0.12, 0.11, col)
  s.box(0, base - 0.02, front - (l + front) / 2, w * 1.85, 0.085, l + front - 0.04, shade(col, 1.08))
  s.box(0, base - 0.11, 0, 2 * w + 0.02, 0.052, 2 * l - 0.11, shade(col, 0.48))
  s.box(0, 0.48, 0, 2 * w + 0.035, 0.08, 2 * l - 0.09, black)
  const roofA = front + (van ? 0.36 : 0.535),
    roofB = boot - (van ? 0.04 : wagon ? 0.15 : 0.46)
  const ll = roofB - roofA
  s.box(0, top - 0.022, (roofB + roofA) * 0.5, 2 * w * 0.83, 0.089, ll + 0.11, col)
  for (const side of [-1, 1]) {
    const a = side * w * 0.95,
      c = side * w * 0.815
    s.face(
      [
        [a, base, front],
        [c, top, roofA],
        [c, top, roofB],
        [a, base, boot],
      ],
      glass,
    )
    if (van) s.box(side * (w - 0.09), 1.765, 0.76, 0.09, 1.4, l * 1.13, col)
    for (const [za, zb] of [
      [front, roofA],
      [0.21, 0.21],
      [boot, roofB],
    ]) {
      s.rod([a, base, za], [c, top, zb], 0.06, col, 0.064, 5)
    }
    s.box(a, base, 0, 0.043, 0.058, 2 * l - 0.3, trim)
    for (const k of [-1, 1]) {
      const z = k * l * 0.615
      s.rod([side * (w - 0.26), 0.35, z], [side * (w + 0.028), 0.35, z], 0.363, 0x12131a, 0.363, 14)
      s.rod([side * w, 0.35, z], [side * (w + 0.044), 0.35, z], 0.217, silver, 0.217, 12)
      s.rod([side * w, 0.35, z], [side * (w + 0.053), 0.35, z], 0.129, 0x32353e, 0.129, 10)
      s.rod([side * w, 0.35, z], [side * (w + 0.061), 0.35, z], 0.07, trim, 0.07, 8)
    }
    s.box(side * (w + 0.025), base + 0.064, -0.88, 0.242, 0.134, 0.164, black, 0, 0.26 * side)
    for (const z of [-0.03, 0.98]) s.box(side * (w + 0.013), base - 0.147, z, 0.028, 0.047, 0.246, silver)
    for (const z of [-1.25, 0.18, 1.44])
      s.box(side * (w + 0.012), 0.628, z, 0.024, 0.31, 0.019, shade(col, 0.38))
    for (let i = 0; i < 4; i++)
      s.box(
        side * (w + 0.018),
        0.572 + i * 0.049,
        0.76 + i * 0.04,
        0.02,
        0.025,
        0.45 - 0.06 * i,
        0x592a29,
        -0.38,
      )
  }
  for (const k of [-1, 1]) {
    const a = k < 0 ? front : boot,
      c = k < 0 ? roofA : roofB
    s.face(
      [
        [-w * 0.95, base, a],
        [-w * 0.815, top, c],
        [w * 0.815, top, c],
        [w * 0.95, base, a],
      ],
      van && k > 0 ? col : glass,
    )
    s.shell(0, 0.385, k * (l - 0.056), 2 * w, 0.16, 0.216, 0.036, 0x454b51)
    s.box(0, 0.46, k * (l + 0.048), 0.49, 0.156, 0.046, 0xc39b60)
    s.box(0, 0.704, k * (l - 0.049), 1.93, 0.263, 0.044, black)
    for (let j = 0; j < 4; j++) s.box(0, 0.612 + j * 0.055, k * (l - 0.019), 0.94, 0.017, 0.046, silver)
    for (const side of [-1, 1]) {
      const light = k > 0 ? 0xb22321 : cab ? 0xffdf93 : 0x968e74
      t.box(side * 0.716, 0.704, k * (l + 0.012), 0.389, 0.176, 0.042, light)
      s.box(side * 0.718, 0.704, k * (l + 0.036), 0.027, 0.19, 0.028, black)
    }
  }
  if (cab) {
    s.box(0, top + 0.091, 0, 0.62, 0.186, 0.324, black)
    t.box(0, top + 0.123, 0, 0.536, 0.145, 0.331, 0xffce76)
    for (const side of [-1, 1])
      for (let j = 0; j < 19; j++)
        s.box((w + 0.012) * side, 0.616 + 0.064 * (j % 2), -0.86 + 0.092 * j, 0.033, 0.061, 0.092, black)
  }
  for (let j = 0; j < 5; j++)
    s.box(-0.18 - 0.128 * j, base + 0.033, front - 0.395, 0.057, 0.023, 0.4 + 0.063 * j, 0x521b20, 0, 0.32)
}
function crate(s: Shapes, x: number, y: number, z: number, a: number) {
  s.box(x, y + a * 0.5, z, a * 0.962, a * 0.94, a * 0.962, 0x70402b)
  for (const side of [-1, 1]) {
    s.box(x, y + a * 0.5, z + a * 0.48 * side, a * 1.29, 0.09, 0.052, 0xa77543, 0, 0, side * 0.785)
    s.box(x + a * 0.48 * side, y + a * 0.5, z, 0.052, 0.09, a * 1.29, 0xa77543, 0.785 * side)
    for (const k of [-1, 1]) {
      s.box(x + side * (a * 0.5 - 0.071), y + a * 0.5, z + k * (a * 0.5 - 0.071), 0.135, a, 0.135, 0xaa804d)
      const yy = y + a * 0.5 + (a * 0.5 - 0.063) * k
      s.box(x, yy, z + side * (a * 0.5 - 0.055), a, 0.126, 0.127, 0xba8552)
      s.box(x + side * (a * 0.5 - 0.055), yy, z, 0.126, 0.126, a, 0xab7844)
    }
  }
  s.box(x + 0.24, y + 0.36, z + a * 0.49, 0.31, 0.228, 0.011, 0xcabfa2)
  for (let j = 0; j < 6; j++)
    s.box(x + 0.173 + j * 0.025, y + 0.36, z + a * 0.498, 0.01, 0.132, 0.011, 0x312b28)
}
function prop(parent: T.Group, s: Shapes, t: Shapes, b: Obstacle, r: () => number) {
  switch (b.type) {
    case 'booth':
      ticketBooth(parent, s, t)
      break
    case 'wagon':
    case 'car':
    case 'cab':
    case 'van':
      vehicle(s, t, b)
      break
    case 'crate':
      crate(s, 0, 0, 0, b.w)
      break
    case 'boxes':
      crate(s, -0.31, 0, 0, 1.42)
      crate(s, -0.28, 1.42, 0, 1.11)
      crate(s, 0.66, 0, 0.026, 0.75)
      break
    case 'palm':
      palm(s, 0, 0.3, 0, 9.9, r)
      break
    case 'planter':
      s.box(0, 0.33, 0, b.w, 0.67, b.d, 0xaa896f)
      s.box(0, 0.39, 0, b.w + 0.02, 0.072, b.d + 0.02, 0x5c6860)
      s.box(0, 0.667, 0, b.w - 0.32, 0.069, b.d - 0.32, 0x2e2521)
      for (let j = 0; j < 38; j++) {
        const x = r() * 2 - 1,
          z = r() * 2 - 1,
          h = r() * 0.44 + 0.17
        s.face(
          [
            [x - 0.086, 0.68, z],
            [x + 0.085, 0.68, z],
            [x + r() * 0.44 - 0.22, 0.68 + h, z + r() * 0.6 - 0.3],
          ],
          shade(0x3b693d, 0.31 + r()),
        )
      }
      break
    case 'bin':
      s.box(0, 0.68, 0, 2.25, 1.14, 1.26, 0x2c6258)
      s.box(0, 1.32, 0, 2.39, 0.13, 1.38, black)
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) s.box(i * 0.41 - 1.03, 0.76, side * 0.649, 0.077, 0.91, 0.059, 0x234a48)
        s.box(side * 1.14, 0.85, 0, 0.09, 0.18, 1.4, silver)
        s.box(side * 0.916, 0.116, 0.51, 0.145, 0.214, 0.16, black)
        s.box(side * 0.916, 0.116, -0.51, 0.145, 0.214, 0.16, black)
      }
      for (let j = 0; j < 10; j++) s.box(-1.08 + j * 0.239, 1.39, 0, 0.047, 0.07, 1.25, 0x263036)
      break
    case 'block':
      s.form(
        [
          [0, b.w * 0.7, 0.51],
          [0.29, b.w * 0.7, 0.47],
          [0.69, b.w * 0.7, 0.21],
          [0.97, b.w * 0.7, 0.21],
        ],
        0xbca588,
        4,
      )
      for (const side of [-1, 1])
        for (let j = -4; j < 5; j++)
          s.box(j * 0.384, 0.814, 0.154 * side, 0.16, 0.281, 0.016, j % 2 ? 0x22232a : 0xf3a54a, 0, 0, -0.43)
      break
    case 'cooler':
      s.shell(0, 1.1, 0, 1.312, 2.2, 1, 0.1, black)
      s.box(-0.155, 1.29, 0.516, 0.86, 1.69, 0.074, 0xa4292d)
      s.box(0.428, 1.31, 0.53, 0.231, 0.61, 0.062, 0x41434a)
      for (let i = 0; i < 5; i++) t.box(0.426, 1.49 - i * 0.101, 0.569, 0.118, 0.034, 0.032, 0xb3ffff)
      panel(
        parent,
        textMap('FIZZ', 320, 152, '#e53225', '#ffded1', 'italic 900 145px "Barlow Condensed",sans-serif'),
        -0.155,
        1.33,
        0.56,
        0.85,
        0.475,
      )
      s.box(-0.15, 0.28, 0.522, 0.74, 0.148, 0.07, 0x060913)
      break
    case 'pump':
      s.shell(0, 0.63, 0, 1.07, 1.24, 1.18, 0.105, 0xc23929)
      s.shell(0, 1.56, 0, 1.03, 0.9, 1.13, 0.079, 0xe8cc9d)
      for (const side of [-1, 1]) {
        s.box(0.52 * side, 1.59, 0, 0.012, 0.414, 0.95, black)
        s.box(0.535 * side, 1.19, 0, 0.035, 0.106, 0.86, 0xe93412)
        for (let j = 0; j < 5; j++) t.box(0.537 * side, 1.58, -0.26 + 0.131 * j, 0.026, 0.145, 0.071, 0x88eabd)
        s.rod([0, 1.41, side * 0.48], [0, 0.48, side * 0.775], 0.04, black)
        s.rod([0, 0.48, side * 0.775], [0, 1.07, side * 0.56], 0.04, black)
      }
  }
}

function lodge(parent: T.Object3D, count: number, r: () => number) {
  const s = new Shapes(),
    t = new Shapes(),
    width = 5.35 * count
  s.box(0, 3.1, -2.48, width, 6.21, 4.92, 0xc69475)
  s.box(0, 1.04, -0.07, width, 2.12, 0.168, 0x276866)
  s.box(0, 3.08, -0.89, width + 0.16, 0.257, 4.82, 0x3d5357)
  s.box(0, 6.18, -1.13, width + 0.68, 0.236, 5.78, 0xbb4932)
  s.box(0, 6.33, -1.16, width + 0.75, 0.124, 5.88, 0x421e25)
  for (const y of [3.07, 6.17]) {
    s.box(0, y, 1.69, width + 0.452, 0.267, 0.24, 0x16404c)
    t.box(0, y + 0.067, 1.822, width + 0.53, 0.064, 0.039, y > 5 ? 0xff5426 : 0x29c0bb)
    for (const z of [0.42, 1.43]) s.box(0, y - 0.19, z, width, 0.118, 0.127, 0x254043)
  }
  for (const y of [3.41, 4.183]) s.box(0, y, 1.478, width, 0.073, 0.076, 0x6e7170)
  for (let i = 0; i < width / 0.31; i++)
    s.box(-width * 0.5 + i * 0.31, 3.697, 1.476, 0.031, 0.914, 0.038, 0x32414a)
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5 - count / 2) * 5.35
    s.box(x - 2.59, 3.09, 1.49, 0.194, 6.24, 0.206, 0x367876)
    for (const level of [0, 1]) {
      const y = 3.14 * level,
        win = x + 0.731,
        dx = x - 1.566
      const lit = r() > 0.48,
        open = r() < 0.27
      s.box(dx, y + 1.247, 0.032, 1.36, 2.526, 0.128, 0x27232c)
      s.box(dx, y + 1.201, 0.1, 1.183, 2.402, 0.058, open ? 0x0e1220 : level ? 0x127674 : 0x983327)
      if (open) {
        s.box(dx - 0.435, y + 1.207, 0.18, 0.236, 2.4, 0.207, 0x702827, 0, 0.64)
        t.box(dx + 0.46, y + 1.21, 0.146, 0.018, 2.37, 0.027, 0xf98a3b)
      } else {
        for (let j = 0; j < 4; j++) s.box(dx, y + 0.366 + j * 0.48, 0.133, 1.031, 0.024, 0.011, black)
        s.box(dx + 0.466, y + 1.066, 0.173, 0.091, 0.201, 0.06, 0xe3ad66)
      }
      s.box(win, y + 1.547, 0.03, 2.81, 1.808, 0.194, 0x3c282d)
      const color = lit ? (r() < 0.4 ? 0xe5783f : 0xab5f44) : 0x193446
      t.box(win, y + 1.547, 0.135, 2.612, 1.61, 0.036, color)
      for (let j = 0; j < 15; j++) {
        const u = r()
        const c = lit ? shade(0xc37046, 0.54 + u * 1.58) : shade(0x293747, 0.3 + u * 0.52)
        if (j < 4 || j > 10 || !open) t.box(win + (j - 7) * 0.167, y + 1.543, 0.16, 0.159, 1.53, 0.016, c)
      }
      for (const yy of [1, 1.55, 2.06]) s.box(win, y + yy, 0.187, 2.68, 0.033, 0.023, black)
      s.box(win, y + 1.521, 0.19, 0.048, 1.64, 0.032, black)
      s.box(win, y + 0.681, 0.177, 2.86, 0.102, 0.291, 0xb09578)
      if (r() < 0.32) {
        for (let k = 0; k < 3; k++)
          s.box(
            win,
            y + 1.104 + k * 0.404,
            0.24,
            2.82,
            0.165,
            0.073,
            shade(0x623e33, 0.64 + r()),
            0,
            0,
            (r() - 0.5) * 0.54,
          )
      }
      if (r() < 0.64) {
        s.box(x + 1.22, y + 0.38, 0.32, 1.33, 0.586, 0.646, 0x928775)
        for (let j = 0; j < 6; j++) s.box(x + 1.14, y + 0.198 + 0.069 * j, 0.656, 1.05, 0.043, 0.034, 0x28333c)
      }
      s.box(dx, y + 2.688, 0.376, 1.61, 0.165, 0.309, 0x102e37)
      t.box(dx, y + 2.655, 0.535, 1.47, 0.074, 0.065, 0xa3ffff)
      glow(parent, [dx, y + 2.651, 0.712], 0x16fff5, 2.7, 0.35, 1.13)
      s.box(dx + 0.79, y + 1.96, 0.142, 0.238, 0.32, 0.211, 0x303c39)
      t.box(dx + 0.79, y + 1.96, 0.254, 0.145, 0.174, 0.063, 0xffbe72)
    }
    if (i % 3 === 1) {
      s.box(x, 6.82, -1.41, 2.056, 0.83, 1.57, 0x58484a)
      for (let j = 0; j < 6; j++) s.box(x, 6.57 + j * 0.092, -0.61, 1.75, 0.048, 0.062, black)
    }
  }
  s.mesh(parent)
  t.mesh(parent, neon, false, false)
}
function roadside(parent: T.Object3D, r: () => number) {
  const s = new Shapes(),
    t = new Shapes()
  // A shuttered coffee shop and service lane.
  s.box(0, 2.28, -2.42, 36, 4.56, 4.84, 0x854c48)
  s.box(0, 0.71, 0.041, 36, 1.42, 0.19, 0x2b555c)
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 4.86
    s.box(x, 2.25, 0.068, 4.62, 2.62, 0.21, 0x222230)
    t.box(x, 2.25, 0.19, 4.37, 2.381, 0.049, i === 3 ? 0x102530 : 0x854537)
    for (let j = -2; j < 3; j++) s.box(x + j * 0.912, 2.25, 0.234, 0.096, 2.46, 0.062, 0x321f27)
    for (let j = 0; j < 7; j++) s.box(x, 3.37 - 0.167 * j, 0.232, 4.35, 0.092, 0.061, 0x45343e)
    for (let j = 0; j < 3; j++)
      s.box(x + r() * 0.5, 1.295 + r() * 0.623, 0.271, 4.3, 0.206, 0.073, 0x644030, 0, 0, r() * 0.4 - 0.2)
    s.box(x, 3.926, 0.61, 4.856, 0.164, 1.476, 0x274951)
    t.box(x, 3.883, 1.333, 4.86, 0.081, 0.118, 0xff4935)
    glow(parent, [x, 3.92, 1.42], 0xff4024, 4.98, 0.32, 1.49)
  }
  s.box(0, 4.486, -1, 36.34, 0.23, 4.14, 0x3a3339)
  s.box(0, 5.42, -0.027, 13.4, 1.8, 0.29, 0x10262e)
  t.box(0, 6.358, 0.164, 13.6, 0.05, 0.07, aqua)
  panel(
    parent,
    textMap(
      'PARADISE  DINER',
      1024,
      180,
      '#102128',
      '#fff8ba',
      'italic 900 152px "Barlow Condensed",sans-serif',
      '#ff4112',
    ),
    0,
    5.42,
    0.129,
    12.94,
    1.659,
  )
  s.mesh(parent)
  t.mesh(parent, neon, false, false)
}
function forecourt(scene: T.Scene, r: () => number, cinema: boolean) {
  const s = new Shapes(),
    t = new Shapes()
  if (!cinema) {
    s.box(16.8, 4.485, 10.3, 7.8, 0.53, 11.7, 0x865645)
    s.box(16.8, 4.797, 10.3, 8.01, 0.131, 11.87, 0xf5b575)
    for (const y of [4.35, 4.56]) t.box(16.8, y, 10.3, 7.88, 0.073, 11.78, pink)
    for (const z of [7.2, 13.1]) {
      s.box(16.8, 3.02, z, 0.52, 2.7, 0.51, 0xbcb2a5)
      for (const xx of [14.9, 18.9]) t.box(xx, 4.171, z, 0.238, 0.067, 3.484, 0xb6fdfa)
    }
    for (const x of [-21, -15.6, -10.2, -4.8, 0.6, 6, 11.4, 16.8, 22.2]) {
      s.box(x, 0.718, 19.394, 5.28, 1.45, 0.72, 0x735c55)
      s.box(x + 2.63, 2.18, 19.3, 0.17, 4.36, 0.168, 0x413f45)
      for (let j = 0; j < 13; j++)
        s.box(
          x - 2.46 + j * 0.41,
          2.446,
          19.395,
          0.367,
          2.08 + r() * 0.29,
          0.119,
          shade(0x334651, 0.6 + r() * 0.45),
        )
      for (const yy of [1.86, 3.2, 3.93]) s.box(x, yy, 19.242, 5.4, 0.064, 0.059, 0x272d36)
      for (let i = 0; i < 2; i++) s.box(x, 1 + i * 0.24, 18.99, 4.69, 0.065, 0.04, 0xd89148)
    }
  }
  // Silhouettes of the city beyond the perimeter.
  for (let i = 0; i < 101; i++) {
    const a = i * 2.4,
      rad = 47 + r() * 34
    const x = Math.sin(a) * rad,
      z = Math.cos(a) * rad
    const h = z > 0 ? 6 + r() * 21 : 3 + r() * 6
    const w = 4 + r() * 6,
      d = 5 + r() * 4
    s.box(x, h * 0.5, z, w, h, d, shade(0x1f2738, 0.35 + r() * 0.58))
    s.box(x, h + 0.34, z, w * 0.72, 0.76, d * 0.67, 0x151c2b)
    if (i % 3 === 0) {
      s.rod([x, h, z], [x, h + 4, z], 0.093, black)
      t.oval(x, h + 4, z, 0.127, 0.133, 0.123, pink, true)
    }
    if (z > 0) {
      for (let k = 0; k < Math.floor((h - 3) / 1.61); k++) {
        const y = h - 1.1 - k * 1.61
        s.box(x, y, z, w + 0.041, 0.88, d + 0.04, 0x111b2a)
        for (let j = 0; j < 6; j++) {
          if (r() < 0.67) continue
          const color = r() > 0.47 ? 0xcf986b : 0x6787a0
          t.box(x + (w * (j - 2.5)) / 6.65, y, z - d * 0.5 - 0.033, w * 0.086, 0.57, 0.042, color)
          t.box(
            x - Math.sign(x) * (w * 0.5 + 0.033),
            y,
            z + (d * (j - 2.5)) / 6.65,
            0.042,
            0.57,
            d * 0.084,
            color,
          )
        }
      }
    }
  }
  for (const z of [-25.7, 23.51]) {
    for (let j = 0; j < 6; j++) {
      const x = -35 + 14 * j
      s.rod([x, 0, z], [x, 10.7, z], 0.135, 0x38232a, 0.076, 8)
      for (const y of [9.42, 10.2]) s.box(x, y, z, 0.11, 0.107, 2.36, black)
      for (const offset of [-1, 0.46, 1]) {
        let last: XYZ = [x, 10.42, z + offset]
        for (let k = 1; k <= 9; k++) {
          const u = k / 9,
            b: XYZ = [x + u * 14, 10.42 - 4 * u * (1 - u) * (1 + offset * 0.23), z + offset]
          s.rod(last, b, 0.022, black, 0.022, 4)
          last = b
        }
      }
    }
  }
  for (let j = 0; j < 20; j++) {
    const a = j * 2.4
    const x = Math.cos(a) * 36,
      z = Math.sin(a) * 31
    if (z > 0 || Math.abs(x - 2.03) > (cinema ? 15 : 6.2)) palm(s, x, 0, z, 8 + r() * 11, r, 1.52)
  }
  for (const x of cinema ? [-22, -15.3, 15.65, 22.45] : [-21, -14.6, 11.25, 20.2])
    palm(s, x, 0, -21.63, 11 + r() * 5.6, r, 0.93)
  s.mesh(scene, matte, false, true)
  t.mesh(scene, neon, false, false)
}
function makeSign(group: T.Group) {
  const s = new Shapes(),
    t = new Shapes()
  s.box(0, 0.32, 0, 2.26, 0.65, 1.52, 0x9d8880)
  for (const side of [-1, 1]) s.box(0, 0.4, 0.77 * side, 1.94, 0.11, 0.02, 0xc79448)
  s.rod([0, 0.53, 0], [0, 7.68, 0], 0.236, 0x477479, 0.198, 10)
  s.box(-0.91, 6.41, 0, 1.76, 5.14, 0.248, 0x17636b, 0, 0, -0.18)
  s.box(-0.91, 6.41, 0, 1.57, 4.99, 0.263, 0x33898a, 0, 0, -0.18)
  s.box(0.26, 6.685, 0, 6.26, 2.236, 0.412, 0x6f232a)
  const board = motel()
  const vacancy = textMap(
    'NO VACANCY',
    512,
    95,
    '#170f19',
    '#ff7041',
    '800 97px "Barlow Condensed",sans-serif',
    '#ff1100',
  )
  for (const side of [1, -1]) {
    panel(group, board, 0.26, 6.685, side * 0.216, 6.1, 2.082, side > 0 ? 0 : pi)
    panel(group, vacancy, 0.1, 4.61, side * 0.217, 3.27, 0.639, side > 0 ? 0 : pi)
    glow(group, [0.4, 6.45, 0.37 * side], 0xff2208, 9.98, 0.32, 4.5)
  }
  s.box(0.1, 4.61, 0, 3.46, 0.751, 0.361, black)
  s.box(0.66, 5.41, 0, 6.21, 0.419, 0.498, 0xef3522)
  s.face(
    [
      [3.4, 4.78, 0.28],
      [4.62, 5.41, 0.28],
      [3.4, 6.07, 0.28],
    ],
    0xf42e1e,
  )
  t.box(0.623, 5.41, 0, 6.448, 0.095, 0.537, 0xffe081)
  for (const k of [-1, 1]) t.rod([3.46, 5.41 + k * 0.53, 0.302], [4.48, 5.41, 0.302], 0.061, 0xffda77)
  t.box(3.46, 5.41, 0.3, 0.097, 1.06, 0.092, 0xffef9b)
  for (let j = 0; j < 8; j++) {
    const a = j * pi * 0.25,
      l = j % 2 ? 0.52 : 0.94,
      x = -2.58,
      y = 7.908
    t.rod([x, y, 0.28], [x + Math.cos(a) * l, y + Math.sin(a) * l, 0.28], 0.089, 0xffef85, 0.006, 5)
  }
  glow(group, [-2.58, 7.91, 0.39], 0xffb646, 2.4, 0.95)
  s.mesh(group, metal)
  t.mesh(group, neon, false, false)
}

function location(parent: T.Scene, x: number, z: number, angle = 0) {
  const g = new T.Group()
  g.position.set(x, 0, z)
  g.rotation.y = angle
  parent.add(g)
  return g
}
export class Environment {
  ground: Ground
  sun: T.DirectionalLight
  sky: ReturnType<typeof sky>
  signs: T.PointLight[] = []
  private ambient = new T.HemisphereLight(0xffeef1, 0xcb8a84, 1.12)
  private fill = new T.DirectionalLight(0x8ac7ff, 1.02)
  private fog = new T.FogExp2(0x9b525c, 0.0148)
  private cinema?: ReturnType<typeof driveIn>
  constructor(
    scene: T.Scene,
    readonly arena: Layout = MOTEL,
  ) {
    const rand = rng(363),
      s = new Shapes(),
      t = new Shapes()
    scene.background = new T.Color(0xe76e69)
    scene.fog = this.fog
    const cinema = arena.theme === 'cinema'
    this.sky = sky(scene, cinema)
    this.ground = new Ground(scene, arena)
    scene.add(this.ambient)
    this.fill.position.set(3, 8, 12)
    scene.add(this.fill)
    this.sun = new T.DirectionalLight(0xffad67, 3.18)
    this.sun.position.set(8, 14, -23)
    this.sun.castShadow = true
    const shadow = this.sun.shadow
    Object.assign(shadow.camera, { left: -35, right: 35, bottom: -32, top: 32, near: 0.1, far: 84 })
    shadow.mapSize.set(2048, 2048)
    shadow.bias = -0.00036
    shadow.normalBias = 0.031
    scene.add(this.sun)
    if (cinema) this.cinema = driveIn(scene)
    else {
      lodge(location(scene, 0, -19.36), 9, rand)
      lodge(location(scene, 23.38, 0, -pi * 0.5), 8, rand)
      roadside(location(scene, -23.35, 0, pi * 0.5), rand)
    }
    forecourt(scene, rand, cinema)
    for (const b of arena.props) {
      if (b.type === 'sign') makeSign(location(scene, b.x, b.z, 0.237))
      else if (b.type !== 'wall' && b.type !== 'column') {
        const group = location(scene, b.x, b.z, b.turn * pi * 0.5)
        s.at(b.x, 0, b.z, b.turn * pi * 0.5, () =>
          t.at(b.x, 0, b.z, b.turn * pi * 0.5, () => prop(group, s, t, b, rand)),
        )
      }
    }
    // Scattered paper, bottles and broken timber.
    for (let i = 0; i < 203; i++) {
      const x = rand() * 45 - 22.5,
        z = rand() * 37 - 18.5
      const color = [0xb18f71, 0x54565e, 0x331d27, 0x242335][i % 4]
      if (i % 6 === 0) s.rod([x, 0.056, z], [x + 0.161, 0.056, z + 0.11], 0.051, 0x65282a)
      else s.box(x, 0.012, z, 0.04 + rand() * 0.24, 0.013, 0.08 + rand() * 0.24, color, 0, rand() * pi)
    }
    for (const x of [-12, 14])
      for (let i = 0; i < 8; i++)
        s.box(x + rand() * 3, 0.031, 17 + rand() * 1.2, 1.59, 0.059, 0.1, 0x76402e, 0, rand() * pi)
    s.mesh(scene, metal)
    t.mesh(scene, neon, false, false)
    const lamp = (x: number, y: number, z: number, c: Color, power: number, radius: number) => {
      const light = new T.PointLight(c, power, radius, 1.55)
      light.position.set(x, y, z)
      this.signs.push(light)
      scene.add(light)
    }
    if (cinema) {
      lamp(12.1, 3.91, 1.47, 0xff105a, 59, 11)
      lamp(-0.3, 7.4, -15.32, 0x89caff, 141, 22)
      lamp(4.62, 2.32, 10.87, 0xff104c, 63, 14)
      lamp(-19.78, 4.18, -0.3, 0x32fdff, 83, 17)
      lamp(-7.42, 2.41, 5.4, 0xff135e, 48, 10)
      return
    }
    lamp(-5.4, 4.9, -5.4, 0xff310f, 41, 11)
    lamp(-2, 3.4, -16.7, 0x11fffc, 45, 14)
    lamp(17, 3.25, 9, 0x37dfff, 30, 10)
    lamp(-19.8, 3.5, 1.7, 0xff4616, 36, 13)
    lamp(20.6, 3.73, -6, 0x2effee, 33, 10)
  }
  update(cam: T.PerspectiveCamera, time: number, wave = 1, waveTime = 0) {
    const { night, red } = daylight(wave, waveTime, !!this.cinema)
    this.sky(cam, time, night, red)
    if (this.cinema) {
      this.cinema(time)
      this.signs[1].intensity = 118 + Math.sin(time * 73) * 16
      this.signs[2].intensity = 61 + Math.sin(time * 4) * 16
    } else {
      this.signs[0].intensity = 37 + Math.sin(time * 9) * 1.5 + (time % 7 < 0.12 ? -26 : 0) + night * 18
      this.signs[1].intensity = 45 + night * 30
      this.signs[2].intensity = 30 + night * 20 + Math.sin(time * 5) * 3
      this.signs[3].intensity = 36 + night * 24
      this.signs[4].intensity = 33 + night * 19
    }
    tint(this.fog.color, 0x9b525c, 0x292347, 0x591429, night, red)
    this.fog.density = 0.0148 + 0.004 * night
    tint(this.ambient.color, 0xffedf0, 0x8eabff, 0xb9a0e9, night, red)
    tint(this.ambient.groundColor, 0xbc817f, 0x815876, 0x983347, night, red)
    tint(this.fill.color, 0x86c3fc, 0x6095eb, 0xfc555b, night, red)
    tint(this.sun.color, 0xffae63, 0x738eee, 0xff4616, night, red)
    this.ambient.intensity = 1.06 - night * 0.12
    this.sun.intensity = 3.1 - night * 1.28 + red * 0.7
    this.fill.intensity = 0.93 - night * 0.05
  }
}
