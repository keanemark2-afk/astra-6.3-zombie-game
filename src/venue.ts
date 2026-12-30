import { SOUTH } from './district'
import * as T from 'three'
import { glow, matte, neon, paint, panel, shade, Shapes, type XYZ } from './geometry'
import { rng, TAU } from './math'
import { VAULT, WEST, venuePlan } from './west'

const ink = 0x10182a,
  chrome = 0x9db5bf,
  cream = 0xffefba,
  mint = 0x6bffbb

function marquee(arcade: boolean) {
  return paint(1536, 288, (c) => {
    const hot = arcade ? '#ff309c' : '#ff4828'
    c.fillStyle = arcade ? '#19122e' : '#112738'
    c.fillRect(0, 0, 1536, 288)
    c.strokeStyle = hot
    c.shadowColor = hot
    c.lineWidth = 7
    c.shadowBlur = 20
    c.strokeRect(10, 10, 1516, 268)
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.font = 'italic 900 236px "Barlow Condensed",sans-serif'
    c.lineJoin = 'round'
    for (let i = 0; i < 3; i++) c.strokeText(arcade ? 'STARLIGHT' : 'PARADISE', 501, 130, 758)
    c.strokeStyle = '#fff5cb'
    c.lineWidth = 3
    c.strokeText(arcade ? 'STARLIGHT' : 'PARADISE', 501, 130, 758)
    c.shadowColor = '#10f7ff'
    c.fillStyle = '#92fff7'
    c.font = '900 192px "Barlow Condensed",sans-serif'
    c.fillText(arcade ? 'ARCADE' : 'DINER', 1158, 136, 451)
    for (const y of [52, 225]) c.fillRect(938, y, 435, 5)
    for (const x of [73, 1455]) {
      c.save()
      c.translate(x, 144)
      c.beginPath()
      for (let i = 0; i < 16; i++) {
        const a = (TAU * i) / 16
        const r = i % 2 ? 0.2 : i % 4 ? 0.69 : 1
        c.lineTo(48 * r * Math.cos(a), 90 * r * Math.sin(a))
      }
      c.fill()
      c.restore()
    }
  })
}

function booth(s: Shapes, t: Shapes) {
  // Chrome-trimmed red vinyl, laminate table and condiment caddy.
  for (const side of [-1, 1]) {
    s.box(side * 1.47, 0.29, 0, 0.82, 0.53, 1.83, 0x3b2130)
    s.shell(side * 1.46, 0.55, 0, 0.92, 0.22, 1.86, 0.08, 0xbd2525)
    s.shell(side * 1.79, 0.92, 0, 0.28, 0.76, 1.87, 0.09, 0xae2425)
    for (let i = -4; i <= 4; i++) s.box(side * 1.645, 0.92, i * 0.195, 0.023, 0.54, 0.028, 0x6d1824)
    s.box(side * 1.64, 1.18, 0, 0.031, 0.07, 1.89, 0xffd285)
    s.box(side * 1.79, 0.56, 0.941, 0.096, 0.97, 0.024, chrome)
    s.rod([0, 0, side * 0.59], [0, 0.8, side * 0.59], 0.071, chrome)
  }
  s.shell(0, 0.84, 0, 1.66, 0.12, 1.88, 0.04, chrome)
  s.box(0, 0.91, 0, 1.63, 0.041, 1.85, 0xffc982)
  for (const side of [-1, 1]) {
    const x = side * 0.1
    s.rod([x, 0.94, -0.59], [x, 1.16, -0.59], 0.061, side === 1 ? 0xf1b532 : 0xc63319)
    s.rod([x, 1.16, -0.59], [x, 1.24, -0.59], 0.046, cream, 0.014)
  }
  s.box(-0.36, 1.047, -0.52, 0.184, 0.242, 0.22, chrome)
  t.box(-0.36, 1.18, -0.52, 0.108, 0.075, 0.106, 0xf6d7a1)
}

function cabinets(s: Shapes, t: Shapes) {
  for (let i = -1; i <= 1; i++) {
    const x = i * 1.29,
      color = [0xff386f, 0x53fcff, 0xffcf47][i + 1]
    s.shell(x, 1.09, -0.24, 1.23, 2.11, 1.24, 0.07, ink)
    s.box(x, 0.53, 0.38, 1.22, 0.99, 0.78, 0x30254f)
    s.box(x, 1.04, 0.54, 1.24, 0.15, 0.8, 0x652763)
    s.box(x, 1.52, 0.39, 1.02, 0.77, 0.06, 0x080d17)
    t.box(x, 1.99, 0.39, 1.17, 0.16, 0.18, color)
    for (let j = -3; j <= 3; j++) s.box(x + j * 0.13, 1.99, 0.49, 0.052, 0.115, 0.025, ink, 0, 0, -0.37)
    for (const a of [-1, 1]) t.box(x + a * 0.59, 0.59, 0.774, 0.022, 0.79, 0.026, color)
    s.rod([x - 0.29, 1.1, 0.7], [x - 0.29, 1.25, 0.7], 0.021, chrome)
    t.oval(x - 0.29, 1.26, 0.7, 0.059, 0.059, 0.059, 0xff284f)
    for (let j = 0; j < 3; j++)
      t.box(x + 0.09 + j * 0.125, 1.13, 0.69, 0.085, 0.045, 0.085, j === 1 ? cream : color)
    // A tiny skyline and a rising striped sun on each screen.
    for (let j = 0; j < 8; j++) {
      const y = j * 0.058 - 0.2
      t.box(x, 1.53 + y, 0.438, 2 * Math.sqrt(0.067 - y * y), 0.043, 0.008, j > 4 ? cream : color)
    }
    for (let j = -5; j <= 5; j++) {
      const h = 0.06 + ((j * j + 3 * i + 8) % 5) * 0.045
      t.box(x + 0.088 * j, 1.16 + h * 0.5, 0.45, 0.091, h, 0.014, 0x201948)
    }
  }
}

export function westVenue(scene: T.Scene, arcade: boolean) {
  const { x, halfWidth: w, halfDepth: d, doorway: gap, roof } = WEST
  const s = Shapes.scenery(),
    t = Shapes.scenery(),
    r = rng(7794)
  const hot = arcade ? 0xff2892 : 0xff442a,
    cool = arcade ? 0x5df6ff : 0x54ffd4
  const steel = arcade ? 0x332862 : 0x26616a
  const { walls, furnishings } = venuePlan(arcade)
  for (const b of walls) {
    s.box(b.x, b.h / 2, b.z, b.w, b.h, b.d, steel)
    const span = Math.max(b.w, b.d)
    const yaw = b.d > b.w ? Math.PI / 2 : 0
    const band = (shapes: Shapes, y: number, h: number, depth: number, color: number) =>
      shapes.box(b.x, y, b.z, span, h, depth, color, 0, yaw)
    band(s, 0.23, 0.47, 0.26, ink)
    band(s, 2.04, 1.99, 0.26, ink)
    band(s, 2.04, 1.85, 0.27, arcade ? 0x251645 : 0x284152)
    for (const y of [0.54, 1.01, 3.1]) band(s, y, 0.085, 0.32, chrome)
    for (const y of [0.75, 3.38]) band(t, y, 0.053, 0.33, y < 1 ? hot : cool)
    for (let i = -2; i <= 2; i++) {
      const u = ((span - 0.12) * i) / 4
      s.box(b.x + u * Math.cos(yaw), 2.07, b.z - u * Math.sin(yaw), 0.074, 2.02, 0.32, chrome, 0, yaw)
    }
    for (let i = 0; i < 4; i++) band(s, 2.82 - i * 0.14, 0.061, 0.35, steel)
  }
  for (const b of furnishings) {
    const fn = arcade ? cabinets : booth
    s.at(b.x, 0, b.z, b.yaw, () => t.at(b.x, 0, b.z, b.yaw, () => fn(s, t)))
    if (!arcade) {
      s.rod([b.x, 2.72, b.z], [b.x, 3.64, b.z], 0.024, ink)
      s.rod([b.x, 2.5, b.z], [b.x, 2.83, b.z], 0.384, hot, 0.116, 14)
      t.rod([b.x, 2.47, b.z], [b.x, 2.51, b.z], 0.351, cream)
      glow(scene, [b.x, 2.45, b.z], 0xffb452, 2.15, 0.44)
    }
  }
  // Checkerboard floor, ceiling and wraparound neon canopy.
  const tile = paint(704, 1024, (c) => {
    for (let i = 0; i < 22; i++)
      for (let j = 0; j < 32; j++) {
        c.fillStyle = (i + j) % 2 ? (arcade ? '#462757' : '#7e9394') : '#192235'
        c.fillRect(i * 32, j * 32, 32, 32)
        c.fillStyle = '#090e1b'
        c.fillRect(i * 32, j * 32, 1, 32)
        c.fillRect(i * 32, j * 32, 32, 1)
      }
    c.strokeStyle = arcade ? '#d74094' : '#e4c17b'
    c.lineWidth = 5
    c.strokeRect(16, 16, 672, 992)
    c.lineWidth = 2
    c.strokeRect(24, 24, 656, 976)
    for (let i = 0; i < 1500; i++) {
      c.fillStyle = '#080e1e32'
      c.fillRect(r() * 704, r() * 1024, r() * 9, r() * 3)
    }
  })
  const floor = new T.Mesh(
    new T.PlaneGeometry(2 * w, 2 * d),
    new T.MeshStandardMaterial({ map: tile, roughness: 0.59 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.set(x, 0.018, 0)
  floor.receiveShadow = true
  scene.add(floor)
  s.box(x, roof + 0.055, 0, 2 * w + 1.2, 0.59, 2 * d + 1.2, steel)
  for (const [y, color] of [
    [roof - 0.18, cool],
    [roof + 0.1, hot],
    [roof + 0.23, hot],
  ])
    t.box(x, y, 0, 2 * w + 1.24, 0.05, 2 * d + 1.24, color)
  const sign = marquee(arcade)
  for (const side of [-1, 1]) {
    const a = (side * Math.PI) / 2
    const face = x + (w + 0.49) * side
    s.box(face, 4.88, 0, 0.34, 2.04, 10.74, ink)
    panel(scene, sign, face + side * 0.18, 4.88, 0, 10.65, 2, a)
    glow(scene, [face + side * 0.21, 4.95, 0], hot, 13, 0.27, 3.9)
    for (let i = -25; i <= 25; i++)
      t.oval(face, 3.585, 0.33 * i, 0.047, 0.061, 0.047, i % 5 ? cream : hot, true)
    for (const k of [-1, 1]) {
      t.box(x + side * w, 1.82, k * gap, 0.27, 3.54, 0.045, cool)
      t.box(x + side * gap, 1.82, k * d, 0.045, 3.54, 0.27, cool)
    }
    for (let i = -2; i <= 2; i++) {
      s.box(x + side * 2.6, 3.57, 3 * i, 0.39, 0.1, 2.43, ink)
      t.box(x + side * 2.6, 3.51, 3 * i, 0.23, 0.036, 2.29, arcade ? (i % 2 ? cool : hot) : cream)
    }
    // Perimeter fencing on the new section of the lot.
    const width = WEST.entry - WEST.edge
    const center = (WEST.edge + WEST.entry) / 2
    const z = side > 0 ? SOUTH + 0.23 : -19.23
    s.box(center, 1.48, z, width + 0.25, 2.96, 0.38, ink)
    for (let j = 0; j < 48; j++) {
      const xx = WEST.edge + ((j + 0.5) * width) / 48
      s.box(xx, 1.58, z, 0.348, 3.09 + r() * 0.28, 0.418, shade(steel, 0.5 + r() * 0.66))
    }
    for (const y of [0.37, 2.56]) s.box(center, y, z, width, 0.11, 0.45, ink)
    for (let i = 0; i <= 3; i++) {
      const start = WEST.edge + (width * i) / 3
      s.box(start, 2.36, z, 0.14, 4.74, 0.44, ink)
      if (i === 3) break
      const point = (j: number): XYZ => [
        start + (width * j) / 36,
        4.64 - 0.77 * Math.sin((Math.PI * j) / 12),
        z,
      ]
      for (let j = 0; j < 12; j++) {
        const p = point(j)
        s.rod(p, point(j + 1), 0.021, ink, 0.021, 4)
        t.oval(p[0], p[1] - 0.06, z, 0.064, 0.102, 0.064, j % 3 ? cream : hot, true)
      }
    }
  }
  s.mesh(scene, matte)
  t.mesh(scene, neon, false, false)
  const light = new T.PointLight(arcade ? 0xff38bf : 0xffc178, 63, 12, 1.52)
  light.position.set(x, 3.11, 0)
  scene.add(light)

  const marker = new T.Group()
  marker.position.set(VAULT.x, 0.047, VAULT.z)
  scene.add(marker)
  const ring = new T.Mesh(
    new T.RingGeometry(VAULT.radius - 0.085, VAULT.radius, 72),
    new T.MeshBasicMaterial({ color: mint }),
  )
  ring.rotation.x = -Math.PI / 2
  marker.add(ring)
  const ticks = Shapes.scenery()
  for (let i = 0; i < 32; i++)
    ticks.at(0, 0, 0, (TAU * i) / 32, () => {
      ticks.box(0, 0.005, VAULT.radius - 0.23, 0.063, 0.012, i % 4 ? 0.12 : 0.27, mint)
    })
  const dial = ticks.mesh(marker, neon, false, false)
  const decal = paint(512, 512, (c) => {
    c.fillStyle = '#0c2831'
    c.fillRect(0, 0, 512, 512)
    c.strokeStyle = '#7fffc6'
    c.lineWidth = 12
    c.strokeRect(10, 10, 492, 492)
    c.fillStyle = c.strokeStyle
    c.textAlign = 'center'
    c.font = 'italic 900 211px "Barlow Condensed",sans-serif'
    c.fillText('+' + VAULT.credits, 241, 261)
    c.font = '900 112px "Barlow Condensed",sans-serif'
    c.fillText('CR', 256, 397)
  })
  const badge = new T.Sprite(new T.SpriteMaterial({ map: decal, depthWrite: false, fog: false }))
  badge.scale.setScalar(0.78)
  marker.add(badge)
  const aura = glow(marker, [0, 0.23, 0], mint, 4, 0.45, 1.47)
  return (time: number, active: boolean, distance: number) => {
    marker.visible = active
    badge.visible = distance > 2.8
    badge.position.y = 1.13 + Math.sin(3 * time) * 0.085
    dial.rotation.y = time * 0.38
    aura.material.opacity = 0.36 + 0.12 * Math.sin(time * 4)
  }
}
