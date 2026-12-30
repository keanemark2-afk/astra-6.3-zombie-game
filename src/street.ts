import * as T from 'three'
import { type Layout, X, Z } from './arena'
import { SOUTH, streetName, type Building } from './district'
import { westTable, type Cache, type CaseSite } from './loot'
import { glow, matte, neon, paint, panel, shade, Shapes, type XYZ } from './geometry'
import { clamp, dist, rng, TAU, type Pt } from './math'
import { WEST } from './west'

const ink = 0x142335,
  pearl = 0xffe9b3,
  chrome = 0x9faeb3,
  cyan = 0x7ae1ff

// Painted enamel, a luminous tube inset and a different pictogram over each entrance.
function fascia(b: Building) {
  return paint(1024, 236, (c) => {
    c.fillStyle = '#0b1626'
    c.fillRect(0, 0, 1024, 236)
    c.lineJoin = 'round'
    c.lineWidth = 6
    c.strokeStyle = c.shadowColor = b.neon
    c.shadowBlur = 14
    c.strokeRect(9, 9, 1006, 218)
    c.fillStyle = b.neon
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'italic 900 155px "Barlow Condensed",sans-serif'
    c.fillText(b.name.toUpperCase(), 558, 90, 736)
    c.shadowBlur = 4
    c.font = 'bold 35px "IBM Plex Mono",monospace'
    c.fillStyle = '#fff4cc'
    c.fillText(b.caption.split('').join(' '), 541, 186, 589)
    for (const x of [867, 910, 953]) c.fillRect(x, 180, 28, 6)
    c.translate(103, 117)
    c.lineWidth = 8
    function circle(r: number, x = 0, y = 0) {
      c.beginPath()
      c.arc(x, y, r, 0, TAU)
      c.stroke()
    }
    if (b.kind === 'clinic') {
      c.fillRect(-51, -16, 102, 32)
      c.fillRect(-16, -51, 32, 102)
    } else if (b.kind === 'video') {
      for (const x of [-48, 5]) {
        c.beginPath()
        c.moveTo(x + 38, -42)
        c.lineTo(x - 8, 0)
        c.lineTo(x + 38, 42)
        c.closePath()
        c.stroke()
      }
    } else if (b.kind === 'cream') {
      c.beginPath()
      c.moveTo(-33, -3)
      c.lineTo(0, 64)
      c.lineTo(33, -3)
      c.closePath()
      c.stroke()
      for (let i = -1; i <= 1; i++) circle(20, 25 * i, -45 + 22 * Math.abs(i))
    } else if (b.kind === 'market') {
      c.strokeRect(-46, -25, 92, 75)
      c.beginPath()
      c.arc(0, -25, 28, Math.PI, TAU)
      c.stroke()
    } else {
      circle(58)
      if (b.kind === 'pins') {
        circle(6, -21, -17)
        circle(6, 1, -32)
        circle(6, 7, -5)
      } else if (b.kind === 'wash') {
        c.strokeRect(-65, -79, 130, 158)
        c.beginPath()
        c.moveTo(-56, 0)
        c.bezierCurveTo(-5, 43, -5, -43, 56, 0)
        c.stroke()
      } else {
        circle(31)
        circle(10)
      }
    }
  })
}

// The stock against each wall is a useful landmark even with the signs out of sight.
function fixture(s: Shapes, t: Shapes, b: Building, random: () => number) {
  const kind = b.kind
  s.box(0, 1.07, -0.53, 3.8, 2.14, 0.18, ink)
  s.box(0, 0.1, 0, 3.82, 0.2, 1.29, b.paint)
  t.box(0, 2.15, 0, 3.82, 0.065, 1.25, b.neon)
  if (kind === 'wash' || kind === 'tires') {
    for (let i = -1; i <= 1; i++) {
      const x = i * 1.23
      if (kind === 'wash') {
        s.shell(x, 1.06, 0, 1.17, 2, 1.19, 0.09, 0xc8ced7)
        s.box(x, 1.82, 0.605, 1.06, 0.29, 0.06, ink)
        t.box(x - 0.25, 1.82, 0.65, 0.32, 0.099, 0.02, b.neon)
        s.rod([x + 0.3, 1.82, 0.605], [x + 0.3, 1.82, 0.666], 0.09, chrome)
        for (const y of [0.52, 1.27]) {
          s.rod([x, y, 0.56], [x, y, 0.64], 0.36, chrome, 0.36, 18)
          s.rod([x, y, 0.64], [x, y, 0.68], 0.29, ink, 0.29, 18)
          s.oval(x, y - 0.11, 0.68, 0.22, 0.107, 0.02, b.paint)
        }
      } else {
        for (let j = 0; j < 5; j++) {
          const y = 0.22 + j * 0.37
          s.rod([x, y, 0], [x, y + 0.32, 0], 0.577, 0x151721, 0.577, 16)
          for (const dy of [0.067, 0.223])
            s.rod([x, y + dy, 0], [x, y + dy + 0.022, 0], 0.584, 0x3d3846, 0.584, 16)
        }
        if (i === 0) t.box(x, 1, 0.591, 0.46, 0.18, 0.019, pearl)
      }
    }
    return
  }
  const rows = kind === 'video' ? 4 : 3
  for (let j = 0; j < rows; j++) {
    const y = 0.2 + j * (1.9 / rows)
    s.box(0, y, 0, 3.82, 0.081, 1.28, chrome)
    s.box(0, y, 0.652, 3.8, 0.065, 0.031, b.paint)
    const n = kind === 'video' ? 22 : kind === 'pins' || kind === 'records' ? 6 : 11
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * 3.76
      const color = [0xc3333b, 0xffc054, 0xcde1dc, 0x4492ae, 0x58a558, 0xac58b6][Math.floor(random() * 6)]
      if (kind === 'pins') {
        if (j === 2) {
          s.rod([x, y + 0.05, 0.21], [x, y + 0.32, 0.21], 0.116, 0xeee5d8, 0.046)
          s.rod([x, y + 0.31, 0.21], [x, y + 0.39, 0.21], 0.054, 0xdf3827)
          s.oval(x, y + 0.44, 0.21, 0.076, 0.11, 0.076, pearl)
        } else {
          s.oval(x, y + 0.32, 0.22, 0.27, 0.27, 0.27, color)
          for (const k of [-1, 1]) s.box(x + 0.056 * k, y + 0.39, 0.474, 0.045, 0.05, 0.026, ink)
        }
      } else if (kind === 'records') {
        s.box(x, y + 0.33, 0.313, 0.55, 0.56, 0.33, color)
        s.rod([x, y + 0.34, 0.48], [x, y + 0.34, 0.5], 0.233, ink, 0.233, 16)
        t.rod([x, y + 0.34, 0.5], [x, y + 0.34, 0.51], 0.068, b.neon)
      } else if (kind === 'video') {
        s.box(x, y + 0.223, 0.19, 0.135, 0.369, 0.515, color)
        s.box(x, y + 0.2, 0.46, 0.095, 0.25, 0.017, ink)
        t.box(x, y + 0.26, 0.474, 0.077, 0.056, 0.011, pearl)
      } else if (kind === 'cream') {
        s.rod([x, y + 0.05, 0.24], [x, y + 0.28, 0.24], 0.076, 0xe6a56d, 0.128)
        s.oval(x, y + 0.33, 0.24, 0.143, 0.142, 0.15, color, true)
      } else {
        const h = 0.23 + random() * 0.21
        s.box(x, y + 0.04 + h / 2, 0.24, 0.217, h, 0.29, kind === 'clinic' ? 0xf6ebdf : color)
        s.box(x, y + 0.18, 0.398, 0.21, 0.106, 0.029, kind === 'clinic' ? color : ink)
        s.box(x, y + 0.07 + h, 0.24, 0.16, 0.056, 0.18, chrome)
      }
    }
  }
}

function shop(scene: T.Scene, b: Building, s: Shapes, t: Shapes) {
  const { x, z, w, d, h, entry, neon: light, paint: base } = b
  const random = rng(42651 + x)
  const front = z - d
  for (const a of b.walls) {
    s.box(a.x, h / 2, a.z, a.w, h, a.d, base)
    s.box(a.x, 0.34, a.z, a.w + 0.042, 0.68, a.d + 0.042, ink)
    s.box(a.x, h - 0.43, a.z, a.w + 0.12, 0.55, a.d + 0.12, ink)
    t.box(a.x, h - 0.52, a.z, a.w + 0.14, 0.057, a.d + 0.14, light)
  }
  s.box(x, h - 0.02, z, w * 2 + 0.8, 0.4, d * 2 + 0.8, ink)
  s.box(x, h + 0.23, z, w * 2 + 0.68, 0.14, d * 2 + 0.68, base)
  t.box(x, h - 0.035, z, w * 2 + 0.82, 0.076, d * 2 + 0.82, light)
  s.box(x + 0.33 * w, h + 0.67, z + 2.25, 3.24, 0.84, 2.42, 0x596272)
  for (let j = 0; j < 6; j++) s.box(x + 0.33 * w, h + 0.41 + j * 0.1, z + 1, 2.97, 0.047, 0.113, ink)
  const signWidth = Math.min(9, 2 * w - 0.75)
  s.box(x, h + 0.81, front - 0.41, signWidth + 0.27, 2.14, 0.29, ink)
  panel(scene, fascia(b), x, h + 0.81, front - 0.565, signWidth, 2.01, Math.PI)
  glow(scene, [x, h + 0.81, front - 0.628], light, signWidth + 2, 0.35, 3)
  // A striped valance and a bank of recessed windows flank the front entrance.
  const awning = b.kind === 'market' || b.kind === 'cream'
  s.box(x, 3.21, front - 0.46, 2 * w + 0.38, 0.25, 1.35, ink)
  for (let i = 0; i < 24; i++) {
    const xx = x + (i - 11.5) * ((2 * w) / 24)
    if (awning) s.box(xx, 3.23, front - 0.91, (2 * w) / 24, 0.15, 1.38, i % 2 ? pearl : base, -0.29)
    else t.oval(xx, 3.16, front - 1.165, 0.061, 0.068, 0.058, i % 3 ? light : pearl, true)
  }
  for (const side of [-1, 1]) {
    const xx = x + (side * (entry + w)) / 2,
      width = w - entry - 0.58
    s.box(xx, 1.82, front - 0.16, width, 2.23, 0.105, ink)
    s.box(xx, 1.83, front - 0.222, width - 0.16, 1.99, 0.046, shade(light, 0.19))
    for (const offset of [-1, 0, 1])
      s.box(xx + offset * width * 0.29, 1.84, front - 0.263, 0.047, 2.15, 0.06, ink)
    for (const y of [0.77, 2.83]) t.box(xx, y, front - 0.267, width, 0.048, 0.024, light)
    for (let i = 0; i < 4; i++) s.box(xx, 2.71 - i * 0.117, front - 0.29, width, 0.057, 0.061, chrome)
    t.box(x + side * entry, 1.55, front - 0.16, 0.064, 3.1, 0.056, light)
    for (let j = -1; j <= 1; j++) {
      const zz = z + 3.6 * j
      s.box(x + side * 2.62, h - 0.263, zz, 0.56, 0.093, 2.55, ink)
      t.box(x + side * 2.62, h - 0.32, zz, 0.36, 0.042, 2.4, j === 0 ? light : pearl)
    }
    for (const a of [1, -1]) t.box(x + side * w, 1.36, z + 1.51 * a, 0.24, 2.7, 0.054, light)
    t.box(x + side * 1.45, 1.39, z + d, 0.057, 2.78, 0.26, light)
  }
  // Tile inlays mark the threshold and frame the central aisle.
  s.box(x, 0.009, z, 2 * w, 0.018, 2 * d, shade(base, 0.33))
  for (let i = -5; i <= 5; i++) {
    s.box(x, 0.02, z + i, 2 * w, 0.004, 0.018, ink)
    if (Math.abs(i) < w) s.box(x + i, 0.02, z, 0.018, 0.004, 2 * d, ink)
  }
  for (const a of [-1, 1]) {
    s.box(x + a * 1.54, 0.023, z, 0.055, 0.006, 2 * d, pearl)
    for (let i = 0; i < 4; i++)
      s.box(x + a * 1.38, 0.025, front + 0.39 + 0.21 * i, 0.22, 0.006, 0.065, light, 0, a * 0.48)
  }
  for (const counter of b.counters) {
    const { x, z, w, d, h } = counter
    s.box(x, h / 2, z, w - 0.091, h, d - 0.091, ink)
    s.box(x, h - 0.061, z, w, 0.122, d, chrome)
    t.box(x, h - 0.19, z, w - 0.032, 0.033, d - 0.032, light)
    for (const u of [-1, 1]) s.box(x + u * (w / 2 - 0.144), h / 2, z, 0.093, h - 0.13, d - 0.061, base)
  }
  for (const a of b.shelves)
    s.at(a.x, 0, a.z, a.yaw, () => t.at(a.x, 0, a.z, a.yaw, () => fixture(s, t, b, random)))
}

export function suitcase(scene: T.Object3D, site: CaseSite) {
  const root = new T.Group(),
    s = Shapes.scenery(),
    lid = Shapes.scenery(),
    lights = Shapes.scenery()
  root.position.set(site.x, site.y, site.z)
  root.rotation.y = site.yaw
  scene.add(root)
  s.shell(0, 0.16, 0, 1.01, 0.32, 0.67, 0.043, 0x17618a)
  s.box(0, 0.32, 0, 0.93, 0.016, 0.59, ink)
  for (const k of [-1, 1]) {
    s.box(k * 0.34, 0.16, 0, 0.085, 0.33, 0.695, ink)
    s.box(k * 0.34, 0.199, 0.354, 0.12, 0.16, 0.043, chrome)
    lights.box(k * 0.34, 0.218, 0.384, 0.087, 0.051, 0.018, cyan)
    lid.box(k * 0.34, 0.083, 0.337, 0.09, 0.157, 0.706, ink)
  }
  lid.shell(0, 0.072, 0.336, 1.022, 0.144, 0.68, 0.035, 0x32a6cd)
  lid.box(0, 0.145, 0.334, 0.43, 0.023, 0.28, ink)
  lid.box(0, -0.004, 0.336, 0.946, 0.019, 0.59, ink)
  for (let i = -4; i <= 4; i++) lid.box(i * 0.097, -0.017, 0.336, 0.054, 0.015, 0.505, 0x374657)
  lights.box(0, 0.318, 0, 1.023, 0.041, 0.687, cyan)
  lights.box(0, 0.482, 0, 0.24, 0.025, 0.048, 0xffffff)
  lights.box(0, 0.482, 0, 0.049, 0.025, 0.21, 0xffffff)
  const pivot = lid.mesh(root)
  pivot.position.set(0, 0.323, -0.336)
  s.mesh(root)
  const glowStrip = lights.mesh(root, neon, false, false)
  const marker = Shapes.scenery()
  for (const side of [-1, 1]) marker.box(0.109 * side, 0, 0, 0.296, 0.069, 0.058, cyan, 0, 0, side * 0.54)
  const arrow = marker.mesh(root, neon, false, false)
  const aura = glow(root, [0, 0.38, 0], cyan, 2.37, 0.58, 1.54)
  return (time: number, c: Cache | undefined, cam: Pt) => {
    root.visible = dist(cam, site) < 36
    if (!root.visible) return
    const open = c?.openedAt
    arrow.visible = glowStrip.visible = aura.visible = open === undefined
    arrow.position.y = 0.96 + Math.sin(time * 4.4) * 0.069
    arrow.rotation.y = Math.atan2(cam.x - site.x, cam.z - site.z) - site.yaw
    pivot.rotation.x = open === undefined ? 0 : -1.83 * (1 - (1 - clamp((time - open) / 0.32, 0, 1)) ** 3)
  }
}

export function buildStreet(scene: T.Scene, arena: Layout) {
  const s = Shapes.scenery(),
    t = Shapes.scenery()
  for (const b of arena.buildings) shop(scene, b, s, t)
  s.box(westTable.x, westTable.y / 2, westTable.z, westTable.w, westTable.y, westTable.d, 0x274657)
  // A lit gantry on each route south, with trees and a car lane in between.
  const route = paint(768, 160, (c) => {
    c.fillStyle = '#0c1b2a'
    c.fillRect(0, 0, 768, 160)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 86px "Barlow Condensed",sans-serif'
    c.fillStyle = '#91eaff'
    c.fillText(streetName(!arena.multi).toUpperCase(), 384, 49, 685)
    c.fillStyle = '#fff1c3'
    c.font = 'bold 36px "IBM Plex Mono",monospace'
    c.fillText('↓  LOOT   /   TOWERS   /   B1  ↓', 384, 121)
  })
  for (const side of [-1, 1]) {
    const x = side * 6.68
    s.box(x, 3.65, 14.73, 6.21, 1.39, 0.27, ink)
    s.box(side * 4.2, 3.06, 14.73, 3.86, 0.25, 0.16, ink)
    s.box(side * 2.65, 3.21, 14.73, 0.17, 1.44, 0.16, ink)
    t.box(x, 2.98, 14.73, 6.21, 0.079, 0.31, cyan)
    panel(scene, route, x, 3.65, 14.58, 6.1, 1.26, Math.PI)
    const edge = side === 1 ? X + 0.24 : WEST.edge - 0.24
    s.box(edge, 1.78, (Z + SOUTH) / 2, 0.43, 3.56, SOUTH - Z + 0.42, ink)
    for (let j = 0; j < SOUTH - Z; j++) {
      const z = Z + 0.5 + j
      s.box(edge, 1.73, z, 0.47, 3.46, 0.925, j % 2 ? 0x4a4e57 : 0x384152)
      if (j % 4 === 0) t.box(edge, 2.54, z, 0.51, 0.093, 0.71, pearl)
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = -41 + i * 16
    const point = (j: number): XYZ => [x + j, 7.46 - 1.16 * Math.sin((Math.PI * j) / 16), 26.1]
    for (let j = 0; j < 16; j++) {
      const a = point(j)
      s.rod(a, point(j + 1), 0.033, ink, 0.033, 5)
      t.oval(a[0], a[1] - 0.12, a[2], 0.082, 0.12, 0.082, j % 3 ? pearl : cyan, true)
    }
  }
  for (const x of [-41, 23]) s.box(x, 3.74, 26.1, 0.16, 7.48, 0.16, ink)
  s.mesh(scene, matte)
  t.mesh(scene, neon, false, false)
  // Reuse a single light, following the nearest interior with smooth falloff outside it.
  const lamp = new T.PointLight(0, 0, 14, 1.48)
  scene.add(lamp)
  const cases = arena.sites.map((site) => suitcase(scene, site))
  return (time: number, caches: Cache[], cam: Pt) => {
    cases.forEach((update, i) => update(time, caches[i], cam))
    const b = arena.buildings.reduce((a, b) => (dist(cam, a) < dist(cam, b) ? a : b))
    lamp.position.set(b.x, b.h - 0.68, b.z - 1.8)
    lamp.color.set(b.neon)
    lamp.intensity = clamp((8 - dist(cam, b)) / 2, 0, 1) * 72
  }
}
