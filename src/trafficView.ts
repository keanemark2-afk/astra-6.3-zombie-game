import * as T from 'three'
import type { World } from './world'
import type { Car } from './driving'
import { glow, metal, neon, paint, panel, Shapes, spot } from './geometry'
import { dist, type Pt } from './math'
import { buildVehicle } from './motorpool'

const mint = 0x45ffde,
  gold = 0xffb12e,
  ink = 0x0d1628,
  white = 0xfff7de
const sides = [-1, 1]
const glowMat = new T.MeshBasicMaterial({
  transparent: true,
  blending: T.AdditiveBlending,
  map: spot(true),
  depthWrite: false,
  color: 0xffdfaa,
  opacity: 0.22,
})
const lightPool = new T.PlaneGeometry(4.35, 12)
function driver(parent: T.Object3D, c: Car) {
  const group = new T.Group()
  parent.add(group)
  const render = buildVehicle(group, c, c.paintSeed ?? 0)
  const lamps = new T.Group()
  group.add(lamps)
  const strobes =
    c.kind === 'patrol'
      ? sides.map((side) => {
          const color = side < 0 ? 0xff182c : 0x268aff
          const lamp = glow(lamps, [side * 0.39, c.h + 0.18, 0], color, 3.9, 0.86, 1.94)
          const grille = glow(lamps, [side * 0.32, 0.71, -c.l - 0.145], color, 1.48, 0.85, 0.58)
          const pool = new T.Mesh(lightPool, glowMat.clone())
          pool.material.color.setHex(color)
          pool.scale.x = 1.67
          pool.rotation.x = -Math.PI / 2
          pool.position.set(side * 2, 0.079, 0)
          lamps.add(pool)
          return { lamp, grille, pool }
        })
      : []
  const wash = new T.Mesh(lightPool, glowMat)
  wash.rotation.x = -Math.PI / 2
  wash.position.set(0, 0.058, -c.l - 3.66)
  lamps.add(wash)
  for (const side of sides)
    glow(lamps, [side * c.w * 0.67, Math.min(c.h * 0.47, 0.79), -c.l - 0.026], 0xffedbc, 2.61, 0.57, 0.69)
  return {
    group,
    source: c,
    render(car: Car, flash: number) {
      this.source = car
      group.visible = true
      render(car)
      lamps.visible = !car.recoil?.flight
      lamps.position.set(car.x, 0, car.z)
      lamps.rotation.y = car.yaw
      for (const [i, s] of strobes.entries()) {
        const intensity = i === flash ? 1 : 0.05
        s.lamp.material.opacity = intensity
        s.grille.material.opacity = intensity
        s.pool.material.opacity = intensity * 0.47
      }
    },
  }
}

function arch(finish: boolean) {
  const root = new T.Group(),
    s = new Shapes(),
    lit = new Shapes()
  const edge = finish ? 9.15 : 2.72,
    c = finish ? gold : mint,
    h = finish ? 5.6 : 4.09
  for (const k of sides) {
    const x = k * (edge + 0.12)
    s.box(x, h * 0.5, 0, 0.31, h, 0.36, ink)
    lit.box(x, h * 0.5, 0.202, 0.199, h, 0.055, c)
    for (let j = 0; j < 5; j++) lit.box(x, 1.2 + 0.39 * j, 0.268, 0.28, 0.098, 0.025, white, 0, 0, -k * 0.42)
    for (const i of sides)
      lit.box(k * (edge + 0.61), 2.19 + i * 0.249, 0, 0.11, 0.639, 0.19, c, 0, 0, -i * k * 0.7)
    glow(root, [x, 1.25, 0.25], c, 1.58, 0.68, 5)
    glow(root, [x, h, 0.25], c, 2.1, 0.74)
  }
  s.box(0, h, 0, 2 * edge + 0.53, 0.76, 0.36, ink)
  lit.box(0, h - 0.346, 0.179, edge * 2, 0.078, 0.095, c)
  lit.box(0, 0.064, 0, edge * 2, 0.022, 0.225, c)
  if (finish) {
    for (let i = -18; i < 18; i++)
      for (let j = -1; j < 2; j++)
        lit.box((i + 0.5) * 0.5, 0.069, j * 0.5, 0.5, 0.024, 0.5, (i + j) % 2 ? white : ink)
    for (const k of sides)
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 10; i++)
          if ((i + j) % 2) lit.box(k * (6 + i * 0.286), h + 0.233 * (j - 1), 0.22, 0.286, 0.23, 0.085, white)
  } else {
    for (const k of sides)
      for (let j = 0; j < 3; j++)
        lit.box(0.44 * k, 0.063, 2.9 * j + 2, 0.995, 0.027, 0.218, j === 1 ? white : c, 0, -k * 0.55)
  }
  s.mesh(root, metal, false)
  lit.mesh(root, neon, false, false)
  const banner = paint(640, 112, (ctx) => {
    ctx.fillStyle = '#0d1628'
    ctx.fillRect(0, 0, 640, 112)
    ctx.fillStyle = finish ? '#ffcb6e' : '#65ffdf'
    ctx.font = 'italic 900 96px "Barlow Condensed",sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(finish ? 'F I N I S H' : '+ BOOST', 310, 88, 570)
  })
  panel(root, banner, 0, h + 0.04, 0.205, finish ? 6 : 3.8, finish ? 1.05 : 0.66)
  return root
}
function marker() {
  const root = new T.Group(),
    lit = new Shapes()
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24
    lit.box(5.91 * Math.sin(a), 0.061, 5.91 * Math.cos(a), 0.69, 0.052, 0.171, i % 3 ? gold : white, 0, a)
    if (i % 4 === 0) lit.box(5.91 * Math.sin(a), 0.407, 5.91 * Math.cos(a), 0.08, 0.778, 0.08, gold)
  }
  lit.mesh(root, neon, false, false)
  const arrow = new T.Group(),
    symbol = new Shapes()
  for (const k of sides)
    for (let i = 0; i < 2; i++)
      symbol.box(k * 0.46, i * 0.748, 0, 0.232, 1.29, 0.2, i ? white : gold, 0, 0, -k * 0.87)
  symbol.mesh(arrow, neon, false, false)
  glow(arrow, [0, 0.32, 0], gold, 5, 0.56)
  root.add(arrow)
  return { root, arrow }
}

// Instances are borrowed for a single frame. Never allocate an entire
// county's worth of detailed vehicle geometry when only a few are visible.
export class TrafficView {
  private pool = new Map<string, ReturnType<typeof driver>[]>()
  private boost?: T.Group
  private finish?: T.Group
  private delivery?: ReturnType<typeof marker>
  private rivals: T.Group[] = []
  constructor(private parent: T.Group) {}
  private car(c: Car, eye: Pt, rival = -1, flash = -1) {
    if (dist(eye, c) > 133) return
    const key = c.kind
    let slots = this.pool.get(key)
    if (!slots) this.pool.set(key, (slots = []))
    let slot = slots.find((s) => s.source === c && !s.group.visible) ?? slots.find((s) => !s.group.visible)
    if (!slot) slots.push((slot = driver(this.parent, c)))
    slot.render(c, flash)
    if (rival < 0) return
    let mark = this.rivals[rival]
    if (!mark) {
      mark = this.rivals[rival] = new T.Group()
      const s = new Shapes()
      for (const sign of sides)
        s.box(0.155 * sign, 0, 0, 0.089, 0.42, 0.084, rival ? 0xff43a1 : gold, 0, 0, -sign * 0.975)
      s.mesh(mark, neon, false, false)
      this.parent.add(mark)
    }
    mark.visible = true
    mark.position.set(c.x, c.h + 0.64, c.z)
    mark.rotation.y = c.yaw
  }
  draw(w: World | undefined, eye: Pt, t: number) {
    for (const slots of this.pool.values()) for (const v of slots) v.group.visible = false
    for (const mark of this.rivals) if (mark) mark.visible = false
    if (this.boost) this.boost.visible = false
    if (this.finish) this.finish.visible = false
    if (this.delivery) this.delivery.root.visible = false
    if (!w) return
    for (const c of w.traffic.nearby) this.car(c, eye)
    for (const unit of w.police.units) {
      const flash = Math.floor(t * 4.5 + unit.id) % 2
      this.car(unit.car, eye, -1, w.police.level ? flash : -1)
    }
    const j = w.job
    if (j?.kind === 'race') {
      j.rivals.forEach(({ car }, i) => this.car(car, eye, i))
      for (const finish of [false, true]) {
        if (!finish && j.next === j.gates.length) continue
        const { d, offset } = finish ? { d: j.course.length, offset: 0 } : j.target
        const p = j.position(w.index, offset, d)
        if (dist(eye, p) > 185) continue
        const root = finish ? (this.finish ??= arch(true)) : (this.boost ??= arch(false))
        if (!root.parent) this.parent.add(root)
        root.visible = true
        root.position.set(p.x, 0, p.z)
        root.rotation.y = p.yaw
      }
    }
    if (j?.kind === 'delivery' && j.region === w.index && dist(eye, j.target) < 142) {
      const { root, arrow } = (this.delivery ??= marker())
      if (!root.parent) this.parent.add(root)
      root.position.set(j.target.x, 0, j.target.z)
      root.visible = true
      arrow.position.y = 3.46 + Math.sin(t * 3) * 0.26
      arrow.rotation.y = Math.atan2(eye.x - j.target.x, eye.z - j.target.z)
    }
  }
}
