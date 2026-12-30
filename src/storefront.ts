import * as T from 'three'
import { rackModel } from './arms'
import { glow, neon, paint, panel, Shapes } from './geometry'
import { STORE } from './shop'

// Local +Z points out into the courtyard. The back wall is the origin.
export function storefront(scene: T.Scene) {
  const group = new T.Group(),
    s = Shapes.scenery(),
    t = Shapes.scenery()
  const { back, front, counter, halfWidth: w } = STORE,
    depth = back - front,
    desk = back - counter
  group.position.z = back
  group.rotation.y = Math.PI
  scene.add(group)
  const ink = 0x12202d,
    teal = 0x164553,
    trim = 0x3b6161,
    amber = 0xffbd46,
    mint = 0x46ffdb,
    cream = 0xffecc4
  // Enamel facade with a double border of chase lights.
  s.box(0, 1.58, 0.09, w * 2, 3.16, 0.18, ink)
  s.box(0, 3.3, depth / 2 + 0.2, w * 2 + 0.28, 0.3, depth + 0.4, teal)
  s.box(0, 3.74, depth + 0.3, 5.84, 1.18, 0.26, ink)
  const sign = paint(1536, 288, (c) => {
    c.fillStyle = '#0b1924'
    c.fillRect(0, 0, 1536, 288)
    c.lineWidth = 6
    c.strokeStyle = '#ce5325'
    c.strokeRect(12, 10, 1512, 268)
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.font = 'italic 900 242px "Barlow Condensed",sans-serif'
    c.shadowColor = '#ff6f17'
    c.shadowBlur = 24
    c.fillStyle = '#ffe09a'
    c.fillText('GUN SHOP', 756, 122, 1080)
    c.shadowBlur = 6
    c.shadowColor = '#42ffc9'
    c.fillStyle = '#71ffe3'
    c.font = 'bold 39px "IBM Plex Mono",monospace'
    c.fillText('A M M O   /   A R M O R   /   M E D S', 767, 239)
    for (const x of [120, 1416]) {
      c.save()
      c.translate(x, 145)
      c.fillStyle = '#ff6332'
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.moveTo(-62, -92 + i * 61)
        c.lineTo(0, -59 + i * 61)
        c.lineTo(62, -92 + i * 61)
        c.lineTo(62, -66 + i * 61)
        c.lineTo(0, -33 + i * 61)
        c.lineTo(-62, -66 + i * 61)
        c.fill()
      }
      c.restore()
    }
  })
  panel(group, sign, 0, 3.74, depth + 0.438, 5.81, 1.14)
  glow(group, [0, 3.85, depth + 0.52], 0xff7e22, 7, 0.22, 2.4)
  for (const y of [3.11, 4.37]) {
    s.box(0, y, depth + 0.34, 6.17, 0.135, 0.21, teal)
    for (let j = -14; j <= 14; j++) t.oval(j * 0.207, y, depth + 0.465, 0.036, 0.036, 0.035, cream)
  }
  for (const side of [-1, 1]) {
    const x = side * (w - 0.1)
    s.box(x, 1.58, depth / 2, 0.2, 3.16, depth, teal)
    for (let j = 0; j < 16; j++) s.box(x - side * 0.107, 1.54, 0.22 + 0.295 * j, 0.029, 3.08, 0.063, trim)
    for (const y of [0.22, 2.95]) t.box(x - side * 0.13, y, depth / 2, 0.038, 0.038, depth, mint)
    s.box(x, 1.55, depth, 0.32, 3.1, 0.28, ink)
    for (const dx of [-0.09, 0.09]) t.box(x + dx, 1.65, depth + 0.15, 0.037, 2.86, 0.04, mint)
    t.box(x + side * 0.17, 1.65, depth, 0.022, 2.86, 0.04, mint)
    glow(group, [x, 1.68, depth + 0.22], mint, 0.91, 0.45, 4.1)
    s.box(x, 0.24, depth, 0.37, 0.48, 0.35, trim)
    for (let i = 0; i < 3; i++) s.box(x, 0.095 + i * 0.13, depth + 0.185, 0.33, 0.064, 0.015, amber)
  }
  // Tiled floor, outlined threshold, counter with recessed panels.
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 5; j++)
      s.box(
        (i - 4.5) * 0.56,
        0.02,
        desk + 0.3 + j * 0.6,
        0.556,
        0.037,
        0.597,
        (i + j) % 2 ? 0x506369 : 0x23303b,
      )
  t.box(0, 0.043, depth - 0.05, 5.6, 0.008, 0.059, amber)
  s.box(0, 0.5, desk - 0.34, 5.69, 1, 0.68, teal)
  s.box(0, 1, desk - 0.348, 5.72, 0.106, 0.765, ink)
  for (const y of [0.127, 0.949]) t.box(0, y, desk + 0.037, 5.56, 0.036, 0.03, mint)
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.087
    s.box(x, 0.54, desk + 0.02, 1.01, 0.644, 0.041, ink)
    for (let j = 0; j < 5; j++) s.box(x, 0.362 + j * 0.087, desk + 0.048, 0.874, 0.038, 0.039, trim)
  }
  const open = paint(512, 204, (c) => {
    c.fillStyle = '#05181f'
    c.fillRect(0, 0, 512, 204)
    c.lineWidth = 8
    c.strokeStyle = '#f74928'
    c.strokeRect(10, 10, 492, 184)
    c.shadowColor = '#17edae'
    c.shadowBlur = 20
    c.fillStyle = '#97ffdb'
    c.font = 'italic 900 163px "Barlow Condensed",sans-serif'
    c.textAlign = 'center'
    c.fillText('OPEN', 248, 158)
  })
  panel(group, open, 0, 0.537, desk + 0.08, 1.34, 0.535)
  // Pegboard display uses the same models as the catalog and player.
  for (let j = 0; j < 14; j++) s.box(0, 1.1 + j * 0.133, 0.19, 5.61, 0.039, 0.054, trim)
  const racks = [
    ['pump', 'eagle', 'twin'],
    ['arc', 'magnum', 'whiteout'],
  ] as const
  for (const [i, models] of racks.entries()) {
    const side = i ? 1 : -1
    const x = side * 1.63
    t.box(x, 2.96, 0.273, 2.09, 0.047, 0.058, amber)
    for (const [j, id] of models.entries()) {
      const m = rackModel(id)
      m.rotation.y = (-side * Math.PI) / 2
      m.position.set(x - side * 0.18, 1.39 + j * 0.583, 0.421)
      m.scale.setScalar(1.44)
      group.add(m)
    }
    for (let j = 0; j < 3; j++) {
      const x = side * (1.47 + 0.329 * j),
        y = 1.205 + (j === 1 ? 0.112 : 0)
      s.shell(x, y, desk - 0.27, 0.291, j === 1 ? 0.5 : 0.28, 0.303, 0.029, side === 1 ? 0xdedac9 : 0x456543)
      if (side === 1) {
        t.box(x, y, desk - 0.116, 0.139, 0.04, 0.008, 0xff412a)
        t.box(x, y, desk - 0.115, 0.04, 0.135, 0.008, 0xff412a)
      } else
        for (const dx of [-0.076, 0.076])
          s.box(x + dx, y, desk - 0.113, 0.049, j === 1 ? 0.5 : 0.28, 0.02, amber)
    }
  }
  // Friendly terminal clerk.
  s.shell(0, 1.22, 1.11, 0.59, 0.63, 0.44, 0.09, 0xc95227)
  s.rod([0, 1.49, 1.11], [0, 1.68, 1.11], 0.127, trim)
  s.shell(0, 1.864, 1.11, 0.726, 0.508, 0.435, 0.085, cream)
  s.shell(0, 1.86, 1.334, 0.613, 0.375, 0.065, 0.055, ink)
  for (const k of [-1, 1]) {
    t.box(k * 0.118, 1.91, 1.372, 0.046, 0.108, 0.017, mint)
    s.rod([k * 0.29, 1.404, 1.11], [k * 0.47, 1.19, 1.545], 0.079, trim)
    s.oval(k * 0.47, 1.153, 1.57, 0.101, 0.102, 0.102, cream)
    s.box(k * 0.366, 1.876, 1.11, 0.086, 0.224, 0.285, 0xb33528)
  }
  t.box(0, 1.779, 1.372, 0.166, 0.025, 0.018, mint)
  s.rod([0.211, 2.051, 1.11], [0.293, 2.303, 1.11], 0.014, trim)
  t.oval(0.293, 2.303, 1.11, 0.04, 0.04, 0.04, amber)
  s.mesh(group)
  t.mesh(group, neon, false, false)
  const light = new T.PointLight(0xffebc7, 13, 5.7, 1.6)
  light.position.set(0, 2.731, 2.166)
  group.add(light)
}
