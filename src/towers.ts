import * as T from 'three'
import { type Layout } from './arena'
import { flights, levelNames, run, top, towerZ } from './heights'
import { storey } from './motel'
import { glow, matte, neon, paint, panel, shade, Shapes } from './geometry'
import { dist, type Pt } from './math'

const ink = 0x122130,
  cream = 0xffedbd,
  blue = 0x51f4ff,
  amber = 0xffb348
const pi = Math.PI
function sign(title: string, color: number, sub = '') {
  return paint(640, 160, (c) => {
    c.fillStyle = '#0d1a28'
    c.fillRect(0, 0, 640, 160)
    c.strokeStyle = c.fillStyle = '#' + color.toString(16).padStart(6, '0')
    c.lineWidth = 5
    c.strokeRect(6, 6, 628, 148)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.shadowColor = c.fillStyle
    c.shadowBlur = 10
    c.font = 'italic 900 ' + (sub ? 94 : 108) + 'px "Barlow Condensed", sans-serif'
    c.fillText(title.toUpperCase(), 320, sub ? 55 : 75, 579)
    if (sub) {
      c.shadowBlur = 0
      c.fillStyle = '#fff1cc'
      c.font = 'bold 33px "IBM Plex Mono", monospace'
      c.fillText(sub, 320, 124, 590)
    }
  })
}
export function buildTowers(scene: T.Scene, arena: Layout) {
  const s = Shapes.scenery(),
    t = Shapes.scenery()
  const signals: { mesh: T.Mesh; i: number; roof: boolean }[] = []
  const stairSigns = levelNames.map((name, i) => sign((i === 0 ? '↓ ' : '↑ ') + name, i === 0 ? amber : blue))
  const groundSigns = levelNames.map((name) => sign(name, cream))
  const doors = sign('B1  +  STAIRS', blue)
  const cable = sign('POWER', amber),
    uplink = sign('SIGNAL', blue)
  const jump = sign('JUMP', blue),
    down = sign('LADDER', amber)
  const decal = (tile: T.Texture, x: number, y: number, z: number, width: number, yaw = 0) => {
    const mesh = panel(scene, tile, x, y + 0.046, z, width, width / 4)
    mesh.rotation.set(-pi / 2, yaw, 0, 'YXZ')
  }
  for (const b of arena.blocks) {
    const { x, z, color } = b
    for (const q of b.pieces) s.box(q.x, (q.top + q.bottom) / 2, q.z, q.w, q.top - q.bottom, q.d, q.color)
    const heading = sign(b.name, color, arena.multi ? 'RESIDENCES    /    01 – 03' : 'STUDIOS    /    01 – 03')
    panel(scene, heading, x - 2.95, 2.01, z - 7.16, 5.76, 1.44, pi)
    glow(scene, [x - 2.95, 2, z - 7.24], color, 6, 0.34, 3)
    panel(scene, doors, x + 1.8, 2.99, z - 7.39, 3.36, 0.68, pi)
    for (const side of [-1, 1]) {
      t.box(x + 1.8 + side * 1.64, 1.36, z - 7.15, 0.09, 2.72, 0.09, color)
      s.box(x + 6.25 * side, 5.1, z - 7.15, 0.59, top, 0.44, ink)
      t.box(x + 6.25 * side, 5.21, z - 7.39, 0.13, 10, 0.055, color)
      s.box(x + 6.5 * side, 5.1, z, 0.22, top, 0.56, ink)
      t.box(x + 6.63 * side, 4.84, z, 0.058, 9.18, 0.12, color)
      for (let l = 1; l <= 3; l++) {
        s.box(x, l * storey - 0.11, z + 7 * side, 13.4, 0.4, 0.6, ink)
        t.box(x, l * storey, z + 7.33 * side, 13.34, 0.059, 0.06, color)
        t.box(x + 6.61 * side, l * storey, z, 0.09, 0.059, 14, color)
        if (l === 3) continue
        for (let j = -2; j <= 2; j++) {
          const xx = x + 2.35 * j,
            yy = l * storey + 1.58
          s.box(xx, yy, z + 7.14 * side, 2.16, 2, 0.13, ink)
          const bright = (j + 2 * b.i + l * 2) % 3 === 0
          t.box(xx, yy, z + 7.215 * side, 1.99, 1.83, 0.029, shade(bright ? cream : color, bright ? 0.5 : 0.1))
          for (const k of [-1, 1]) s.box(xx + k * 0.49, yy, z + 7.24 * side, 0.065, 1.88, 0.04, ink)
          for (let k = 0; k < (bright ? 3 : 8); k++)
            s.box(xx, yy + 0.78 - k * 0.153, z + 7.27 * side, 2, 0.066, 0.04, ink)
          s.box(xx, yy - 1.05, z + 7.2 * side, 2.3, 0.14, 0.42, ink)
          // Recessed window and sill seen from the inside.
          s.box(xx, yy, z + 6.87 * side, 1.84, 1.87, 0.11, ink)
          t.box(xx, yy, z + 6.806 * side, 1.66, 1.66, 0.03, shade(color, 0.18))
          s.box(xx, yy, z + 6.76 * side, 0.064, 1.79, 0.072, ink)
          s.box(xx, yy - 0.86, z + 6.75 * side, 2, 0.14, 0.28, ink)
        }
      }
    }
    // Illuminated treads, rails and floor numbers make both directions readable.
    for (const { dir, level, u } of flights) {
      const lo = level * storey,
        hi = (level + 1) * storey
      for (let n = 0; n < 18; n++)
        t.box(
          x + u,
          lo + ((n + 1) * storey) / 18 + 0.009,
          z + dir * ((n + 0.07) / 18 - 0.5) * run,
          2.32,
          0.024,
          0.046,
          level < 0 ? amber : blue,
        )
      for (const side of [-1, 1]) {
        const u0 = x + u + side * 1.09
        s.rod([u0, lo + 0.91, z - dir * 2.5], [u0, hi + 0.91, z + dir * 2.5], 0.056, cream)
        for (let j = 0; j <= 5; j++)
          s.box(u0, lo + 0.52 + (storey * j) / 5, z + dir * (j - 2.5), 0.057, 0.87, 0.057, ink)
      }
      panel(scene, stairSigns[level + 2], x + u, hi + 0.42, z - 2.61 * dir, 2.18, 0.57, dir > 0 ? pi : 0)
      decal(sign('↓ ' + levelNames[level + 1], amber), x + u, hi, z + dir * 3.03, 2.04, dir > 0 ? 0 : pi)
      decal(stairSigns[level + 2], x + u, lo, z - dir * 3.03, 2.04, dir > 0 ? pi : 0)
    }
    for (let l = -1; l <= 3; l++) {
      const y = l * storey
      if (l < 3) {
        panel(scene, groundSigns[l + 1], x - 0.38, y + 1.84, z, 2.64, 0.88, pi / 2)
        for (const side of [-1, 1]) {
          t.box(x - 0.398, y + 0.31, z + side * 1.6, 0.033, 0.066, 1.62, color)
          s.box(x + 2.72, y + 3.16, z + side * 3.87, 4, 0.15, 0.55, ink)
          t.box(x + 2.72, y + 3.07, z + side * 3.87, 3.72, 0.05, 0.36, l < 0 ? amber : cream)
          t.box(x - 2.94, y + 3.12, z + side * 4.29, 4.32, 0.075, 0.2, l < 0 ? amber : color)
        }
        // A different interior on each level, all within the shared furniture footprint.
        const desk = x + 4.88,
          dz = z + 1.99
        s.box(desk, y + 1.08, dz, 2.6, 0.075, 1.24, cream)
        if (l < 0) {
          for (let i = -1; i <= 1; i++) {
            s.box(desk + 0.78 * i, y + 1.62, dz, 0.72, 1.07, 0.96, ink)
            for (let k = 0; k < 6; k++)
              t.box(desk + 0.78 * i, y + 1.25 + k * 0.14, dz - 0.49, 0.54, 0.038, 0.035, k % 3 ? amber : blue)
          }
          for (const u of [1.68, 2.01, 2.34]) {
            s.rod(
              [x + u, y + 2.99, z - 6.9],
              [x + u, y + 2.99, z + 6.9],
              0.145,
              u === 2.01 ? 0xbb4130 : 0x647883,
            )
            for (let j = -3; j <= 3; j++) s.box(x + u, y + 2.98, z + j * 2, 0.335, 0.35, 0.11, ink)
          }
        } else if (l === 1) {
          for (const a of [-1, 1]) {
            s.box(desk + 0.62 * a, y + 1.37, dz, 0.12, 0.52, 0.14, ink)
            s.box(desk + 0.62 * a, y + 1.73, dz, 1.1, 0.81, 0.14, ink)
            t.box(desk + 0.62 * a, y + 1.73, dz - 0.08, 0.97, 0.67, 0.03, shade(color, 0.28))
            for (let j = 0; j < 4; j++)
              t.box(desk + 0.62 * a - 0.09, y + 1.92 - j * 0.093, dz - 0.1, 0.62 - j * 0.09, 0.03, 0.012, color)
          }
        } else if (l === 2) {
          s.box(desk, y + 1.18, dz, 2.49, 0.21, 1.19, 0xc79d72)
          s.shell(desk + 0.86, y + 1.39, dz, 0.59, 0.22, 0.89, 0.063, cream)
          s.box(desk - 0.5, y + 1.32, dz, 1.48, 0.092, 1.23, b.color)
        } else {
          for (let j = -3; j <= 3; j++)
            s.box(desk + j * 0.31, y + 1.29, dz, 0.28, 0.38 + 0.045 * j, 0.61, j % 2 ? 0x455275 : 0xbd6643)
        }
      }
      for (const k of [-1, 1]) t.box(x + 4.76 + k * 0.77, y + 0.51, z - 1.88, 0.048, 0.49, 1.14, blue)
      if (l === -1 || l === 3) {
        const u = b.station.x,
          v = b.station.z
        panel(scene, l === 3 ? uplink : cable, u, y + 1.34, v - 0.522, 0.96, 0.26, pi)
        const signal = Shapes.scenery()
        for (let j = 0; j < 4; j++) signal.box(u, y + 0.53 + j * 0.156, v - 0.524, 0.73, 0.073, 0.046, 0xffffff)
        const mesh = signal.mesh(scene, new T.MeshBasicMaterial(), false, false)
        signals.push({ mesh, i: b.i, roof: l === 3 })
        if (l === 3) {
          s.rod([u, y + 1.6, v], [u, y + 4.22, v], 0.085, ink, 0.04)
          for (let k = 0; k < 4; k++) s.box(u, y + 2.15 + k * 0.54, v, 1.61 - k * 0.26, 0.066, 0.084, cream)
          t.oval(u, y + 4.22, v, 0.11, 0.18, 0.11, 0xff4254)
        } else {
          for (const side of [-1, 1]) s.box(u + side * 0.38, y + 2.31, v, 0.11, 1.64, 0.18, 0x856451)
        }
      }
    }
    // Basement service tunnel continues to the next tower.
    if (b.i !== 3) {
      for (const k of [-1, 1]) {
        t.box(x + 8, -0.48, z + 4.75 + k * 1.14, 3, 0.13, 0.054, amber)
        t.box(x + 8, -3.16, z + 4.75 + k * 1.14, 3, 0.075, 0.054, blue)
        for (const j of [-1, 1]) t.box(x + 8 + j * 1.44, -1.79, z + 4.75 + k * 1.14, 0.12, 2.85, 0.07, amber)
      }
    }
    for (let j = 0; j < 5; j++) s.box(x + 1.8, 0.016, z - 7.6 - j * 0.68, 2.89, 0.024, 0.27, cream)
  }
  for (const { from, to } of arena.sky.pads) {
    const { x, y, z } = from,
      yaw = Math.atan2(x - to.x, z - to.z)
    s.box(x, y + 0.016, z, 2.06, 0.032, 2.06, ink, 0, yaw)
    t.at(x, y + 0.042, z, yaw, () => {
      for (const k of [-1, 1]) {
        t.box(k * 0.98, 0, 0, 0.056, 0.019, 2.05, blue)
        for (let j = 0; j < 3; j++) t.box(k * 0.32, 0, j * 0.36 - 0.62, 0.76, 0.024, 0.144, blue, 0, -k * 0.51)
      }
    })
    decal(jump, x + Math.sin(yaw) * 0.69, y, z + Math.cos(yaw) * 0.69, 1.54, yaw)
  }
  for (const b of arena.sky.decks) {
    const dir = Math.sign(b.base.x - b.x),
      u = b.base.x - 0.32 * dir
    for (const k of [-1, 1]) {
      const v = b.base.z + 0.48 * k
      s.rod([u, 0.05, v], [u, b.y + 0.65, v], 0.069, amber)
      s.rod([u, b.y + 0.65, v], [u - dir * 0.68, b.y + 0.65, v], 0.069, amber)
      t.box(u, b.y + 0.7, v, 0.16, 0.12, 0.16, cream)
    }
    for (let i = 0; i < b.y / 0.32; i++)
      s.rod([u, i * 0.32 + 0.18, b.base.z - 0.48], [u, i * 0.32 + 0.18, b.base.z + 0.48], 0.047, amber)
    decal(down, b.landing.x, b.y, b.landing.z, 1.87, (-dir * pi) / 2)
  }
  s.mesh(scene, matte)
  t.mesh(scene, neon, false, false)
  const lamp = new T.PointLight(0, 0, 10, 1.6)
  scene.add(lamp)
  return (time: number, p: Pt, relays: number[]) => {
    const near = arena.blocks.find((b) => dist(p, b) < 10)
    lamp.intensity = near && p.z > towerZ - 9 ? 38 : 0
    lamp.position.set(p.x, (p.y ?? 1.6) + 0.77, p.z)
    lamp.color.set((p.y ?? 0) < 0 ? 0xffd196 : 0xbddcff)
    for (const { mesh, i, roof } of signals) {
      const ready = relays[i] === (roof ? 1 : 0)
      ;(mesh.material as T.MeshBasicMaterial).color
        .set(ready ? (roof ? blue : amber) : relays[i] ? 0x59ff91 : 0x974027)
        .multiplyScalar(ready ? 0.75 + 0.25 * Math.sin(time * 6) : 0.7)
    }
  }
}
