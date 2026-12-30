import * as T from 'three'
import { glow, metal, neon, paint, panel, Shapes, shade } from './geometry'
import { balcony, depth, jumpPads, lane, lodges, notch, roof, run, steps, storey, type RoomDoor } from './motel'

const aqua = 0x60fff2,
  ember = 0xff623b,
  ink = 0x172633,
  brass = 0xb27b47
const yellow = 0xffb427
const sign = (text: string, color: string) =>
  paint(512, 112, (c) => {
    c.fillStyle = '#10202b'
    c.fillRect(0, 0, 512, 112)
    c.strokeStyle = c.fillStyle = color
    c.lineWidth = 5
    c.strokeRect(4, 4, 504, 104)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'italic 900 87px "Barlow Condensed", sans-serif'
    c.shadowBlur = 11
    c.shadowColor = color
    c.fillText(text, 256, 54, 468)
  })
function desertPrint(night = false) {
  return paint(384, 224, (c) => {
    c.fillStyle = night ? '#566590' : '#f58a54'
    c.fillRect(0, 0, 384, 224)
    c.fillStyle = night ? '#9ae8f7' : '#ffdf8c'
    c.beginPath()
    c.arc(244, 88, 57, 0, Math.PI * 2)
    c.fill()
    for (let i = 0; i < 3; i++) {
      c.fillStyle = (night ? ['#1d5477', '#132c56', '#111a33'] : ['#b84e53', '#632e4b', '#193447'])[i]
      c.beginPath()
      c.moveTo(0, 224)
      for (let j = 0; j <= 16; j++)
        c.lineTo(j * 24, 110 + i * 31 + Math.cos(j * 0.7 - i) * 25 + Math.sin(j * 3) * 9)
      c.lineTo(384, 224)
      c.fill()
    }
    c.fillStyle = night ? '#96c7e4' : '#ffd790'
    for (let i = 0; i < 5; i++) c.fillRect(202 + i * 4, 161 + i * 10, 54 - i * 9, 3)
  })
}

function doorPanel(color: number) {
  const s = Shapes.scenery()
  // Hardware stays shallow enough to slide inside the 21 cm wall.
  s.box(0, 1.45, 0, 2.08, 2.9, 0.104, color)
  for (const face of [-1, 1]) {
    s.box(0, 0.174, face * 0.058, 1.95, 0.245, 0.012, brass)
    for (const x of [-0.77, 0.77]) s.box(x, 1.42, face * 0.06, 0.026, 2.29, 0.014, brass)
    for (const [y, h] of [
      [0.79, 0.71],
      [1.9, 1.21],
    ]) {
      s.shell(0, y, face * 0.059, 1.3, h, 0.016, 0.09, ink)
      s.shell(0, y, face * 0.07, 1.23, h - 0.07, 0.016, 0.066, shade(color, 0.7))
    }
    for (const size of [0.53, 0.44, 0.2])
      s.box(
        0,
        1.91,
        face * (0.09 - size * 0.02),
        size,
        size,
        0.006,
        size === 0.44 ? color : brass,
        0,
        0,
        Math.PI / 4,
      )
    s.box(-0.794, 1.24, face * 0.068, 0.192, 0.457, 0.029, ink)
    s.box(-0.794, 1.33, face * 0.085, 0.097, 0.029, 0.008, aqua)
    s.box(-0.745, 1.17, face * 0.09, 0.217, 0.056, 0.02, 0xffc471)
  }
  return s.geometry()
}

function crossingPads(scene: T.Scene) {
  const trim = Shapes.scenery(),
    paint = Shapes.scenery()
  for (const [i, p] of jumpPads.entries()) {
    const dir = i ? -1 : 1
    trim.box(p.x, roof + 0.01, p.z, 2.31, 0.019, 2.85, ink)
    for (const side of [-1, 1]) {
      paint.box(p.x + side * 1.096, roof + 0.023, p.z, 0.046, 0.016, 2.85, aqua)
      for (let j = 0; j < 3; j++)
        paint.box(
          p.x + side * 0.39,
          roof + 0.025,
          p.z + dir * (0.84 - j * 0.52),
          0.92,
          0.018,
          0.18,
          j === 0 ? 0xffdf8c : aqua,
          0,
          side * dir * 0.49,
        )
    }
    const edge = p.z + dir * 1.6
    for (let j = -4; j <= 4; j++) {
      trim.box(p.x + j * 0.25, roof + 0.88, edge, 0.25, 0.1, 0.2, j % 2 ? ink : yellow)
    }
    panel(
      scene,
      sign(i ? 'NORTH   ↑' : 'EAST   ↑', '#9cfff4'),
      p.x,
      roof + 0.54,
      edge - dir * 0.11,
      2.11,
      0.48,
      i ? 0 : Math.PI,
    )
    const marker = panel(scene, sign('JUMP', '#ffcf61'), p.x, roof + 0.036, p.z - dir * 0.99, 1.7, 0.43)
    marker.rotation.set(-Math.PI / 2, 0, i ? 0 : Math.PI)
  }
  trim.mesh(scene)
  paint.mesh(scene, neon, false, false)
}

export function buildLodges(scene: T.Scene, random: () => number) {
  const art = [desertPrint(), desertPrint(true)]
  const panels: T.Mesh[] = []
  const designs = [doorPanel(0x995040), doorPanel(0x206168)]
  crossingPads(scene)
  for (const { w, blocks, rooms } of lodges) {
    const group = new T.Group(),
      s = Shapes.scenery(),
      lights = Shapes.scenery()
    group.position.set(w.east ? 23 : 0, 0, w.east ? 0 : -19)
    group.rotation.y = w.east ? -Math.PI / 2 : 0
    scene.add(group)
    const a = w.stair,
      span = w.end - w.start
    const label = (
      text: string,
      x: number,
      y: number,
      z: number,
      width: number,
      color = '#ffce80',
      back = false,
    ) => {
      panel(group, sign(text, color), x, y, z, width, width * 0.225, back ? Math.PI : 0)
    }
    for (const b of blocks) {
      s.box(b.u, (b.bottom + b.top) / 2, -b.v, b.width, b.top - b.bottom, b.length, b.color)
    }
    // Lit balcony fascias, parapet caps and copper expansion joints.
    for (const y of [storey, roof]) {
      const end = y === roof && !w.east ? notch : w.end
      const center = (w.start + end) / 2
      s.box(center, y - 0.085, balcony + 0.03, end - w.start, 0.27, 0.18, ink)
      lights.box(center, y - 0.08, balcony + 0.135, end - w.start, 0.065, 0.049, y === roof ? ember : aqua)
      const ranges =
        y === roof
          ? [
              [w.start, w.ladder - 0.6],
              [w.ladder + 0.6, end],
            ]
          : [[w.start, end]]
      for (const [left, right] of ranges) {
        s.box((left + right) / 2, y + 0.866, balcony, right - left, 0.085, 0.19, brass)
        for (let j = left; j < right; j += 0.66) s.box(j, y + 0.39, balcony + 0.082, 0.04, 0.81, 0.05, 0x416671)
      }
      for (let u = w.start + 1; u < end; u += 3.1) {
        lights.box(u, y - 0.208, 1.29, 1.55, 0.066, 0.135, 0xffcb8b)
        s.box(u, y + 0.014, 1.25, 0.024, 0.031, 2.5, 0x273849)
      }
    }
    for (const { x, width, door, number } of rooms) {
      s.box(x, 0, -depth / 2, width, 0.014, depth, 0x494252)
      for (const level of [0, 1]) {
        const y = level * storey,
          lobby = number === 4 && level === 0
        const warm = (number + level) % 3 !== 0
        const fabric = [0xac4736, 0x217775, 0x985234, 0x635784][(number + level) % 4]
        const win = x + width * 0.234,
          ww = width * 0.425
        if (!lobby) {
          const mesh = new T.Mesh(designs[level], metal)
          mesh.position.set(door, y, 0)
          mesh.castShadow = mesh.receiveShadow = true
          group.add(mesh)
          panels.push(mesh)
        }
        // Recessed door frames, an illuminated room number and an inset blind.
        for (const side of [-1, 1]) {
          s.box(door + side * 1.064, y + 1.46, 0, 0.112, 2.92, 0.34, ink)
          lights.box(door + side * 1.01, y + 1.46, 0.18, 0.024, 2.92, 0.025, warm ? 0xff994d : aqua)
        }
        s.box(door, y + 2.94, 0.066, 2.24, 0.124, 0.25, ink)
        s.box(door, y + 3.08, 0.13, 2.16, 0.18, 0.33, 0x2d454a)
        lights.box(door, y + 3.07, 0.305, 1.98, 0.076, 0.06, 0x97fffa)
        glow(group, [door, y + 3.04, 0.38], aqua, 2.66, 0.32, 0.87)
        const code = 100 + level * 100 + number
        label(
          lobby ? 'RECEPTION' : String(code),
          door,
          y + 2.66,
          0.2,
          lobby ? 2.03 : 1.34,
          lobby ? '#ffd066' : '#abffff',
        )
        for (const inside of [false, true]) {
          const side = inside ? -1 : 1
          s.box(win, y + 1.58, side * 0.135, ww + 0.21, 1.92, 0.084, ink)
          lights.box(win, y + 1.58, side * 0.19, ww, 1.76, 0.026, warm ? 0xbc6746 : 0x315265)
          for (let j = 0; j < 13; j++) {
            const color = shade(warm ? 0xba633d : 0x253647, 0.36 + random() * 1.3)
            lights.box(win + ((j - 6) * ww) / 13, y + 1.58, side * 0.21, ww / 14, 1.75, 0.024, color)
          }
          for (const h of [0.7, 1.58, 2.47]) s.box(win, y + h, side * 0.23, ww + 0.16, 0.052, 0.08, ink)
          s.box(win, y + 1.58, side * 0.23, 0.063, 1.78, 0.08, ink)
          s.box(win, y + 0.642, side * 0.18, ww + 0.33, 0.084, 0.26, brass)
        }
        if (!warm)
          for (let j = 0; j < 2; j++)
            s.box(win, y + 1.28 + j * 0.6, 0.29, ww + 0.15, 0.178, 0.062, 0x65432b, 0, 0, 0.31 - j * 0.52)
        // Patterned rugs, dado panels, a framed desert print and a shaded wall light.
        s.box(x, y + 0.016, -3.05, width - 0.83, 0.016, 4.2, fabric)
        for (const side of [-1, 1]) {
          s.box(x + side * (width / 2 - 0.56), y + 0.028, -3.05, 0.04, 0.009, 3.94, brass)
          s.box(x, y + 0.028, -3.05 + side * 1.97, width - 1.1, 0.009, 0.04, brass)
          s.box(x + side * (width / 2 - 0.116), y + 0.53, -3.77, 0.054, 1.06, 7.24, 0x45313a)
          s.box(x + side * (width / 2 - 0.13), y + 1.06, -3.77, 0.074, 0.082, 7.24, brass)
        }
        for (let j = -1; j <= 1; j++)
          s.box(x - 0.57, y + 0.029, -3 + j * 1.07, 0.55, 0.011, 0.55, 0xc58a55, 0, Math.PI / 4)
        s.box(x, y + 0.54, -7.37, width - 0.16, 1.08, 0.08, 0x49303a)
        s.box(x, y + 1.09, -7.33, width - 0.16, 0.056, 0.09, brass)
        s.box(x - 1.06, y + 1.98, -7.36, 1.94, 1.2, 0.126, ink)
        panel(group, art[warm ? 0 : 1], x - 1.06, y + 1.98, -7.284, 1.78, 1.04)
        const lightX = x - width / 2 + 0.19
        s.box(lightX, y + 1.93, -4.05, 0.18, 0.73, 0.39, ink)
        lights.box(lightX + 0.054, y + 1.93, -4.05, 0.19, 0.56, 0.32, 0xffcf87)
        glow(group, [lightX + 0.2, y + 1.93, -4.05], 0xff792e, 2.98, 0.54)
        lights.box(x, y + storey - 0.212, -3.31, 0.42, 0.067, 1.72, 0xffeac9)
        if (lobby) {
          s.box(x + 0.95, 1.11, -3.95, 3.36, 0.094, 0.98, 0xecaa63)
          for (let j = 0; j < 13; j++) s.box(x - 0.53 + j * 0.245, 0.52, -3.492, 0.046, 1, 0.04, brass)
          s.box(x + 1.53, 1.32, -4.05, 0.83, 0.42, 0.41, ink)
          lights.box(x + 1.53, 1.37, -3.83, 0.64, 0.16, 0.043, aqua)
          s.oval(x + 0.47, 1.23, -3.77, 0.14, 0.117, 0.14, brass)
          label('SUNSET  MOTEL', x, 2.53, -7.11, 3.75)
          for (let j = 0; j < 15; j++) {
            const u = x + 0.28 + (j % 5) * 0.43,
              h = 1.2 + Math.floor(j / 5) * 0.33
            s.box(u, h, -7.22, 0.386, 0.282, 0.16, ink)
            lights.box(u, h, -7.129, 0.12, 0.05, 0.01, 0xffc364)
          }
        } else {
          const bed = x + 1.15
          s.box(bed, y + 0.78, -7.22, 2.22, 1.56, 0.2, 0x382738)
          for (let j = 0; j < 7; j++) s.box(bed + (j - 3) * 0.3, y + 1.13, -7.094, 0.265, 0.69, 0.063, 0x743d39)
          const table = x - 0.31
          for (let i = 0; i < 2; i++) {
            s.box(table, y + 0.24 + i * 0.28, -6.43, 0.7, 0.24, 0.041, 0x924e36)
            s.box(table, y + 0.25 + i * 0.28, -6.393, 0.24, 0.037, 0.057, brass)
          }
          s.box(table, y + 0.69, -6.86, 0.85, 0.069, 0.91, 0x341f29)
          s.rod([table, y + 0.71, -6.83], [table, y + 1.1, -6.83], 0.056, brass)
          s.rod([table, y + 0.72, -6.83], [table, y + 0.79, -6.83], 0.18, brass, 0.139, 10)
          lights.rod(
            [table, y + 1, -6.83],
            [table, y + 1.32, -6.83],
            0.259,
            warm ? 0xffbc61 : 0x81cfc9,
            0.163,
            12,
          )
          glow(group, [table, y + 1.12, -6.55], warm ? 0xff9d36 : 0x47fff3, 2.2, 0.52)
          s.box(bed, y + 0.58, -5.8, 2.06, 0.235, 2.85, 0xe3c19b)
          s.box(bed, y + 0.633, -5.31, 2.12, 0.183, 1.94, fabric)
          for (let j = 0; j < 3; j++) s.box(bed, y + 0.73, -4.63 - j * 0.1, 2.124, 0.014, 0.047, 0xe6ab69)
          for (const j of [-1, 1])
            s.oval(bed + j * 0.49, y + 0.825, -6.79, 0.52, 0.155, 0.32, 0xe8d6be, false, -0.2, j * 0.085)
          s.box(bed, y + 0.76, -6.14, 2.14, 0.107, 0.22, 0xedcfa3)
          s.box(bed, y + 2.07, -7.31, 1.32, 0.14, 0.19, ink)
          lights.box(bed, y + 2.04, -7.205, 1.21, 0.1, 0.053, 0xffd587)
          glow(group, [bed, y + 1.98, -7.03], 0xff8730, 2.6, 0.49)
        }
      }
    }
    // From the courtyard go up the cyan flight. At the shared landing the
    // middle passage leads to rooms, and the amber return flight to the roof.
    label('←   STAIRS', a + lane / 2, 1.8, 0.135, 4.25, '#88fff2')
    label('ROOMS   +   TERRACE', a + lane / 2, 1.06, 0.14, 3.15)
    label('←   STAIRS', a + lane, storey + 1.68, 0.13, 2.03, '#88fff2')
    label('LEVEL  2', a - lane, storey + 1.63, -7.37, 1.83, '#88fff2')
    label('←   EXIT', a + lane, storey + 1.63, -7.37, 1.83, '#88fff2')
    label('ROOMS', a, storey + 2.78, -run - 0.05, 1.86, '#88fff2', true)
    label('TERRACE', a + lane, storey + 2.78, -run - 0.05, 1.86, '#ffce80', true)
    label('COURTYARD', a - lane, storey + 2.78, -run - 0.05, 1.86, '#88fff2', true)
    s.box(a, storey + 2.78, -run, 3 * lane, 0.48, 0.075, ink)
    label('TERRACE   →', a, storey + 1.91, -7.37, 2.8)
    label('ROOMS   ↓', a, storey + 1.19, -7.37, 2.12, '#88fff2')
    label('↓   STAIRS', a + lane, roof + 0.52, -run - 0.08, 2, '#ffce80', true)
    label('↓   STAIRS', a + lane, roof + 0.52, -run + 0.08, 2, '#ffce80')
    for (const side of [-1, 1]) {
      lights.box(a + lane + (side * lane) / 2, roof + 0.858, -run / 2, 0.16, 0.065, run, 0xff9141)
      for (let i = 0; i < 10; i++)
        s.box(a + lane + (side * lane) / 2, roof + 0.444, -0.25 - i * 0.5, 0.15, 0.72, 0.119, brass, 0.28)
    }
    for (let j = 0; j < 2; j++) {
      const u = a + (j ? lane : -lane),
        y = j * storey,
        dir = j ? 1 : -1,
        start = j ? -run : 0
      for (let i = 0; i < steps; i++) {
        const z = start + (dir * i * run) / steps,
          h = y + ((i + 1) * storey) / steps
        lights.box(u, h - 0.012, z - dir * 0.008, lane - 0.17, 0.035, 0.05, j ? 0xffa04e : 0x48e2de)
        s.box(u, h + 0.006, z + dir * 0.09, lane - 0.19, 0.016, 0.068, ink)
      }
      for (const side of [-1, 1]) {
        const x = u + side * (lane * 0.5 - 0.16)
        s.rod([x, y + 0.95, start], [x, y + storey + 0.95, start + dir * run], 0.052, brass)
        for (let i = 0; i < 5; i++) {
          const z = start + (dir * run * i) / 5,
            h = y + (storey * i) / 5
          s.box(x, h + 0.5, z, 0.06, 0.97, 0.06, ink)
        }
      }
    }
    for (const u of [a - lane, a + lane]) {
      lights.box(u, storey + 2.88, -7.36, 2, 0.099, 0.086, 0xffc483)
      glow(group, [u, storey + 2.8, -7.25], 0xff8833, 3.4, 0.55)
    }
    // Direction boards face the player as they emerge from the stairwell.
    label(
      w.east ? 'JUMP  →' : '←  JUMP',
      a + lane + (w.east ? -3.1 : 1.7),
      roof + 0.48,
      balcony - 0.08,
      2.26,
      '#9cfff4',
      true,
    )
    label('LADDER  →', a + lane - (w.east ? 0.5 : 1.7), roof + 0.48, balcony - 0.08, 2.26, '#ffcf61', true)
    // Courtyard ladder, with the last two handles projecting above the deck.
    const u = w.ladder,
      railZ = balcony + 0.32
    for (const side of [-1, 1]) {
      const x = u + 0.55 * side
      s.rod([x, 0.025, railZ], [x, roof + 1.11, railZ], 0.075, yellow)
      s.rod([x, roof + 1.11, railZ], [x, roof + 1.11, balcony - 0.52], 0.075, yellow)
      s.rod([x, roof, balcony - 0.52], [x, roof + 1.11, balcony - 0.52], 0.074, yellow)
      for (const h of [0.16, storey, roof]) {
        s.box(x, h, balcony + 0.13, 0.15, 0.19, 0.4, ink)
        lights.box(x, h + 0.12, railZ, 0.158, 0.091, 0.158, 0xffdf85)
      }
      lights.box(x, roof + 1.11, balcony - 0.56, 0.16, 0.105, 0.083, aqua)
      s.box(x, 0.06, railZ, 0.31, 0.12, 0.29, ink)
    }
    for (let j = 1; j <= 21; j++) {
      const h = (j * roof) / 21
      s.rod([u - 0.55, h, railZ], [u + 0.55, h, railZ], 0.053, j % 3 ? 0xb5bbb9 : yellow)
      s.box(u, h, railZ, 0.63, 0.093, 0.116, ink)
      if (!(j % 3)) lights.box(u, h, railZ + 0.06, 0.58, 0.024, 0.014, yellow)
    }
    label('ROOF  ↑', u, storey + 0.45, railZ + 0.088, 1.83)
    const down = panel(group, sign('↓  LADDER', '#ffcf61'), u, roof + 0.04, balcony - 1.24, 2.1, 0.5)
    down.rotation.set(-Math.PI / 2, 0, Math.PI)
    for (let j = -4; j <= 4; j++)
      s.box(u + j * 0.257, roof + 0.024, balcony - 0.74, 0.18, 0.036, 0.36, j % 2 ? ink : yellow, 0, 0.32)
    // Roof vents and warm strings of festoon lights overlooking the parking lot.
    for (const u of [w.start + 4, w.end - 4]) {
      for (let i = 0; i < 7; i++) s.box(u, roof + 0.22 + i * 0.124, -3.875, 2.28, 0.065, 0.08, ink)
      s.box(u, roof + 1.16, -4.8, 2.74, 0.096, 1.89, 0x9a8176)
      for (const side of [-1, 1])
        s.rod([u + side * 0.66, roof + 1.2, -4.8], [u + side * 0.66, roof + 1.257, -4.8], 0.53, ink, 0.53, 14)
    }
    for (let i = 0; i <= 4; i++) {
      const x = w.start + (i * span) / 4
      s.box(x, roof + 1.57, -7.36, 0.111, 3.14, 0.111, ink)
      if (!i) continue
      for (let j = 0; j < 12; j++) {
        const u = x - (j * span) / 48,
          h = roof + 3.12 - 0.55 * Math.sin((j * Math.PI) / 12)
        s.rod(
          [u, h, -7.36],
          [u - span / 48, roof + 3.12 - 0.55 * Math.sin(((j + 1) * Math.PI) / 12), -7.36],
          0.017,
          ink,
          0.017,
          4,
        )
        lights.oval(u, h - 0.081, -7.36, 0.07, 0.116, 0.07, j % 3 ? 0xffda7a : ember, true)
      }
    }
    s.mesh(group)
    lights.mesh(group, neon, false, false)
  }
  return (doors: RoomDoor[]) =>
    doors.forEach((door, i) => {
      panels[i].position.x = door.u + door.offset
      panels[i].visible = door.offset < 2.08
    })
}
