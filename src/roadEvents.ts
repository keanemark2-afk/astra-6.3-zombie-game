import { airshow, flock } from './flyovers'
import * as T from 'three'
import { Shapes, matte, neon, type XYZ } from './geometry'
import { TAU, mod } from './math'
import { middle, railCrossing, type Tile } from './roadside'
import type { Motion } from './landmarks'

const ink = 0x172338,
  steel = 0x42526a,
  orange = 0xf98632,
  cream = 0xffe3a6,
  mint = 0x64fbec

// Passenger trains and the suspended cabins run in world space. Slowing down
// or looking back still shows the same carriages going across the road.
function railway(group: T.Group, s: Shapes, t: Shapes, x: number, z: number, motion: Motion[]) {
  for (const k of [-1, 1]) {
    for (const off of [14, 51, 110]) {
      const a = z + k * off
      s.box(x, 4.86, a, 2.1, 9.94, 1.5, 0x675962)
      s.box(x, 9.23, a, 4.85, 0.86, 4.8, steel)
      for (const i of [-1, 1]) s.rod([x, 6.81, a], [x, 9.2, a + i * 4.32], 0.36, steel)
    }
    s.box(x + k * 1.24, 10.61, z, 0.18, 0.19, 270, ink)
    s.box(x + k * 2.64, 10.65, z, 0.12, 1.87, 270, ink)
    t.box(x + k * 2.72, 10.02, z, 0.08, 0.12, 270, orange)
    for (let j = -25; j <= 25; j++) {
      s.box(x + k * 2.76, 10.65, z + j * 5.4, 0.13, 2.12, 0.21, steel)
      if (j % 4 === 0) t.box(x + k * 2.84, 10.89, z + j * 5.4, 0.12, 0.65, 0.24, 0xff5536)
    }
  }
  s.box(x, 10.12, z, 5.43, 0.95, 270, 0x70666d)
  for (const a of [-8, 0, 8]) t.box(x, 9.6, z + a, 3.65, 0.18, 0.42, cream)
  const coach = Shapes.scenery(),
    lights = Shapes.scenery()
  coach.box(0, 1.72, 0, 3.12, 3.07, 15.58, 0xb8392b)
  coach.box(0, 2.08, 0, 3.17, 1.53, 15.61, 0x1b283f)
  coach.box(0, 3.31, 0, 3.04, 0.35, 15.55, 0xf6deb1)
  coach.box(0, 3.62, 0, 1.64, 0.38, 6.8, steel)
  coach.box(0, 0.11, 0, 2.6, 0.59, 16.2, ink)
  for (const k of [-1, 1]) {
    for (let j = -4; j <= 4; j++)
      lights.box(k * 1.61, 2.1, j * 1.64, 0.086, 1.03, 1.33, j % 3 ? cream : 0x99e8fd)
    lights.box(k * 1.6, 0.87, 0, 0.06, 0.17, 15.56, cream)
    for (const i of [-1, 1]) coach.rod([k, -0.24, 5.61 * i], [k * 1.51, -0.24, 5.61 * i], 0.54, ink)
  }
  const train = new T.Group()
  coach.mesh(train, matte, false)
  lights.mesh(train, neon, false, false)
  for (let i = 0; i < 15; i++) {
    const box = i ? train.clone() : train
    box.position.set(x, 11.36, z)
    group.add(box)
    motion.push((t) => {
      box.position.z = z + mod(25 * t + i * 16.18, 262) - 131
    })
  }
}
function cable(group: T.Group, s: Shapes, t: Shapes, x: number, z: number, motion: Motion[]) {
  const line = (u: number) => 20 + 0.084 * u + 0.00046 * u * u
  for (const k of [-1, 1]) {
    const X = x + 2.22 * k
    for (let j = -144; j < 144; j += 12)
      s.rod([X, line(j), z + j], [X, line(j + 12), z + j + 12], 0.076, ink, 0.076, 5)
    for (let i = 0; i < 6; i++) {
      const a = Shapes.scenery(),
        b = Shapes.scenery()
      a.rod([0, 0, 0], [0, -2.11, 0], 0.12, steel)
      a.box(0, -3.5, 0, 3.18, 2.91, 3.5, i % 2 ? 0xc42c23 : 0xe69c11)
      a.box(0, -3.27, 0, 3.24, 1.44, 3.62, ink)
      a.box(0, -1.98, 0, 3.34, 0.27, 3.64, 0xf2f6ff)
      for (const v of [-1, 1]) {
        for (const q of [-1, 1]) b.box(q * 1.65, -3.27, v * 0.76, 0.045, 0.95, 1.17, 0x87cfe2)
        b.box(v * 1.2, -4.87, 0, 0.44, 0.29, 3.51, cream)
      }
      const cabin = new T.Group()
      a.mesh(cabin, matte, false)
      b.mesh(cabin, neon, false, false)
      group.add(cabin)
      motion.push((time) => {
        const u = mod(k * (time * 8.41 + 13) + i * 44, 264) - 132
        cabin.position.set(X, line(u), z + u)
        cabin.rotation.z = Math.sin(i * 3 + time * 1.4) * 0.072
      })
    }
    const a = z + k * 114
    s.box(x, line(k * 114) * 0.5, a, 0.86, line(k * 114), 0.86, steel)
    s.box(x, line(k * 114), a, 8, 0.89, 1.47, ink)
    t.oval(x, line(k * 114) + 1, a, 0.47, 0.47, 0.47, orange, true)
  }
}
function balloons(group: T.Group, x: number, z: number, motion: Motion[]) {
  for (let i = 0; i < 3; i++) {
    const g = new T.Group(),
      s = Shapes.scenery(),
      t = Shapes.scenery()
    const colors = [0xd93f22, 0x2283b8, 0xe18916]
    s.box(0, 0, 0, 2.7, 1.9, 2.6, 0x955a34)
    for (const k of [-1, 1])
      for (const j of [-1, 1]) s.rod([k, 0.76, j], [k * 1.88, 5, j * 1.88], 0.072, 0x42293b)
    const rings = [
      [4, 2.54],
      [9, 6.85],
      [13, 8.23],
      [17, 8.15],
      [20.3, 6.44],
      [22.5, 3.44],
      [23.2, 0],
    ]
    const point = (j: number, a: number): XYZ => [
      rings[j][1] * Math.sin(a),
      rings[j][0],
      rings[j][1] * Math.cos(a),
    ]
    for (let q = 0; q < 16; q++) {
      const a = (q * TAU) / 16,
        b = ((q + 1) * TAU) / 16
      for (let j = 0; j < rings.length - 1; j++)
        s.face([point(j, a), point(j, b), point(j + 1, b), point(j + 1, a)], q % 2 ? cream : colors[i])
    }
    t.rod([0, 1.13, 0], [0, 4.1, 0], 0.26, 0xffb733, 1.29)
    s.mesh(g, matte, false)
    t.mesh(g, neon, false, false)
    group.add(g)
    motion.push((time) =>
      g.position.set(
        x - 44 + i * 33 + Math.cos(time * 0.2 + i) * 12,
        19 + i * 8 + Math.sin(time * 0.39 + i) * 3,
        z + (i === 0 ? -1 : 1) * (34 + i * 19) + Math.sin(time * 0.1 + i) * 24,
      ),
    )
  }
}

function suspension(s: Shapes, t: Shapes, tile: Tile) {
  const { axis, x0, length } = tile
  for (const k of [-1, 1]) {
    const point = (q: number): XYZ => {
      const x = x0 - (length * q) / 32
      return [x, 5.6 + 15.2 * ((q - 16) / 16) ** 2, axis(x) + k * 10.95]
    }
    for (let q = 0; q < 32; q++) {
      const a = point(q)
      s.rod(a, point(q + 1), 0.235, 0xbe3828, 0.235, 7)
      s.rod(a, [a[0], 0.4, a[2]], 0.062, steel, 0.062, 5)
      t.oval(...a, 0.18, 0.18, 0.18, cream, true)
    }
    const pylons = tile.section.part === tile.section.length - 1 ? [0, 32] : [0]
    for (const q of pylons) {
      const [x, , z] = point(q)
      s.box(x, 8, z, 2.54, 30, 1.96, 0xbc402e)
      t.box(x, 11.4, z - k * 0.99, 1.73, 21.98, 0.14, mint)
      t.box(x, 22.91, z, 2.67, 0.41, 2.15, orange)
      if (k > 0) {
        const center = axis(x)
        for (const h of [13, 19]) s.box(x, h, center, 2.09, 1.67, 22, 0xbc402e)
        for (const j of [-1, 1])
          s.rod([x, 13.5, center + j * 10.18], [x, 18.5, center - j * 10.18], 0.48, 0xda5636)
      }
    }
  }
}
function underpass(s: Shapes, t: Shapes, { x0, axis, length, section }: Tile) {
  // Each four-metre section follows both the straight and curved motorways.
  for (let j = 0; j < length; j += 4) {
    const x = x0 - j - 2,
      z = axis(x),
      a = Math.atan((axis(x - 2) - axis(x + 2)) / 4)
    s.box(x, 12, z, 4.35, 1.2, 23.3, ink, 0, a)
    for (const k of [-1, 1]) {
      s.box(x, 5.83, z + k * 11.1, 4.35, 12, 1.42, j % 12 ? steel : 0x283546, 0, a)
      s.box(x, 10.3, z + k * 9.14, 4.37, 0.46, 4.22, 0x526076, -k * 0.79, a)
      t.box(x, 4, z + k * 10.31, 4.19, 0.17, 0.14, mint, 0, a)
      if (j % 8 === 0) {
        t.box(x, 11.29, z + 4.96 * k, 2.74, 0.17, 0.6, cream, 0, a)
        t.box(x, 5.38, z + 10.24 * k, 0.31, 6.87, 0.12, orange, 0, a)
      }
    }
  }
  for (const back of [false, true]) {
    if (back ? section.part !== section.length - 1 : section.part !== 0) continue
    const x = x0 - (back ? length : 0),
      z = axis(x)
    s.box(x, 18, z, 6, 13.3, 46, 0x405065)
    s.box(x, 14.3, z, 6.1, 4.6, 26.5, ink)
    t.box(x, 12.09, z, 6.18, 0.19, 26.53, mint)
    for (const k of [-1, 1]) {
      s.box(x, 6, z + 17 * k, 5.95, 13, 12.8, steel)
      t.box(x, 6, z + 10.89 * k, 6.04, 12.4, 0.21, mint)
    }
  }
}
function festoon(s: Shapes, t: Shapes, { axis, x0, length }: Tile) {
  const colors = [0xff5731, 0xffc344, 0x2bdbc1, 0xfeeee1, 0xdf3578]
  for (let j = 0; j < 3; j++) {
    const x = x0 - length * (0.18 + 0.33 * j),
      z = axis(x)
    const p = (i: number): XYZ => [x, 9.34 + 2.89 * ((i - 12) / 12) ** 2, z + (i - 12) * 1.53]
    for (let n = 0; n < 24; n++) {
      const a = p(n),
        b = p(n + 1)
      s.rod(a, b, 0.046, ink, 0.046, 4)
      t.oval(...a, 0.13, 0.13, 0.13, cream, true)
      t.face([a, b, [x - 0.21, a[1] - 1.24, a[2] + 0.8]], colors[(j + n) % colors.length])
    }
  }
}
function stoneArch(s: Shapes, { x0, length, axis }: Tile) {
  const x = x0 - length * 0.5,
    z = axis(x)
  for (const k of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const cut = j < 3 ? 0 : (j - 2) ** 1.3 * 1.92
      const u = z + k * (21 - cut)
      s.rod(
        [x, 4 * j - 1.51, u],
        [x + 0.93, 4 * j + 4, u],
        11.1 - j * 0.56,
        j % 2 ? 0xba5635 : 0x9d422f,
        9.74 - j * 0.42,
        8,
      )
    }
  }
  s.rod([x, 21, z + 10], [x, 22, z - 9], 5.1, 0xb85730, 5, 7)
}
export function roadEvents(group: T.Group, s: Shapes, t: Shapes, tile: Tile, motion: Motion[]) {
  const { section, x0, length, axis } = tile
  const x = x0 - length * 0.5,
    z = axis(x)
  if (section.zone === 'flats' && section.length !== 4 && middle(section)) airshow(group, x, z, motion)
  if ((section.zone === 'wood' || section.zone === 'coast') && section.part === 0)
    flock(group, x, z, section.zone === 'coast', motion)
  if (railCrossing(section)) railway(group, s, t, x, z, motion)
  if (section.zone === 'farm' && section.part === 0) balloons(group, x, z, motion)
  if (section.zone === 'village') festoon(s, t, tile)
  if (section.zone === 'alpine' && middle(section)) cable(group, s, t, x, z, motion)
  if (section.zone === 'bridge') suspension(s, t, tile)
  if (section.zone === 'tunnel') underpass(s, t, tile)
  if (section.zone === 'canyon' && middle(section)) stoneArch(s, tile)
}
