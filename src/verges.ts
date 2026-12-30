import * as T from 'three'
import { Shapes, weather } from './geometry'
import type { Tile } from './roadside'
import { regions } from './routes'
import { clamp, rng } from './math'

const earth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.98 })
weather(earth, 0.19, 0.62)
const soil = new T.Color(0x86674f),
  shadowSnow = new T.Color(0x7195af),
  waterTint = new T.Color(0x329ca2)

// The first and last strips fade into bare soil at regional boundaries.
// Keep all the drivable terrain flat, with rolling banks in the distance.
export function terrain(parent: T.Group, tile: Tile, open: boolean) {
  const { x0, length, section, axis, seed } = tile
  const zone = section.zone,
    lake = zone === 'bridge'
  const r = rng(seed + 19)
  const base = new T.Color(regions[zone].ground),
    color = new T.Color()
  const p: number[] = [],
    rgb: number[] = [],
    tri: number[] = []
  const steps = length / 4,
    strips = 80
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    for (let k = 0; k <= strips; k++) {
      const x = x0 - u * length + (i > 0 && i < steps ? (r() - 0.5) * 2.6 : 0)
      const z = (k - strips / 2) * (open ? 4.5 : 6)
      const edge = Math.min(section.part === 0 ? u : 1, section.part === section.length - 1 ? 1 - u : 1)
      const far = Math.abs(z - axis(x))
      const water = lake || (zone === 'coast' && z < (open ? -112 : -33))
      const ground = open ? -0.058 : -0.082
      // Beyond the playable county fence the terrain rises toward the treeline.
      const edgeDistance = open ? Math.abs(z - 10.05) - 116 : far - 60
      const bank =
        !water && zone !== 'coast' && edgeDistance > 0
          ? Math.min(1, edgeDistance / 37) * Math.sin(u * Math.PI)
          : 0
      const y = lake ? -3.51 : water ? -0.51 : ground + bank * (r() * 12 + 2)
      p.push(x, y, z)
      color.copy(base)
      if (!lake) color.lerp(soil, 1 - clamp(edge * (5.2 + r() * 12), 0, 1))
      if (water) color.setHex(0x176783).lerp(waterTint, r() * 0.52)
      else if (zone === 'farm' && far > 26) color.lerp(soil, k % 3 === 0 ? 0.29 : 0)
      if (!water && (zone === 'wood' || zone === 'fall' || zone === 'alpine')) {
        const mottling = Math.sin(x * 0.21 + z * 0.17) * Math.cos(z * 0.34 - x * 0.12)
        color.lerp(zone === 'alpine' ? shadowSnow : soil, (mottling + 1) * 0.23)
      }
      color.multiplyScalar(0.77 + 0.27 * r())
      rgb.push(color.r, color.g, color.b)
      if (i < steps && k < strips) {
        const j = i * (strips + 1) + k,
          a = j + strips + 1
        tri.push(j, a, j + 1, j + 1, a, a + 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setIndex(tri)
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  g.computeVertexNormals()
  const ground = new T.Mesh(g, earth)
  ground.receiveShadow = true
  parent.add(ground)
}

// Irregular ribbons of leaf litter, sand and snow along the shoulders.
export function verges(s: Shapes, t: Shapes, tile: Tile, strip: boolean) {
  const {
    x0,
    length,
    axis,
    section: { zone, part },
    seed,
  } = tile
  const r = rng(seed + 71)
  const start = strip ? 9.71 : 8.97
  const icy = zone === 'alpine',
    fall = zone === 'fall'
  const surface = icy
    ? 0xdce6ed
    : zone === 'coast'
      ? 0xdeb874
      : zone === 'flats' || zone === 'canyon'
        ? 0xc9835c
        : fall
          ? 0xa66929
          : zone === 'wood'
            ? 0x445536
            : 0
  const y = strip ? 0.022 : 0.026
  for (const k of [-1, 1]) {
    if (surface) {
      let edge = 0
      for (let i = 0; i < length; i += 2) {
        const x = x0 - i,
          a = axis(x),
          b = axis(x - 2)
        const end = i + 2 < length ? r() * (icy ? 1.32 : 0.92) : 0
        s.face(
          [
            [x, y, a + k * (start + 0.021)],
            [x, y, a + k * (start - edge)],
            [x - 2, y, b + k * (start - end)],
            [x - 2, y, b + k * (start + 0.021)],
          ],
          surface,
        )
        edge = end
        if (fall || icy || zone === 'wood') {
          for (let j = 0; j < 3; j++) {
            const u = x - r() * 2,
              z = axis(u) + k * (start - 0.43 - r() * 1.32)
            const c = icy ? 0xe2eaf6 : fall ? [0xdf8f24, 0xffb344, 0xb74d18][j] : 0x7f8340
            s.face(
              [
                [u, 0.028, z],
                [u + 0.22, 0.036, z - 0.096],
                [u + 0.174, 0.043, z + 0.16],
              ],
              c,
            )
          }
        }
      }
    }
    if (zone === 'city' || zone === 'tunnel' || zone === 'bridge') {
      const accent = zone === 'city' && k === 1 ? 0x54eefe : regions[zone].accent
      for (let j = 0; j < length; j += 8) {
        const x = x0 - j - 2
        for (let n = 0; n < 4; n++)
          t.box(x - n, 0.022, axis(x - n) + k * (start - 0.78), 0.32, 0.01, 0.13, accent)
      }
    }
    if (!strip && (zone === 'suburb' || zone === 'village' || zone === 'city') && part === 1) {
      const x = x0 - length * 0.52
      for (let i = 1; i <= 9; i++) {
        const offset = k * i * 0.839
        t.box(x, y, axis(x) + offset, 3.3, 0.012, 0.37, 0xbfc0b7, 0, Math.atan((axis(x - 2) - axis(x + 2)) / 4))
      }
    }
    // Paint a runway threshold, touchdown strips and side lights for the airshow.
    if (zone === 'flats' && tile.section.length !== 4) {
      if (!part) {
        const x = x0 - 18
        for (let i = 0; i < 6; i++)
          t.box(
            x,
            y,
            axis(x) + k * (1.38 + i * 1.23),
            11.6,
            0.012,
            0.59,
            0xcac8b7,
            0,
            Math.atan((axis(x - 6) - axis(x + 6)) / 12),
          )
      }
      for (let i = 0; i < length; i += 8) {
        const x = x0 - i - 2
        t.box(x, 0.104, axis(x) + k * (start - 0.17), 0.46, 0.16, 0.18, part ? 0x89f5ff : 0xffd879)
      }
      const x = x0 - length * 0.71
      t.box(x, y, axis(x) + k * 6.8, 7.88, 0.012, 1.14, 0xcac8b7, 0, Math.atan((axis(x - 4) - axis(x + 4)) / 8))
    }
    if (zone === 'suburb' && part === 1) {
      const x = x0 - 14,
        z = axis(x) + 3 * k
      t.box(x, y, z, 4, 0.012, 0.22, 0xbdbba5)
      t.at(x, y, z, 0, () =>
        t.face(
          [
            [-2, 0, -0.87],
            [-4.22, 0, 0],
            [-2, 0, 0.87],
          ],
          0xbdbba5,
        ),
      )
    }
  }
}
const spill = new T.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  opacity: 0.38,
})
export function pools(group: T.Group, { section: { zone }, seed, x0, length, axis }: Tile) {
  if (zone !== 'tunnel' && zone !== 'city' && zone !== 'bridge') return
  const r = rng(seed),
    geom = Shapes.scenery()
  for (const k of [-1, 1]) {
    for (let j = 0; j < length; j++) {
      const x = x0 - j
      const hue = zone === 'city' && k === 1 ? 0x48f4ef : regions[zone].accent
      const q = 0.3 + 0.7 * Math.cos(x * 0.33) ** 2
      for (let i = 0; i < 4; i++) {
        const z = axis(x) + k * (8.6 - r() * q * 2.8)
        geom.box(
          x,
          0.029,
          z,
          r() * 1.7 + 0.22,
          0.003,
          r() * 0.29 + 0.025,
          new T.Color(hue).multiplyScalar(q * 0.55 * r()),
        )
      }
    }
  }
  geom.mesh(group, spill, false, false)
}
