import * as T from 'three'
import { gates } from './driving'
import { glow, metal, neon, paint, panel, Shapes } from './geometry'
import { WEST } from './west'
import { rng } from './math'

const ink = 0x142331,
  red = 0xff4d26,
  cyan = 0x36ffed,
  white = 0xffecc3
function sign(title: string, color: string) {
  return paint(1024, 160, (c) => {
    c.fillStyle = '#101d2b'
    c.fillRect(0, 0, 1024, 160)
    c.shadowBlur = 19
    c.shadowColor = color
    c.fillStyle = color
    c.font = 'italic 900 140px "Barlow Condensed",sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(title, 504, 73, 787)
    c.shadowBlur = 0
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++)
        for (const x of [6, 910]) {
          if ((i + j) % 2) c.fillRect(x + j * 36, 8 + i * 36, 36, 36)
        }
  })
}
export function circuit(scene: T.Scene, cinema: boolean) {
  const s = Shapes.scenery(),
    t = Shapes.scenery()
  const club = new T.Group(),
    sport = new T.Group()
  scene.add(club, sport)
  club.visible = false
  const pit = Shapes.scenery(),
    glints = Shapes.scenery(),
    garage = sign('GARAGE  /  CAR SHOP', '#8affde')
  // The shop is a drive-through. Keep all equipment behind the lane lines.
  for (const k of [-1, 1]) {
    panel(club, garage, -66 + k * 7.62, 5.81, 10, 13, 1.55, (k * Math.PI) / 2)
    const z = 10 + k * 3.01
    for (let j = -1; j <= 1; j++) {
      const x = -66 + 5 * j
      glints.box(x, 3.94, z, 4.41, 0.127, 0.144, cyan)
      glints.box(x, 4.966, 10 + k * 1.93, 3.85, 0.09, 0.16, white)
      for (const side of [-1, 1]) glints.box(x + side * 2.16, 2.01, z, 0.097, 3.97, 0.148, cyan)
      if (j)
        for (let i = -4; i <= 4; i++)
          glints.box(x + i * 0.46, 0.46, z, 0.218, 0.55, 0.096, i % 2 ? 0xffac21 : ink, 0, 0, 0.42)
    }
    for (const x of [-72.78, -59.22]) {
      pit.box(x, 2.41, z, 0.54, 4.82, 0.45, ink)
      glints.box(x, 2.49, z - k * 0.23, 0.23, 3.91, 0.05, cyan)
    }
    const line = 10 + k * 2.31
    glints.box(-66, 0.042, line, 13.61, 0.031, 0.116, cyan)
    for (const side of [-1, 1]) {
      glints.box(-66 + side * 6.75, 0.044, line - k * 0.613, 0.103, 0.043, 1.32, cyan)
      for (let i = 0; i < 3; i++)
        glints.box(
          -66 + side * (8.73 + i * 1.96),
          0.046,
          10 + k * 0.775,
          0.3,
          0.03,
          1.878,
          i === 1 ? white : cyan,
          0,
          -side * k * 0.59,
        )
    }
  }
  pit.mesh(club, metal)
  glints.mesh(club, neon, false, false)
  const name = sign('SUNSET CIRCUIT', '#ffcc72'),
    gas = sign('OCTANE  99', '#88ffec')
  // A flyover links the two pit buildings above the westbound shortcut.
  for (const side of [-1, 1]) {
    const z = 10 + 5 * side
    s.box(-66, 4, z, 15, 2, 3.2, cinema ? 0x364370 : 0xbe6045)
    s.box(-66, 0.01, z, 15, 0.04, 3.2, 0x344560)
    for (const k of [-1, 1]) {
      s.box(-66 + k * 7.4, 1.5, z, 0.2, 3, 3.2, ink)
      s.box(-66 + k * 6.72, 0.57, z, 1.18, 1.14, 2.68, red)
      for (let j = 0; j < 5; j++) s.box(-66 + k * 6.13, 0.22 + j * 0.19, z, 0.045, 0.056, 2.53, ink)
      for (const j of [-1, 1])
        s.rod([-66 + k * 6.72, 1.14, z + j * 0.56], [-66 + k * 6.72, 1.63, z + j * 0.56], 0.46, ink, 0.46, 14)
      t.box(-66 + k * 3, 2.95, z, 3.81, 0.08, 0.25, white)
    }
    for (const end of [-1, 1]) {
      const face = z + end * 1.61
      for (const k of [-1, 1]) {
        s.box(-66 + k * 4.325, 1.5, z + end * 1.5, 6.35, 3, 0.2, ink)
        t.box(-66 + k * 1.15, 1.5, face, 0.064, 3, 0.22, cyan)
      }
      t.box(-66, 2.96, face, 2.33, 0.067, 0.22, white)
      for (let j = 0; j < 3; j++) {
        if (j === 1) continue
        const x = -71 + j * 5
        s.box(x, 1.96, face, 4.71, 3.92, 0.136, ink)
        s.box(x, 1.91, face + end * 0.08, 4.34, 3.73, 0.062, 0x47576a)
        for (let i = 0; i < 16; i++) s.box(x, 0.19 + i * 0.23, face + end * 0.114, 4.29, 0.041, 0.034, 0x263444)
        for (let i = -1; i < 2; i++)
          t.box(x + i * 1.22, 2.78, face + end * 0.138, 1.12, 0.39, 0.049, i ? 0x335566 : 0xef984e)
        t.box(x, 4.26, face, 4.42, 0.119, 0.58, white)
      }
    }
    for (const x of [-73.51, -58.49]) {
      s.box(x, 2.14, z, 0.07, 3.37, 2.95, ink)
      for (let i = -3; i <= 3; i++) t.box(x, 2.28 + i * 0.4, z, 0.103, 0.16, 2.68, side > 0 ? cyan : red)
    }
    const x = -66 + side * 7.5
    panel(sport, name, x + side * 0.12, 5.81, 10, 13, 1.55, (side * Math.PI) / 2)
    glow(scene, [x + side * 0.24, 5.81, 10], 0xff7339, 14, 0.27, 3)
    panel(scene, gas, -66, 4.91, 44 + 8.08 * side, 8.5, 0.9, side < 0 ? Math.PI : 0)
    t.box(-66, 4.67, 44 + 8 * side, 12, 0.088, 0.12, cyan)
    t.box(-66 + side * 6, 5.11, 44, 0.18, 0.097, 16, cyan)
    for (const z of [39, 49]) {
      s.box(-66, 3.2, z, 0.54, 2.92, 0.54, 0xb3bcc9)
      t.box(-66 + side * 3, 4.56, z, 0.31, 0.082, 5, white)
    }
  }
  s.box(-66, 5.82, 10, 15.12, 1.64, 13.36, ink)
  t.box(-66, 6.68, 10, 15.32, 0.124, 13.56, red)
  t.box(-66, 5.02, 10, 15.32, 0.091, 13.56, cyan)
  s.box(-66, 4.94, 44, 12, 0.66, 16, 0x226476)
  const change = gates.map(({ x, z, across }, i) => {
    const g = new T.Group()
    g.position.set(x, 0, z)
    g.rotation.y = across ? Math.PI / 2 : 0
    scene.add(g)
    const frame = Shapes.scenery(),
      strip = Shapes.scenery()
    const banner = sign('GATE  0' + (i + 1), '#fff5dd')
    for (const k of [-1, 1]) {
      frame.box(k * 6.5, 2.4, 0, 0.56, 4.8, 0.56, ink)
      for (let j = 0; j < 8; j++) frame.box(k * 6.5, 0.15 + j * 0.29, 0, 0.585, 0.138, 0.584, 0xff9c3a)
      strip.box(k * 6.5, 3.31, 0, 0.59, 2.04, 0.59, 0xffffff)
      panel(g, banner, 0, 4.86, k * 0.337, 7, 1.04, k < 0 ? Math.PI : 0)
      for (let j = 0; j < 3; j++)
        strip.box(k * (4.27 + j * 0.65), 4.86, 0, 0.267, 0.621, 0.72, 0xffffff, 0, 0, -0.49)
    }
    frame.box(0, 4.86, 0, 13.62, 1.16, 0.64, ink)
    strip.box(0, 4.26, 0, 13.59, 0.109, 0.715, 0xffffff)
    strip.box(0, 0.019, 0, 12.54, 0.028, 0.14, 0xffffff)
    frame.mesh(g, metal)
    const lit = neon.clone()
    strip.mesh(g, lit, false, false)
    const halo = glow(g, [0, 4.16, 0], cyan, 13, 0.4, 1.67)
    return (completed: boolean) => {
      lit.color.set(completed ? 0x317259 : cyan)
      halo.visible = !completed
    }
  })
  // Floodlit stands, a city skyline and reflectors on the outer bends.
  const random = rng(1242)
  for (let i = 0; i < 16; i++) {
    const z = -19 + i * 6
    if (z > -3 && z < 23) continue
    const h = 7 + random() * 22
    s.box(WEST.edge - 14, h * 0.5, z, 11, h, 5.9, 0x1d2842)
    for (let j = 0; j < h - 2; j += 2)
      for (let k = -1; k <= 1; k++)
        if (random() < 0.5)
          t.box(WEST.edge - 8.46, j + 1, z + 1.48 * k, 0.083, 0.7, 1.06, random() < 0.42 ? 0xfbb166 : 0x557794)
    if (i > 6)
      for (let j = 0; j < 6; j++)
        s.box(WEST.edge - 1 - j * 0.83, 3.83 + j * 0.49, z, 1, 0.45, 6, j % 2 ? 0x873547 : 0x275c79)
    if (i % 4 === 1) {
      s.rod([WEST.edge - 1, 0, z], [WEST.edge - 1, 10, z], 0.132, ink)
      s.box(WEST.edge - 1, 10, z, 0.27, 1.68, 3.8, ink)
      for (let j = -2; j <= 2; j++)
        for (let k = 0; k < 2; k++)
          t.box(WEST.edge - 0.84, 9.64 + k * 0.72, z + j * 0.71, 0.18, 0.55, 0.55, white)
      glow(scene, [WEST.edge - 0.59, 10, z], white, 8, 0.52, 4)
    }
  }
  for (const z of [-18.84, 72.84])
    for (let i = 0; i < 24; i++) {
      const x = WEST.edge + i * 2 + 1
      s.box(x, 0.46, z, 2, 0.92, 0.34, i % 2 ? red : 0xdfd8bd)
      t.box(x, 1.03, z, 1.48, 0.081, 0.37, i % 2 ? red : white)
    }
  s.mesh(scene, metal)
  t.mesh(scene, neon, false, false)
  return (passed?: Set<number>, world = false) => {
    club.visible = world
    sport.visible = !world
    change.forEach((fn, i) => fn(!!passed?.has(i)))
  }
}

export function circuitPaint(c: CanvasRenderingContext2D) {
  c.save()
  c.fillStyle = '#57484a'
  c.fillRect(-91, -19, 50, 92)
  c.beginPath()
  c.roundRect(-83, -11, 34, 76, 12)
  const stroke = (width: number, col: string, dash: number[] = []) => {
    c.setLineDash(dash)
    c.strokeStyle = col
    c.lineWidth = width
    c.stroke()
  }
  stroke(12.5, '#d7cbb9')
  stroke(12.5, '#c2472a', [1.3, 1.3])
  stroke(11.4, '#1e212e')
  stroke(10.7, '#c5b083')
  stroke(10.43, '#393946')
  stroke(0.18, '#fbc465', [2.5, 2.25])
  c.setLineDash([])
  c.fillStyle = '#393946'
  c.fillRect(-91, 1.05, 4, 18)
  c.fillStyle = '#ffbf59'
  c.fillRect(-91, 10, 4, 0.14)
  for (const z of [10, 27]) {
    c.fillStyle = '#363945'
    c.fillRect(-78, z - 3.1, 21, 6.2)
    for (const side of [-1, 1]) {
      c.fillStyle = '#c6bc99'
      c.fillRect(-78, z + side * 3, 21, 0.097)
    }
  }
  for (const { x, z, across } of gates) {
    c.save()
    c.translate(x, z)
    if (across) c.rotate(Math.PI / 2)
    for (let j = 0; j < 20; j++)
      for (let k = 0; k < 4; k++) {
        c.fillStyle = (j + k) % 2 ? '#222634' : '#e0ceb3'
        c.fillRect(-5 + j * 0.5, -1 + k * 0.5, 0.5, 0.5)
      }
    c.restore()
  }
  for (const z of [1, 53])
    for (const x of [-71, -61]) {
      for (const radius of [10.7, 12.4]) {
        c.beginPath()
        const start = (x === -71 ? 1 : 0) * Math.PI + (z === 1 ? 0.1 : -0.1)
        c.arc(
          x,
          z,
          radius,
          start,
          start + (z === 1 ? -1 : 1) * (x === -71 ? -1 : 1) * 1.63,
          (z === 1) !== (x === -71),
        )
        stroke(0.25, '#12152677')
      }
    }
  c.restore()
}
