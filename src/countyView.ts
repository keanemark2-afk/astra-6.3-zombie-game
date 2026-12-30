import { interiors } from './interiors'
import * as T from 'three'
import { WEST } from './west'
import { exitZ, lane, slope } from './highway'
import {
  bypass,
  skidPad,
  crossStreets,
  gantries,
  halfRoute,
  tunnel,
  prize,
  type CountyPlan,
  type Stop,
} from './county'
import { glow, matte, metal, neon, paint, panel, Shapes, spot, weather } from './geometry'
import type { Pt } from './math'
import { landscape } from './landscape'

import { suitcase } from './street'
import type { Cache } from './loot'

const ink = 0x162334,
  steel = 0x434659,
  gold = 0xffb048,
  teal = 0x49ffe0,
  white = 0xffedc6
const dust = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.94 })
weather(dust, 0.18, 0.59)
function sign(title: string, sub: string, color: number) {
  return paint(768, 192, (c) => {
    c.fillStyle = '#091b2c'
    c.fillRect(0, 0, 768, 192)
    const rgb = '#' + color.toString(16).padStart(6, '0')
    c.strokeStyle = rgb
    c.lineWidth = 6
    c.strokeRect(6, 6, 756, 180)
    c.fillStyle = rgb
    c.font = 'bold 39px "IBM Plex Mono",monospace'
    c.textAlign = 'center'
    c.fillText(sub.toUpperCase(), 384, 54, 728)
    c.font = 'italic 900 117px "Barlow Condensed",sans-serif'
    c.shadowColor = rgb
    c.shadowBlur = 14
    c.fillStyle = '#fff4d6'
    c.fillText(title.toUpperCase(), 384, 157, 722)
  })
}
function storefront(scene: T.Group, stop: Stop) {
  const { x, z, side, id, color, name, service } = stop
  const s = Shapes.scenery(),
    t = Shapes.scenery()
  const signboard = sign(name, service, color)
  const front = z - side * 8
  const yaw = side > 0 ? Math.PI : 0
  // Wide open front and rear doors share the same footprint as the plan.
  s.box(x, 5.01, z, 25.2, 0.41, 17.4, ink)
  s.box(x, 4.32, front - 2.8 * side, 25, 0.32, 5.9, steel)
  s.box(x, 0.018, z, 24, 0.048, 16, 0x594950)
  t.box(x, 5.29, z, 25.23, 0.14, 17.43, color)
  t.box(x, 4.35, front - 5.77 * side, 25.02, 0.09, 0.1, color)
  s.box(x, 7.55, front, 17.48, 4.52, 0.22, ink)
  panel(scene, signboard, x, 7.55, front - 0.136 * side, 17.2, 4.3, yaw)
  panel(scene, signboard, x, 7.55, front + 0.136 * side, 17.2, 4.3, yaw + Math.PI)
  const marker = sign('Supply case', service, color)
  panel(scene, marker, x + 6.4, 2.87, z + side * 7.74, 6.75, 1.69, yaw)
  for (const k of [-1, 1]) {
    t.box(x + k * 2, 0.048, z, 0.072, 0.01, 16, color)
    for (let j = 0; j < 3; j++)
      t.box(x + k * 0.41, 0.048, front + side * (1 + 1.56 * j), 0.95, 0.013, 0.155, color, 0, 0.48 * k * side)
  }
  for (const k of [-1, 1]) {
    for (const j of [-1, 1]) {
      s.box(x + 7.2 * k, 2.28, z + j * 8.24, 8.46, 2.84, 0.054, ink)
      for (let q = -2; q <= 2; q++) {
        const X = x + 7.2 * k + q * 1.65
        t.box(X, 2.32, z + j * 8.28, 1.53, 2.51, 0.043, q % 2 === 0 ? 0x164457 : 0x16364b)
        t.box(X, 3.48, z + j * 8.31, 1.51, 0.061, 0.042, color)
        s.box(X, 2.61, z + j * 8.32, 1.59, 0.058, 0.034, steel)
      }
      t.box(x + 2.43 * k, 2.17, z + 8 * j, 0.087, 4.25, 0.56, color)
      t.box(x + 5 * k, 4.72, z + 4 * j, 5.61, 0.06, 0.31, white)
    }
    for (let i = -2; i <= 2; i++) {
      const X = x + 7 * k + i * 0.96
      if (id === 0 || id === 3) {
        s.box(X, 1.46, z + side * 2, 0.58, 0.92, 0.51, id === 3 ? 0xcd2e1f : 0x217c92)
        s.box(X, 1.99, z + side * 2, 0.21, 0.15, 0.19, steel)
        t.box(X, 1.42, z + side * 1.73, 0.47, 0.22, 0.04, gold)
      } else if (id === 1 || id === 4) {
        s.box(X, 1.51, z + side * 2, 0.91, 0.74, 0.29, ink)
        t.box(X, 1.51, z + side * 1.83, 0.74, 0.51, 0.04, i % 2 ? color : 0x287b96)
        for (let j = -1; j <= 1; j++) s.box(X, 1.51 + j * 0.11, z + side * 1.79, 0.67, 0.019, 0.02, ink)
      } else if (id === 2) {
        s.oval(X, 1.284, z + side * 2, 0.28, 0.28, 0.28, i % 2 ? 0xff495e : 0x0596b4)
        for (const r of [-1, 1]) s.oval(X + r * 0.045, 1.413, z + side * 1.758, 0.033, 0.033, 0.033, ink)
      } else {
        s.box(X, 1.38, z + side * 2, 0.86, 0.76, 0.8, 0xb1744d)
        s.box(X, 1.38, z + side * 2, 0.133, 0.77, 0.82, 0xe2bd8d)
      }
    }
    for (let j = 0; j < 4; j++) {
      s.box(x + 11.66 * k, 1 + j * 0.81, z, 0.29, 0.11, 12, steel)
      t.box(x + 11.5 * k, 1 + j * 0.81, z, 0.04, 0.029, 12, color)
    }
    for (const dx of [-11, -7, -3, 3, 7, 11]) s.box(x + dx, 0.003, z - side * 18, 0.1, 0.017, 6, 0xf6d49b)
    glow(scene, [x + 11 * k, 4.16, front - 5 * side], color, 5, 0.6, 1.78)
  }
  // Each landmark has a distinct skyline, identifiable from either direction.
  const X = x + 19,
    Z = z - side * 6
  if (id === 1) {
    for (let j = 0; j < 9; j++) {
      const w = 3 - j * 0.27
      for (const k of [-1, 1]) {
        s.rod([X + k * w, j * 4, Z], [X + k * (w - 0.27), j * 4 + 4, Z], 0.15, steel)
        s.rod([X + k * w, j * 4, Z], [X - k * (w - 0.27), j * 4 + 4, Z], 0.09, 0xc9452d)
      }
      if (j % 2 === 0) t.oval(X, 4 * j + 4, Z, 0.31, 0.32, 0.31, 0xff3824)
    }
    s.rod([X, 26, Z], [X, 43, Z], 0.17, ink)
    glow(scene, [X, 43, Z], 0xff3220, 7)
  } else if (id === 4) {
    s.rod([x, 5.3, z], [x, 7.9, z], 6.54, steel, 6.54, 24)
    s.oval(x, 7.52, z, 6.55, 6.47, 6.55, 0xc7cced)
    t.rod([x, 7.45, z], [x, 7.79, z], 6.64, color, 6.64, 24)
    s.rod([x, 11, z], [x - 5, 16, z - 3], 1.19, ink, 1.49, 12)
    t.rod([x - 5, 16, z - 3], [x - 5.08, 16.08, z - 3.045], 1.31, color)
  } else if (id === 2) {
    for (const i of [-1, 0, 1]) {
      const u = X + i * 2.3
      s.rod([u, 9, Z], [u, 13, Z], 1.12, white, 0.52)
      t.rod([u, 12.5, Z], [u, 13.16, Z], 0.67, 0xff281e, 0.57)
      s.oval(u, 13.93, Z, 0.91, 1.14, 0.91, white)
    }
    t.oval(X, 10, Z - side * 1.45, 2.37, 2.37, 2.37, 0xff3f77)
  } else if (id === 5) {
    s.box(X, 13, Z, 2.8, 10, 2.8, steel)
    s.box(X - 11, 18, Z, 35, 1.3, 1.55, 0xe79329)
    for (let j = 0; j < 12; j++)
      s.box(X + 5 - j * 2.86, 19.2, Z, 0.24, 2.1, 0.24, gold, 0, 0, j % 2 ? -0.84 : 0.84)
    for (const k of [-1, 1]) s.rod([X - 19 + k, 17.5, Z], [X - 19, 11.4, Z], 0.078, ink)
    s.box(X - 19, 11, Z, 1.65, 1.1, 1.3, gold)
  } else {
    s.box(X, 10.8, Z, 4.47, 4.67, 4.47, steel)
    t.box(X, 12.9, Z, 4.63, 0.24, 4.63, color)
    for (const k of [-1, 1]) {
      t.box(X + k * 2.26, 10.8, Z, 0.071, 2.46, 0.694, white)
      t.box(X + k * 2.26, 10.8, Z, 0.072, 0.694, 2.46, white)
    }
    if (id === 3) {
      for (let j = 0; j < 3; j++) s.box(x - 8 + j * 8, 5.87, z, 2.2, 1.36, 2.2, 0xc94830)
      s.box(X, 14, Z, 4.25, 2, 4.25, ink)
      t.box(X, 14, Z, 4.29, 0.81, 4.29, color)
    }
  }
  s.mesh(scene, metal)
  t.mesh(scene, neon, false, false)
}

function driftLot(ground: Shapes, t: Shapes, group: T.Group) {
  const { x, z, w, d } = skidPad
  ground.box(x, -0.127, z, w, 0.208, d, 0x3c424e)
  for (const side of [-1, 1]) {
    ground.box(x, -0.016, z + side * (d / 2 - 0.54), w, 0.01, 0.19, 0xe4b559)
    for (let j = 0; j < 6; j++) {
      const a = x - 33 + j * 3.8
      ground.box(a, -0.017, z + side * 12.3, 0.09, 0.011, 5.15, 0xe7d19f)
    }
  }
  for (const dx of [-14, 12])
    for (const radius of [7.7, 9.5, 11]) {
      for (let n = 0; n < 44; n++) {
        const a = (Math.PI * 2 * n) / 44
        ground.box(
          x + dx + radius * Math.cos(a),
          -0.013,
          z + radius * Math.sin(a),
          0.24,
          0.006,
          radius * 0.15,
          0x242434,
          0,
          -a,
        )
      }
    }
  const tex = sign('DRIFT LOT', 'MAPLE HEIGHTS   /   TEST AREA', gold)
  const label = panel(group, tex, x + 22, -0.007, z, 10, 2.5, 0)
  label.rotation.set(-Math.PI / 2, Math.PI / 2, 0, 'YXZ')
  for (let j = 0; j < 5; j++) t.box(x + 26 + j * 1.3, -0.008, z + 5, 0.64, 0.01, 1.62, gold, 0, 0.52)
}
export function buildCounty(scene: T.Scene, plan: CountyPlan, cinema: boolean) {
  const root = new T.Group()
  scene.add(root)
  const visit = interiors(root, plan.rooms)
  const chunks: { x: number; group: T.Group; animate: (t: number) => void }[] = []
  const home = cinema ? 'Drive-In' : 'Sunset Motel',
    away = cinema ? 'Sunset Motel' : 'Drive-In'
  const beam = new T.PlaneGeometry(17, 12)
  const pools = [teal, gold].map(
    (color) =>
      new T.MeshBasicMaterial({
        color,
        map: spot(),
        transparent: true,
        opacity: cinema ? 0.29 : 0.17,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
  )
  for (let i = 0; i < 16; i++) {
    const group = new T.Group(),
      s = Shapes.scenery(),
      t = Shapes.scenery(),
      ground = Shapes.scenery()
    const X = WEST.edge - 96 * i - 48
    const tile = plan.blocks[i]
    const animate = landscape(group, tile, false, tile.lots)
    chunks.push({ x: X, group, animate })
    root.add(group)
    if (i === 2) driftLot(ground, t, group)
    const builtUp = ['suburb', 'village', 'city'].includes(tile.section.zone)
    const city = tile.section.zone === 'city'
    if (builtUp) {
      // Build each paving slab from the lane edges so the seams follow the bends.
      for (let j = 0; j < 48; j++) {
        const x = X - 47 + j * 2
        if (x > WEST.edge - 43 || crossStreets.some((d) => Math.abs(x - WEST.edge + d) < 7)) continue
        for (const side of [-1, 1]) {
          const z = lane(x) + side * 10.8
          if (Math.abs(x - skidPad.x) < skidPad.w / 2 && Math.abs(z - skidPad.z) < skidPad.d / 2 + 1.8) continue
          const a = x - 0.982,
            b = x + 0.982
          const az = lane(a),
            bz = lane(b)
          function slab(start: number, end: number, y: number, c: number) {
            ground.face(
              [
                [a, y, az + side * start],
                [b, y, bz + side * start],
                [b, y, bz + side * end],
                [a, y, az + side * end],
              ],
              c,
            )
          }
          slab(9, 9.32, 0.012, city ? 0x9fbed0 : 0xe3c4a2)
          slab(9.34, 12.5, 0.006, city ? (j % 3 ? 0x697787 : 0x758493) : j % 3 ? 0xb9a291 : 0xad9884)
          slab(12.52, 12.74, 0.011, 0x725b55)
          if ((j + side * 3) % 12 === 0) {
            const angle = -Math.atan(slope(x))
            ground.at(x, 0, lane(x) + side * 8.74, angle, () => {
              ground.box(0, 0.009, 0, 0.93, 0.015, 0.47, 0x282e35)
              for (let i = -4; i <= 4; i++) ground.box(i * 0.093, 0.019, 0, 0.036, 0.012, 0.42, 0x606365)
            })
          }
        }
      }
      // Short paths join the actual front doors to the paving along Route 9.
      for (const lot of tile.lots) {
        if (!lot.room) continue
        const curb = lane(lot.x) + lot.side * 12.65
        const door = lot.z - (lot.side * lot.d) / 2
        const length = (door - curb) * lot.side
        if (length <= 0 || length > 13) continue
        const slabs = Math.ceil(length / 1.35)
        for (let i = 0; i < slabs; i++)
          ground.box(
            lot.x,
            -0.033,
            curb + (lot.side * length * (i + 0.5)) / slabs,
            city ? 3.3 : 1.67,
            0.066,
            length / slabs - 0.021,
            city ? 0x798490 : 0xb6aa99,
          )
      }
    }
    for (const { style, x, z, h } of plan.boxes) {
      if (x < X - 48 || x >= X + 48) continue
      if (style !== 'lamp') continue
      const k = Math.sign(z - lane(x))
      if (h < 2) {
        // Unlit roads use reflector posts, with taller snow poles in the pass.
        const snow = tile.section.zone === 'alpine'
        const tint = snow ? 0xe9692d : 0xe3ddd1
        s.box(x, h / 2, z, 0.14, h, 0.18, tint)
        s.box(x, h - 0.21, z, 0.15, 0.27, 0.19, ink)
        t.box(x, h - 0.21, z, 0.17, 0.109, 0.12, k > 0 ? 0xf1b23a : 0xf1efea)
        if (snow) s.rod([x, h, z], [x, h + 0.84, z], 0.033, tint)
        continue
      }
      const warm = Number(!city || k > 0)
      const color = city ? (warm ? gold : teal) : 0xffedcb
      const end = z - k * 4.1
      s.rod([x, -0.1, z], [x, h - 1, z], 0.16, ink, 0.089)
      s.rod([x, h - 1.06, z], [x, h, end], 0.093, steel)
      s.box(x, h, end, 0.59, 0.26, 2.1, ink)
      t.box(x, h - 0.16, end, 0.55, 0.086, 1.98, color)
      s.box(x, 0.32, z, 0.37, 0.64, 0.37, steel)
      if (city) for (const y of [0.64, 1.23]) t.box(x, y, z, 0.35, 0.15, 0.35, color)
      glow(group, [x, h - 0.25, end], color, 5.4, 0.62, 2.5)
      const light = new T.Mesh(beam, pools[warm])
      light.position.set(x, 0.025, end - k * 1.8)
      light.rotation.x = -Math.PI / 2
      group.add(light)
    }
    for (const k of [-1, 1]) {
      if (i > 0 && i < 15) {
        const z = exitZ + k * bypass
        ground.box(X, -0.147, z, 96, 0.24, 12, 0x37404c)
        for (let j = 0; j < 12; j++) ground.box(X - 44 + j * 8, -0.026, z, 3.61, 0.009, 0.14, 0xedb44c)
        for (const a of [-1, 1]) ground.box(X, -0.024, z + a * 5.4, 96, 0.01, 0.136, 0xe2ceb3)
      }
      // Raised road studs mark the centre line. Use fewer lights on rural verges.
      for (let j = 0; j < 8; j++) {
        const x = X - 42 + j * 12
        if (crossStreets.some((d) => Math.abs(x - WEST.edge + d) < 7)) continue
        const z = lane(x)
        if (k === 1) t.box(x, 0.018, z, 0.12, 0.027, 0.11, 0xe5b353)
        if (city || i === 15) t.box(x, 0.017, z + k * 8.34, 0.14, 0.022, 0.09, 0xc5dbe5)
      }
    }
    for (const d of crossStreets) {
      const x = WEST.edge - d
      if (x < X - 48 || x >= X + 48) continue
      ground.box(x, -0.117, exitZ, 12, 0.208, 174, 0x424552)
      for (const side of [-1, 1]) {
        const z = lane(x) + side * (builtUp ? 13.32 : 10.82)
        ground.box(x - side * 2.86, 0.001, z, 5.46, 0.008, 0.31, 0xe5e0d0)
        if (builtUp)
          for (let n = -6; n <= 6; n++) {
            const x1 = x + n * 0.86
            ground.box(x1, 0.003, lane(x1) + side * 10.98, 0.47, 0.01, 2.39, 0xd6d4c8)
          }
      }
      for (let j = -9; j <= 9; j++) {
        const z = exitZ + j * 8
        if (Math.abs(z - lane(x)) > 12) ground.box(x, -0.009, z, 0.16, 0.011, 3.42, gold)
      }
    }
    for (const site of plan.sites) {
      if (Math.abs(site.x - X) > 48) continue
      ground.box(site.x, -0.16, site.z - site.side * 4, 39, 0.279, 52, 0x504853)
      storefront(group, site)
    }
    ground.mesh(group, dust, false, true)
    s.mesh(group, matte)
    t.mesh(group, neon, false, false)
  }
  const s = Shapes.scenery(),
    t = Shapes.scenery()
  for (const b of plan.boxes) {
    const { x, z, w, d, h, style } = b
    if (style === 'lamp' || style === 'landscape') continue
    if (style === 'tank') {
      s.rod([x, 0, z], [x, h, z], d / 2, 0x9c9990, d / 2, 16)
      s.rod([x, h, z], [x, h + 0.94, z], d / 2, steel, 0.36, 16)
      for (const y of [1.6, h - 0.67])
        s.rod([x, y, z], [x, y + 0.34, z], d / 2 + 0.04, 0xb1422a, d / 2 + 0.04, 16)
    } else if (style === 'container') {
      s.box(x, h / 2, z, w, h, d, x % 2 ? 0x295868 : 0x995448)
      for (let j = -5; j <= 5; j++) s.box(x + (w * j) / 12, h / 2, z, 0.09, h + 0.07, d + 0.07, steel)
    } else {
      s.box(x, h / 2, z, w, h, d, style === 'wall' ? 0x815961 : style === 'counter' ? 0x315063 : ink)
      if (style === 'fence' || style === 'tunnel')
        t.box(x, 1.29, z, w + 0.043, 0.071, d + 0.043, style === 'tunnel' ? teal : 0xff863f)
      if (style === 'counter') t.box(x, h - 0.09, z, w + 0.02, 0.06, d + 0.02, teal)
    }
  }
  for (const d of gantries) {
    const x = WEST.edge - d,
      z = lane(x)
    s.box(x, 8.41, z, 0.55, 0.51, 21.9, steel)
    s.box(x, 8.58, z, 0.52, 3.4, 13.57, ink)
    for (const k of [-1, 1]) {
      const next = plan.sites.filter((a) => (a.d - d) * k > 0).sort((a, b) => (a.d - b.d) * k)[0]
      const target = k > 0 ? away : home
      const label = next ? next.name + '  ' + (next.side * k > 0 ? '←' : '→') : target
      const km = ((k > 0 ? halfRoute * 2 - d : d) / 1000).toFixed(1)
      const sub = next ? target + '  ' + km + ' KM' : 'Route 9   /   ' + km + ' KM'
      panel(
        root,
        sign(label, sub, k === 1 ? teal : gold),
        x + 0.337 * k,
        8.59,
        z,
        13.42,
        3.35,
        (Math.PI / 2) * k,
      )
    }
  }
  const pass = WEST.edge - tunnel
  s.box(pass - 100, 8.27, exitZ, 200, 0.59, 19, ink)
  for (let j = 0; j < 25; j++) {
    const x = pass - j * 8
    for (const k of [-1, 1]) {
      s.box(x, 4, exitZ + 8.9 * k, 0.45, 8, 0.48, steel)
      t.box(x, 4.6, exitZ + k * 8.63, 0.21, 6.18, 0.05, teal)
      t.box(x, 7.89, exitZ + k * 4.31, 0.33, 0.09, 8.64, white)
      if (j >= 3 && j < 9) s.rod([x, 0, exitZ + k * 38], [x, 30, exitZ + k * 38], 27, 0x483944, 20, 7)
    }
    s.box(x, 8.05, exitZ, 0.5, 0.29, 18, steel)
  }
  s.box(pass - 40, 16, exitZ, 80, 15, 70, 0x51394c)
  panel(root, sign('Summit Pass', away + '   /   Route 9', teal), pass + 0.16, 10.8, exitZ, 16, 4, Math.PI / 2)
  s.mesh(root, metal)
  t.mesh(root, neon, false, false)
  const update = plan.sites.map((site) =>
    suitcase(root, { ...prize(site), guest: false, label: site.name, yaw: site.side > 0 ? Math.PI : 0 }),
  )
  return (cam: Pt, time: number, caches: Cache[], active: boolean) => {
    root.visible = active
    if (!active) return
    visit(cam)
    for (const { group, x, animate } of chunks) {
      group.visible = Math.abs(cam.x - x) < 245
      if (group.visible) animate(time)
    }
    update.forEach((fn, i) => fn(time, caches[caches.length - 3 + i], cam))
  }
}
