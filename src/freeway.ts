import * as T from 'three'
import { glow, matte, neon, paint, panel, Shapes, type XYZ } from './geometry'
import { lane, mileage, shoulder, stretch, districts } from './highway'
import { WEST } from './west'
import { rng } from './math'

const teal = 0x4bfff1,
  orange = 0xff742f,
  pink = 0xff3973,
  steel = 0x343b52
function roadSign(title: string, subtitle: string, accent: string) {
  return paint(1024, 256, (c) => {
    c.fillStyle = '#0b2131'
    c.fillRect(0, 0, 1024, 256)
    c.fillStyle = accent
    c.fillRect(0, 0, 12, 256)
    c.fillRect(1012, 0, 12, 256)
    c.textAlign = 'center'
    c.font = 'bold 40px "IBM Plex Mono", monospace'
    c.fillText(subtitle, 512, 56, 947)
    c.shadowColor = accent
    c.shadowBlur = 20
    c.font = 'italic 900 154px "Barlow Condensed", sans-serif'
    c.fillStyle = '#fff3cf'
    c.fillText(title, 512, 204, 900)
  })
}
let highwayPaint: T.CanvasTexture
function markings() {
  const r = rng(412)
  const tex = paint(1024, 1024, (c) => {
    c.fillStyle = '#383948'
    c.fillRect(0, 0, 1024, 1024)
    for (const side of [-1, 1]) {
      const x = (m: number) => 512 + (side * m * 1024) / (2 * shoulder)
      for (const offset of [1.2, 2.8, 5.2, 6.8]) {
        const band = c.createLinearGradient(x(offset - 0.68), 0, x(offset + 0.68), 0)
        band.addColorStop(0, '#0d0f1c00')
        band.addColorStop(0.5, '#1013266e')
        band.addColorStop(1, '#0d0f1c00')
        c.fillStyle = band
        c.fillRect(x(offset) - 43, 0, 86, 1024)
      }
      c.fillStyle = '#ffb750'
      c.fillRect(x(0.13) - 3, 0, 6, 1024)
      c.fillStyle = '#fff1cd'
      c.fillRect(x(8) - 5, 0, 10, 1024)
      for (let j = 0; j < 4; j++) c.fillRect(x(4) - 5, j * 256, 10, 118)
      for (let j = 0; j < 64; j++) {
        c.fillStyle = j % 8 < 4 ? '#d64b31' : '#f5dcc2'
        c.fillRect(x(8.8) - 11, j * 16, 22, 16)
        c.fillStyle = '#171a2c'
        c.fillRect(x(8.36) - 10, j * 16, 20, 5)
      }
    }
    const im = c.getImageData(0, 0, 1024, 1024)
    for (let i = 0; i < im.data.length; i += 4) {
      const v = (r() - 0.5) * 35
      for (let k = 0; k < 3; k++) im.data[i + k] += v
    }
    c.putImageData(im, 0, 0)
  })
  tex.wrapT = T.RepeatWrapping
  return tex
}
// Each span is repositioned only beyond the far clip. No geometry, textures
// or draw lists accumulate with distance, even when doubling back.
export function freeway(scene: T.Scene, material: T.MeshStandardMaterial, cinema: boolean) {
  const asphalt = material.clone()
  asphalt.map = highwayPaint ??= markings()
  asphalt.onBeforeCompile = material.onBeforeCompile
  const home = roadSign(cinema ? 'DRIVE-IN' : 'SUNSET MOTEL', 'EAST    /    CITY LIMITS', '#ffac5f')
  const out = roadSign('ROUTE  9', 'WEST    /    OPEN HIGHWAY', '#49fff0')
  const spans = Array.from({ length: 8 }, (_, i) => {
    const group = new T.Group(),
      s = new Shapes(),
      t = new Shapes()
    scene.add(group)
    const r = rng(555 + i * 34),
      sector = Math.floor(i / 2),
      bridge = sector === 2
    const color = [orange, orange, teal, pink][sector]
    const x0 = WEST.edge - i * 96
    const pos: number[] = [],
      uv: number[] = [],
      indices: number[] = []
    for (let j = 0; j <= 48; j++) {
      const x = x0 - j * 2,
        z = lane(x)
      for (const side of [-1, 1]) {
        pos.push(x, 0, z + side * shoulder)
        uv.push(side < 0 ? 0 : 1, j / 12)
        if (j === 48) continue
        const e = z + side * (shoulder + 0.12),
          next = lane(x - 2) + side * (shoulder + 0.12)
        s.box(
          x - 1,
          0.445,
          (e + next) / 2,
          2.16,
          0.93,
          0.27,
          bridge ? 0x172037 : 0x63606a,
          0,
          Math.atan((next - e) / 2),
        )
        t.box(
          x - 1,
          0.945,
          (e + next) / 2,
          2.13,
          0.066,
          0.28,
          j % 4 === 0 ? 0xffefd2 : color,
          0,
          Math.atan((next - e) / 2),
        )
        if (j % 2 === 0) {
          t.box(x, 0.022, z + side * 7.78, 0.15, 0.036, 0.089, 0xffecae)
          s.box(x, 0.59, e, 0.16, 1.23, 0.21, steel)
        }
        if (j % 12 === 4) {
          const a = e + side * 0.54
          s.rod([x, 0, a], [x, 7.8, a], 0.105, steel, 0.066)
          s.rod([x, 7.7, a], [x, 8.37, a - 3 * side], 0.09, steel)
          t.box(x, 8.18, a - 2.64 * side, 0.38, 0.09, 1.51, bridge ? teal : 0xffe3ae)
          glow(group, [x, 8.1, a - 2.6 * side], bridge ? teal : orange, 4.8, 0.54, 1.95)
        }
        if (bridge) {
          const wire = (u: number): XYZ => [
            x0 - u * 2,
            4.5 + 13.8 * (((u % 24) - 12) / 12) ** 2,
            lane(x0 - u * 2) + side * 10.3,
          ]
          s.rod(wire(j), wire(j + 1), 0.152, 0xc14740)
          s.rod(wire(j), [x, 0.62, e], 0.035, steel)
          t.oval(...wire(j), 0.125, 0.125, 0.125, teal, true)
          if (j % 24 === 0) {
            s.box(x, 8.5, z + side * 10.3, 1.92, 23, 1.44, 0xaa3830)
            t.box(x, 9, z + side * 9.55, 1.27, 20, 0.12, teal)
            t.box(x, 20, z + side * 10.3, 1.94, 0.31, 1.48, orange)
            if (side === 1) {
              for (const h of [12, 17]) s.box(x, h, z, 1.91, 1.35, 21, 0xa83831)
              for (const k of [-1, 1]) s.rod([x, 12.4, z + 9 * k], [x, 16.7, z - 9 * k], 0.4, 0xd65237)
            }
          }
        } else if (j % 3 === 0) {
          const a = e + side * (5 + r() * 9)
          if (sector === 0) {
            // Joshua trees and telephone poles along the salt flats.
            const h = 2 + r() * 3
            s.rod([x, -1, a], [x, h, a], 0.29, 0x31544e, 0.2, 7)
            for (const k of [-1, 1]) {
              s.rod([x, h * 0.42, a], [x + k * 0.67, h * 0.52, a], 0.13, 0x31544e)
              s.rod([x + k * 0.67, h * 0.52, a], [x + k * 0.67, h * (0.65 + r() * 0.32), a], 0.14, 0x356259)
            }
          } else if (sector === 1) {
            const h = 4 + r() * 20
            for (let k = 0; k < 4; k++)
              s.rod(
                [x, (k * h) / 4 - 1, a + side * 4],
                [x, ((k + 1) * h) / 4, a + side * 4],
                8 - k,
                [0x773d47, 0x994938, 0xbd6551, 0xd47c58][k],
                7.4 - k,
                7,
              )
          } else {
            const h = r() * 23 + 6
            s.box(x, h * 0.5, a, 5.94, h, 7, 0x20243b)
            t.box(x, h - 0.29, a, 6, 0.18, 7.11, pink)
            for (let j = 2; j < h - 1; j += 1.4)
              for (let k = -2; k <= 2; k++)
                if (r() > 0.45) t.box(x + k, j, a - side * 3.54, 0.67, 0.53, 0.079, r() > 0.4 ? 0xffbe65 : teal)
          }
          s.oval(x, -0.35, e + side * 2, 1.72, 1.36, 1.24, 0x754850, true)
        }
      }
      if (j < 48) indices.push(2 * j, 2 * j + 2, 2 * j + 1, 2 * j + 1, 2 * j + 2, 2 * j + 3)
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const road = new T.Mesh(geometry, asphalt)
    road.receiveShadow = true
    group.add(road)
    s.box(
      x0 - 48,
      bridge ? -4 : -0.63,
      10,
      96,
      0.97,
      242,
      bridge ? 0x16384c : sector === 3 ? 0x232334 : 0x92594a,
    )
    for (let j = 0; j < 20; j++) {
      const x = x0 - r() * 96,
        z = 10 + (j % 2 ? -1 : 1) * (53 + 55 * r()),
        h = 7 + 28 * r()
      s.rod([x, -5, z], [x, h, z], 16 + r() * 11, 0x533245, 4 + r() * 8, 6)
    }
    if (i % 2 === 0) {
      const x = x0 - 4,
        z = lane(x)
      for (const side of [-1, 1]) s.box(x, 4.6, z + side * 9.42, 0.55, 9.2, 0.66, steel)
      s.box(x, 8.2, z, 0.64, 1, 19, steel)
      s.box(x, 8.22, z, 0.7, 3.17, 12.5, 0x102637)
      t.box(x, 6.64, z, 0.76, 0.11, 12.5, teal)
      const name = sector === 0 ? out : roadSign(districts[sector], 'ROUTE  9    /    WESTBOUND', '#6affef')
      panel(group, name, x + 0.37, 8.2, z, 12, 3, Math.PI / 2)
      panel(group, home, x - 0.37, 8.2, z, 12, 3, -Math.PI / 2)
    }
    s.mesh(group, matte, true, true)
    t.mesh(group, neon, false, false)
    // Open world uses the same painted asphalt, with its own connected
    // terrain in place of the endless road's guard rails and backdrops.
    const decor = new T.Group()
    for (const child of [...group.children]) if (child !== road) decor.add(child)
    group.add(decor)
    return { group, road, decor }
  })
  return {
    update(x: number, open = false) {
      for (const [i, { group, decor }] of spans.entries()) {
        decor.visible = !open
        const offset = Math.max(0, Math.round((mileage(x) - i * 96 - 48) / stretch)) * stretch
        group.position.x = -offset
        group.visible = Math.abs(x - (WEST.edge - i * 96 - 48 - offset)) < 234
      }
    },
    hide(hidden: boolean) {
      for (const span of spans) span.road.visible = !hidden
    },
  }
}
