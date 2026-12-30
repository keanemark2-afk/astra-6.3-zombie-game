import * as T from 'three'
import { Shapes, glow, neon, metal, paint, panel, spot, type XYZ } from './geometry'
import { signalRadius, type Challenge } from './challenges'
import { slope } from './highway'
import { dist, TAU, type Pt } from './math'
import { rescue } from './rescue'

const black = 0x0c1e28,
  steel = 0x465461,
  green = 0x56ff9b,
  blue = 0x44ffe7,
  white = 0xfbffed
function spill(parent: T.Group, color: number, w: number, h: number, y: number) {
  const pool = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map: spot(),
      blending: T.AdditiveBlending,
      color,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  )
  pool.rotation.x = -Math.PI / 2
  pool.position.y = y
  parent.add(pool)
  return pool
}
function gate(finish: boolean) {
  const root = new T.Group(),
    rails = new Shapes(),
    lights = new Shapes()
  const dx = finish ? 8.82 : 2.54,
    y = finish ? 5.82 : 4.24
  const tint = finish ? 0xffc14c : green
  for (const side of [-1, 1]) {
    const x = side * dx
    rails.shell(x, y / 2, 0, 0.206, y, 0.334, 0.054, black)
    rails.box(x, 0.47, 0, 0.441, 0.94, 0.414, steel)
    rails.rod([x, 0, -0.66], [x, 2, 0], 0.062, black)
    lights.box(x, y * 0.5, 0.177, 0.116, y, 0.048, tint)
    for (let j = 0; j < 3; j++) {
      lights.box(x, 0.25 + j * 0.227, 0.21, 0.441, 0.098, 0.033, tint)
      for (const sign of [-1, 1])
        lights.box(
          x - side * 0.379,
          1.14 + j * 0.753 + sign * 0.156,
          0.198,
          0.505,
          0.107,
          0.07,
          tint,
          0,
          0,
          side * sign * 0.66,
        )
    }
    glow(root, [x, y - 0.139, 0.137], tint, 2.87, 0.89)
    glow(root, [x, 0.43, 0.196], tint, 2.18, 0.65)
    glow(root, [x, 2.1, 0.18], tint, 2.2, 0.7, 5.1)
  }
  rails.box(0, y, 0, dx * 2 + 0.44, 0.239, 0.477, black)
  lights.box(0, y - 0.091, 0.248, dx * 2 + 0.41, 0.094, 0.019, tint)
  lights.box(0, 0.043, 0, dx * 2, 0.018, 0.164, tint)
  if (finish) {
    for (const x of [-5.95, 5.95])
      for (let j = 0; j < 3; j++)
        for (let i = -6; i <= 6; i++) {
          lights.box(
            x + i * 0.454,
            5.77 + (j - 1) * 0.452,
            0.239,
            0.455,
            0.453,
            0.04,
            (i + j) % 2 ? 0xffeece : black,
          )
          lights.box(
            x * 0.726 + i * 0.654,
            0.04,
            (j - 1) * 0.65,
            0.655,
            0.019,
            0.651,
            (i + j) % 2 ? 0xffeece : black,
          )
        }
  } else {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++)
        lights.box(0.98 * s, 0.031, 1.872 + i * 1.665, 1.968, 0.022, 0.194, tint, 0, -s * 0.339)
    }
  }
  const sign = paint(512, 106, (c) => {
    c.fillStyle = finish ? '#ffb635' : '#08251f'
    c.fillRect(0, 0, 512, 106)
    c.fillStyle = finish ? '#0c1420' : '#67ffad'
    c.font = 'italic 900 86px "Barlow Condensed",sans-serif'
    c.textAlign = 'center'
    c.fillText(finish ? 'FINISH' : '+  PIT  +', 256, 82, 480)
    c.strokeStyle = c.fillStyle
    c.lineWidth = 5
    c.strokeRect(3, 3, 506, 100)
  })
  panel(root, sign, 0, y, 0.271, finish ? 6.5 : 3.466, finish ? 1.392 : 0.722)
  rails.mesh(root, metal)
  lights.mesh(root, neon, false, false)
  spill(root, tint, dx * 3, 7, 0.018)
  return root
}
function radioZone() {
  const root = new T.Group(),
    equipment = new T.Group(),
    pad = new T.Group()
  root.add(equipment, pad)
  const frame = new Shapes(),
    lights = new Shapes(),
    ring = new Shapes()
  for (let i = 0; i < 64; i++) {
    const a = (i * TAU) / 64,
      b = a + TAU / 64
    for (const r of [signalRadius, signalRadius - 0.103]) {
      if (i % 4 === 0 && r < signalRadius) continue
      ring.rod(
        [r * Math.sin(a), 0.053, r * Math.cos(a)],
        [r * Math.sin(b), 0.053, r * Math.cos(b)],
        r === signalRadius ? 0.043 : 0.019,
        blue,
      )
    }
    if (i % 4 === 0) ring.at(0, 0, 0, a, () => ring.box(0, 0.047, 2.411, 0.048, 0.011, 0.169, white))
  }
  ring.mesh(root, neon, false, false)
  const fill = spill(root, blue, 8.72, 8.72, 0.028)
  const beam = new T.Mesh(
    new T.CylinderGeometry(0.071, 0.161, 16, 12, 1, true),
    new T.MeshBasicMaterial({
      color: blue,
      transparent: true,
      opacity: 0.41,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  beam.position.set(0, 9.92, 0)
  equipment.add(beam)
  for (let i = 0; i < 3; i++)
    frame.at(0, 0, 0, (i * TAU) / 3, () => {
      frame.rod([0, 0.014, 0.564], [0, 1.171, 0], 0.042, black)
      frame.rod([0, 0.012, 0.568], [0, 0.285, 0.433], 0.056, 0xff9715)
      frame.rod([0, 0.42, 0.338], [0, 0.47, 0], 0.017, steel)
    })
  frame.rod([0, 0.467, 0], [0, 1.93, 0], 0.073, steel)
  frame.rod([0, 1.17, 0], [0, 1.62, 0], 0.122, black)
  frame.shell(0, 1.039, 0.117, 0.434, 0.27, 0.338, 0.047, black)
  lights.box(0, 1.067, 0.289, 0.344, 0.087, 0.013, blue)
  frame.rod([0, 1.71, 0], [0, 1.846, 0], 0.176, black)
  lights.rod([0, 1.846, 0], [0, 2.085, 0], 0.131, blue)
  frame.rod([0, 2.085, 0], [0, 2.142, 0], 0.149, black)
  lights.oval(0, 2.195, 0, 0.114, 0.09, 0.114, white)
  for (const k of [-1, 1]) {
    frame.rod([0, 1.194, 0], [0.271 * k, 2.24, 0], 0.014, black)
    lights.oval(0.271 * k, 2.24, 0, 0.022, 0.042, 0.022, blue)
  }
  glow(equipment, [0, 1.99, 0], blue, 3, 0.81)
  frame.mesh(equipment, metal)
  lights.mesh(equipment, neon, false, false)
  // Only a light marker spans the centre of the capture area.
  const beacon = new T.Group(),
    arrows = new Shapes()
  root.add(beacon)
  for (const k of [-1, 1]) {
    arrows.box(0.231 * k, 0.157, 0, 0.604, 0.124, 0.117, blue, 0, 0, 0.614 * k)
    arrows.box(0.231 * k, 0.461, 0, 0.604, 0.105, 0.117, white, 0, 0, 0.614 * k)
  }
  arrows.mesh(beacon, neon, false, false)
  const helipad = new Shapes()
  for (const k of [-1, 1]) helipad.box(k * 0.931, 0.049, 0, 0.408, 0.024, 3.11, white)
  helipad.box(0, 0.049, 0, 2.09, 0.025, 0.381, white)
  helipad.mesh(pad, neon, false, false)
  const arc = new T.Mesh(
    new T.RingGeometry(2.702, 2.88, 96),
    new T.MeshBasicMaterial({ color: 0xffffc9, side: T.DoubleSide }),
  )
  arc.position.y = 0.067
  arc.rotation.x = -Math.PI / 2
  root.add(arc)
  const towerLocations: XYZ[] = [
    [2.18, 0, 0],
    [-0.95, 0, -1.628],
    [1.983, 0, 0.61],
  ]
  return {
    root,
    draw: (m: Challenge, eye: Pt, t: number) => {
      const site = m.signal!
      root.position.set(site.x, 0, site.z)
      pad.visible = m.stage >= 3
      equipment.visible = !pad.visible
      if (equipment.visible) equipment.position.set(...towerLocations[m.stage])
      beam.visible = m.stage !== 1
      beacon.position.y = (m.stage === 1 ? 2.55 : 3.04) + Math.sin(t * 3.37) * 0.092
      beacon.visible = !pad.visible && !m.inside
      beacon.rotation.y = Math.atan2(eye.x - site.x, eye.z - site.z)
      arc.geometry.setDrawRange(0, 6 * Math.round(m.progress * 96))
      fill.material.opacity = (m.inside ? 0.67 : 0.38) + 0.085 * Math.sin(5 * t)
    },
  }
}
export class ChallengeView {
  private zone?: ReturnType<typeof radioZone>
  private heli?: ReturnType<typeof rescue>
  private gantries: T.Group[] = []
  private finish?: T.Group
  constructor(private parent: T.Group) {}
  draw(m: Challenge | undefined, eye: Pt, t: number) {
    if (this.zone) this.zone.root.visible = false
    if (this.heli) this.heli.root.visible = false
    if (this.finish) this.finish.visible = false
    for (const gate of this.gantries) gate.visible = false
    if (!m) return
    if (m.signal) {
      if (!this.zone) {
        this.zone = radioZone()
        this.parent.add(this.zone.root)
      }
      this.zone.root.visible = true
      this.zone.draw(m, eye, t)
      if (m.stage >= 3) {
        if (!this.heli) {
          this.heli = rescue()
          this.parent.add(this.heli.root)
        }
        this.heli.root.visible = true
        this.heli.draw(m.signal, t, m.arrival(t))
      }
    }
    if (m.id !== 'rally') return
    const place = (root: T.Group, at: Pt) => {
      root.visible = true
      root.position.set(at.x, 0, at.z)
      root.rotation.y = Math.PI / 2 - Math.atan(slope(at.x))
    }
    let i = 0
    for (const at of m.gates) {
      if (at.collected || dist(eye, at) > 165) continue
      if (!this.gantries[i]) {
        const model = i ? this.gantries[0].clone() : gate(false)
        this.gantries.push(model)
        this.parent.add(model)
      }
      place(this.gantries[i++], at)
    }
    if (dist(m.finish, eye) < 165) {
      if (!this.finish) {
        this.finish = gate(true)
        this.parent.add(this.finish)
      }
      place(this.finish, m.finish)
    }
  }
}
