import { runningFoot } from './steps'
import * as T from 'three'
import type { Game } from './game'
import { metal, neon, matte, Shapes, spot, panel, paint } from './geometry'
import { rackModel } from './arms'
import { weapon } from './handtools'
import { clamp } from './math'

const boot = 0x151925,
  ink = 0x202c3d,
  pads = 0x374657,
  cloth = 0x37465b,
  orange = 0xd44727,
  ivory = 0xffe4bd,
  brass = 0xee9235
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const down = vec(0, -1, 0)
function glove() {
  const s = new Shapes()
  s.oval(0, 0, 0, 0.085, 0.085, 0.105, boot)
  s.shell(0, 0.037, -0.014, 0.148, 0.08, 0.154, 0.024, pads)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.034
    s.oval(x, 0.009, -0.078, 0.022, 0.046, 0.037, 0x372c2d)
    s.box(x, 0.061, -0.061, 0.029, 0.032, 0.037, i === 0 ? orange : ink)
  }
  s.box(0, 0.08, 0.013, 0.096, 0.008, 0.018, orange)
  return new T.Mesh(s.geometry(), matte)
}
function shoe() {
  const s = new Shapes()
  s.shell(0, -0.039, -0.058, 0.173, 0.146, 0.316, 0.039, boot)
  s.box(0, -0.11, -0.06, 0.177, 0.041, 0.322, 0x10121a)
  for (let i = 0; i < 5; i++) {
    s.box(0, -0.133, -0.188 + i * 0.058, 0.168, 0.008, 0.031, 0x2a2528)
    s.box(0, 0.041, -0.145 + i * 0.03, 0.108, 0.015, 0.016, 0x6e5d4c)
  }
  s.box(0, 0.038, 0.069, 0.112, 0.065, 0.03, orange)
  return new T.Mesh(s.geometry(), matte)
}
function segment(leg: boolean, lower: boolean) {
  const s = new Shapes(),
    r = leg ? 0.106 : 0.089
  s.rod([0, 0, 0], [0, -0.98, 0], r, leg ? cloth : lower ? ink : orange, r * 0.78, 13)
  s.rod([0, -0.06, 0], [0, -0.19, 0], r * 1.04, leg ? ink : ivory, r * 1.04)
  s.rod([0, -0.76, 0], [0, -0.96, 0], r * 0.9, lower ? boot : pads)
  if (lower) {
    s.rod([0, -0.58, 0], [0, -0.64, 0], r * 0.97, leg ? ink : brass)
    s.shell(0, -0.29, -r * 0.69, r * 1.35, 0.43, 0.063, 0.03, pads)
  } else if (leg) s.shell(0, -0.49, 0.071, 0.16, 0.41, 0.085, 0.028, ink)
  return new T.Mesh(s.geometry(), matte)
}
function limb(root: T.Object3D, leg: boolean) {
  const length = leg ? 0.425 : 0.325
  const a = segment(leg, false),
    b = segment(leg, true),
    end = leg ? shoe() : glove()
  const hub = new T.Mesh(
    new T.SphereGeometry(leg ? 0.1 : 0.082, 10, 8),
    new T.MeshStandardMaterial({ color: leg ? ink : boot }),
  )
  const cap = new T.Mesh(hub.geometry, hub.material)
  for (const m of [a, b, hub, end, cap]) {
    m.castShadow = true
    root.add(m)
  }
  const line = (m: T.Mesh, from: T.Vector3, to: T.Vector3) => {
    m.position.copy(from)
    const d = to.clone().sub(from)
    m.scale.y = d.length()
    m.quaternion.setFromUnitVectors(down, d.normalize())
  }
  return (start: T.Vector3, goal: T.Vector3, bend: T.Vector3, angle = 0) => {
    // Two bones of equal length. Project the knee or elbow pole onto
    // the plane normal to the hip-to-ankle or shoulder-to-wrist vector.
    const dir = goal.clone().sub(start),
      reach = Math.min(length * 1.998, dir.length())
    dir.normalize()
    bend.addScaledVector(dir, -bend.dot(dir)).normalize()
    const joint = start
      .clone()
      .addScaledVector(dir, reach * 0.5)
      .addScaledVector(bend, Math.sqrt(Math.max(0, length ** 2 - (reach * 0.5) ** 2)))
    end.position.copy(start).addScaledVector(dir, reach)
    hub.position.copy(joint)
    cap.position.copy(start)
    line(a, start, joint)
    line(b, joint, end.position)
    end.rotation.x = angle
    return end.position
  }
}
export class Survivor {
  root = new T.Group()
  private chest = new T.Group()
  private head = new T.Group()
  private equipment = new T.Group()
  private models = new Map<string, T.Group>()
  private arms = [limb(this.chest, false), limb(this.chest, false)]
  private legs = [limb(this.root, true), limb(this.root, true)]
  constructor(scene: T.Group) {
    scene.add(this.root)
    this.root.add(this.chest)
    this.chest.add(this.head, this.equipment)
    const s = new Shapes(),
      h = new Shapes(),
      e = new Shapes()
    s.oval(0, 0.048, 0, 0.24, 0.147, 0.164, ink)
    s.rod([0, 0.1, 0], [0, 0.52, 0], 0.187, orange, 0.242, 14)
    s.shell(0, 0.343, 0, 0.45, 0.4, 0.354, 0.065, ink)
    s.shell(0, 0.34, 0.17, 0.36, 0.378, 0.17, 0.044, boot)
    s.shell(0, 0.327, 0.216, 0.304, 0.312, 0.112, 0.028, cloth)
    s.box(0, 0.167, 0.244, 0.265, 0.048, 0.045, orange)
    s.rod([0, 0.085, 0], [0, 0.175, 0], 0.227, boot, 0.22, 16)
    s.rod([0, 0.514, 0], [0, 0.609, 0], 0.195, orange, 0.165, 16)
    s.rod([0, 0.584, 0], [0, 0.69, 0], 0.099, boot)
    for (const side of [-1, 1]) {
      s.oval(0.209 * side, 0.488, 0, 0.117, 0.093, 0.139, orange)
      s.box(0.178 * side, 0.4, 0.194, 0.042, 0.34, 0.076, pads, 0, 0, -side * 0.13)
      s.shell(0.221 * side, 0.126, 0.03, 0.096, 0.146, 0.144, 0.022, pads)
      s.box(0.219 * side, 0.157, 0.094, 0.071, 0.021, 0.039, brass)
      for (let j = 0; j < 3; j++) s.box(0.159 * side, 0.318 + 0.063 * j, -0.159, 0.102, 0.037, 0.079, 0x695544)
      e.box(side * 0.192, 0.399, 0.233, 0.014, 0.111, 0.013, 0x75fbdb)
    }
    s.rod([-0.176, 0.476, 0.213], [-0.22, 0.801, 0.216], 0.008, boot)
    s.mesh(this.chest, matte)
    e.mesh(this.chest, neon)
    const decal = paint(256, 196, (c) => {
      c.fillStyle = '#111d29'
      c.fillRect(0, 0, 256, 196)
      c.fillStyle = '#ff6134'
      c.fillRect(0, 0, 256, 19)
      c.fillStyle = '#ffe3b8'
      c.font = 'italic 900 128px "Barlow Condensed",sans-serif'
      c.textAlign = 'center'
      c.fillText('09', 128, 135)
      c.font = 'bold 26px "IBM Plex Mono",monospace'
      c.fillText('RESCUE', 128, 172)
    })
    panel(this.chest, decal, 0, 0.34, 0.275, 0.238, 0.182)
    h.oval(0, 0, 0, 0.157, 0.186, 0.159, boot)
    h.oval(0, 0.056, 0.004, 0.17, 0.151, 0.173, ink)
    h.oval(0, 0.139, 0.012, 0.051, 0.075, 0.158, orange)
    h.oval(0, 0.024, -0.068, 0.161, 0.11, 0.139, 0x143d4e)
    h.box(0, 0.058, -0.201, 0.113, 0.018, 0.009, 0x72dbc6)
    for (const side of [-1, 1]) {
      h.oval(0.154 * side, -0.011, 0, 0.035, 0.081, 0.071, pads)
      h.box(0.181 * side, -0.008, 0.01, 0.014, 0.044, 0.06, brass)
    }
    h.shell(0, 0, 0.146, 0.14, 0.049, 0.045, 0.017, orange)
    h.mesh(this.head, metal)
    this.head.position.set(0, 0.728, -0.031)
    const shadow = new T.Mesh(
      new T.PlaneGeometry(1.38, 1.14),
      new T.MeshBasicMaterial({
        map: spot(true),
        color: 0x080912,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.021
    this.root.add(shadow)
  }
  pose(g: Game) {
    const p = g.player,
      b = g.brawl,
      ext = b.extend,
      m = p.move,
      leg = b.kicking ? ext : 0
    const phase = p.bob,
      run = p.run
    this.root.position.set(p.x, p.y, p.z)
    this.root.rotation.y = p.yaw
    const lean = Math.sin(phase - 0.22) * m * (1 + 0.31 * run)
    this.chest.position.set(
      -leg * 0.059 + 0.025 * m * Math.cos(phase),
      0.865 + (0.022 + 0.026 * run) * Math.cos(phase * 2 - 0.56) * m - 0.048 * run - 0.055 * leg,
      0,
    )
    const left = b.move === 'jab' || b.move === 'hook'
    const sweep = b.move === 'roundhouse' || b.move === 'sweep'
    const spin = leg * (sweep ? 1.08 : 0.37)
    this.chest.rotation.set(
      -0.245 * run - 0.068 * m - 0.095 * p.grade + 0.21 * leg,
      -(0.086 + 0.046 * run) * lean + (left ? -1 : 1) * (ext - leg) * 0.54 + spin,
      0.041 * lean + 0.165 * leg - 0.14 * p.bank,
      'YXZ',
    )
    this.head.rotation.set(p.pitch * 0.74 + 0.19 * run, -this.chest.rotation.y * 0.82, 0)
    const pace = vec(p.vx, 0, p.vz)
      .applyAxisAngle(vec(0, 1, 0), -p.yaw)
      .normalize()
    const aim = p.pitch * 0.83,
      hold = g.fighting,
      reload = Math.sin((g.reloadLeft / g.reloadTime) * Math.PI)
    const key = g.melee?.kind ?? g.gun.id
    this.equipment.visible = !hold
    if (!hold && !this.models.has(key)) {
      const model = g.melee ? weapon(key === 'axe') : rackModel(g.gun.id)
      this.models.set(key, model)
      this.equipment.add(model)
    }
    for (const [name, model] of this.models) model.visible = name === key
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1,
        f = side * lean
      const stride = runningFoot(phase, side, m, run, p.grade)
      const foot = vec((0.131 - 0.038 * run) * side, stride.height, 0).addScaledVector(pace, stride.forward)
      if (i && b.kicking && b.phase) {
        foot.lerp(
          vec(sweep ? 0.79 * Math.sin((0.43 - b.phase) * 5) : 0.128, b.move === 'sweep' ? 0.6 : 1.16, -0.819),
          leg,
        )
        foot.y += 0.24 * Math.sin(b.phase * Math.PI) ** 2
      }
      this.legs[i](
        vec(0.119 * side, this.chest.position.y + 0.03, 0),
        foot,
        vec(0.12 * side, 0, -1),
        (i ? leg * 1.33 : 0) + stride.tilt * pace.z,
      )
      let hand = vec(0.115 * side, 0.5, -0.291)
      if (hold) {
        hand.y += 0.071 + f * 0.035
        if (!b.kicking && left === (i === 0))
          hand.lerp(vec(0.229 * side, 0.556 + (b.move === 'uppercut' ? 0.15 : 0), -0.674), ext)
      } else if (g.melee) {
        const swing = Math.sin(Math.PI * g.swing)
        hand = i
          ? vec(0.251 - 0.48 * swing, 0.38 + 0.12 * swing, -0.301 - 0.24 * swing)
          : vec(-0.235, 0.22, -0.204 + f * 0.08)
      } else {
        const depth = i ? 0.374 : 0.592
        hand = vec(
          i ? 0.146 : 0.064,
          0.456 + depth * Math.sin(aim) - reload * 0.19,
          -depth * Math.cos(aim) + p.kick * 0.052,
        )
      }
      if (!ext && !reload) {
        if (hold || g.melee) {
          if (!g.melee || !g.swing) hand.lerp(vec(side * 0.244, 0.29 - f * 0.125, -0.256 + f * 0.246), run)
        } else {
          hand.y -= run * (i ? 0.073 : 0.132)
          hand.x += run * (i ? 0.048 : -0.133)
          hand.z += run * (i ? 0.079 : 0.125)
        }
      }
      const at = this.arms[i](vec(0.231 * side, 0.485, 0), hand, vec(side * 0.36, -1, 0.233), aim)
      if (i) {
        this.equipment.position.copy(at)
        if (g.melee)
          this.equipment.rotation.set(-0.39 - 1.15 * Math.sin(g.swing * Math.PI), 0, -0.33 + g.swing * 1.22)
        else {
          this.equipment.position.y += 0.093
          this.equipment.rotation.set(
            aim + p.kick * 0.073 - 0.16 * run,
            -0.012 + 0.57 * run,
            -reload * 0.56 - 0.17 * run,
          )
        }
      }
    }
    return this.equipment.localToWorld(vec(0, 0.023, -0.42))
  }
}
export function fistView(scene: T.Scene) {
  const root = new T.Group(),
    hands = [glove(), glove()],
    foot = shoe()
  root.add(...hands, foot)
  scene.add(root)
  const sleeves = hands.map(() => {
    const s = new Shapes()
    s.rod([0, 0, 0], [0, 0, 0.91], 0.056, ink, 0.114)
    s.rod([0, 0, 0.085], [0, 0, 0.122], 0.074, orange)
    return s.mesh(root, matte)
  })
  const shin = new Shapes()
  shin.rod([0, 0, 0], [0, 0, 1.4], 0.084, ink, 0.16)
  const leg = shin.mesh(root, matte)
  return (g: Game, aspect: number) => {
    root.visible = g.fighting && !g.vehicle
    if (!root.visible) return
    const b = g.brawl,
      ex = b.extend,
      kick = b.kicking ? ex : 0,
      side = b.move === 'jab' || b.move === 'hook' ? -1 : 1
    const scale = clamp(aspect, 0.55, 1.21)
    hands.forEach((hand, i) => {
      const k = i ? 1 : -1,
        f = k === side && !b.kicking ? ex : 0
      hand.position.set(
        k * (0.202 - 0.15 * f) * scale,
        -0.19 + 0.16 * f - 0.077 * kick + 0.012 * Math.sin(g.time * 3 + k),
        -0.42 - 0.34 * f,
      )
      hand.rotation.set(0, k * 0.23, k * (0.463 + f))
      sleeves[i].position.copy(hand.position)
      sleeves[i].rotation.set(0.58 + 0.19 * f, k * 0.43, 0)
    })
    foot.visible = leg.visible = kick > 0.16
    foot.position.set(0.18 - 0.09 * kick, -0.64 + 0.51 * kick, -0.56 - 0.47 * kick)
    foot.rotation.x = 1.15 * kick
    leg.position.copy(foot.position)
    leg.rotation.set(0.69, 0.277, 0)
  }
}
