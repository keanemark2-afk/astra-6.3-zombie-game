import * as T from 'three'
import { Shapes, glow, metal, neon, weather, type XYZ } from './geometry'
import type { Game } from './game'
import { clamp } from './math'

const grip = 0x16212b,
  steel = 0x8594a2,
  tape = 0xdad5b3,
  brass = 0xf5a73c
const finish = metal.clone()
weather(finish, 2.4, 0.45)
export function weapon(axe: boolean) {
  const tool = new T.Group(),
    s = new Shapes(),
    light = new Shapes()
  const section = (y: number, h: number, r: number, c: number, r2 = r) =>
    s.rod([0, y, 0], [0, y + h, 0], r, c, r2, 16)
  section(-0.17, 0.4, 0.023, grip)
  section(-0.175, 0.022, 0.033, steel)
  for (let j = 0; j < 16; j++) section(-0.15 + j * 0.023, 0.017, 0.024, j % 4 ? 0x2b333a : 0x49494a)
  section(0.12, 0.019, 0.025, brass)
  if (axe) {
    section(0.194, 0.55, 0.023, 0xeb732a, 0.034)
    section(0.533, 0.166, 0.035, grip)
    for (let j = 0; j < 5; j++) section(0.547 + j * 0.02, 0.009, 0.036, steel)
    const red = 0xdb291b
    // A flared cheek with a polished bevel on the cutting edge and a rear pick.
    const profile = [
      [-0.183, 0.573, 0.003],
      [-0.144, 0.598, 0.014],
      [-0.068, 0.644, 0.028],
      [0.045, 0.65, 0.039],
      [0.138, 0.704, 0.004],
    ]
    const spine = [
      [-0.196, 0.781, 0.003],
      [-0.155, 0.77, 0.014],
      [-0.068, 0.744, 0.028],
      [0.045, 0.735, 0.039],
      [0.138, 0.704, 0.004],
    ]
    const at = (a: number[], side: number): XYZ => [a[0], a[1], a[2] * side]
    for (let j = 0; j < 4; j++) {
      for (const side of [-1, 1])
        s.face(
          [at(profile[j], side), at(spine[j], side), at(spine[j + 1], side), at(profile[j + 1], side)],
          j === 0 ? 0xe6f2fa : j === 3 ? steel : red,
        )
      for (const row of [profile, spine])
        s.face(
          [at(row[j], 1), at(row[j + 1], 1), at(row[j + 1], -1), at(row[j], -1)],
          j === 0 ? steel : 0x8e231e,
        )
    }
    s.box(-0.189, 0.677, 0, 0.006, 0.209, 0.007, 0xf7fdff, 0, 0, 0.062)
    s.box(0, 0.69, 0, 0.07, 0.096, 0.085, 0xa43220)
    for (const x of [-0.018, 0.018]) s.rod([x, 0.69, -0.044], [x, 0.69, 0.046], 0.009, brass)
    light.box(-0.09, 0.712, 0.029, 0.048, 0.011, 0.004, 0xffbf57)
    for (let j = 0; j < 4; j++) section(0.281 + j * 0.025, 0.013, 0.03, 0x421c19)
  } else {
    section(0.184, 0.317, 0.024, 0xbf713d, 0.052)
    section(0.5, 0.268, 0.052, 0xd99550, 0.056)
    section(0.768, 0.021, 0.056, 0xa26a3e, 0.041)
    section(0.789, 0.007, 0.041, 0xc49666, 0.034)
    section(0.392, 0.018, 0.046, grip)
    section(0.412, 0.013, 0.048, tape)
    section(0.534, 0.053, 0.054, grip)
    section(0.593, 0.02, 0.055, grip)
    for (const y of [0.548, 0.575]) light.rod([0, y, 0], [0, y + 0.007, 0], 0.055, 0x48e7d9, 0.055, 16)
    for (let j = 0; j < 3; j++) {
      const y = 0.631 + j * 0.056
      section(y, 0.023, 0.058, steel)
      for (let i = 0; i < 6; i++)
        s.at(0, y + 0.01, 0, (i * Math.PI) / 3 + j * 0.55, () => {
          s.rod([0, 0, 0.054], [0, 0.023, 0.098], 0.009, steel, 0.001)
          s.rod([0, 0, 0.051], [0, 0.003, 0.064], 0.013, grip)
        })
    }
    for (let i = 0; i < 4; i++)
      s.box(-0.016 + i * 0.01, 0.487, 0.051, 0.004, 0.046, 0.004, 0x491e17, 0, 0, -0.12)
  }
  s.mesh(tool, finish, false, false)
  light.mesh(tool, neon, false, false)
  return tool
}

export function handTools(scene: T.Scene) {
  const root = new T.Group(),
    wrist = new T.Group(),
    glove = new Shapes(),
    arm = new Shapes()
  const bat = weapon(false),
    axe = weapon(true)
  const electric = glow(bat, [0, 0.64, 0.068], 0x29fcff, 0.42, 0.78)
  const flames = glow(axe, [-0.168, 0.67, 0.036], 0xff520c, 0.52, 0.8)
  const coil = new Shapes()
  for (let i = 0; i < 3; i++) {
    const y = 0.62 + i * 0.056
    coil.rod([0, y, 0], [0, y + 0.011, 0], 0.06, 0x8affff, 0.06, 16)
  }
  const edge = new Shapes()
  edge.rod([-0.183, 0.575, 0], [-0.196, 0.78, 0], 0.009, 0xffae45)
  const rings = coil.mesh(bat, neon, false, false),
    fire = edge.mesh(axe, neon, false, false)
  scene.add(root)
  root.add(wrist)
  wrist.add(bat, axe)
  glove.oval(0.034, -0.015, 0.027, 0.055, 0.077, 0.062, grip)
  for (let i = 0; i < 4; i++) {
    const y = 0.037 - i * 0.03
    glove.rod([0.052, y, -0.014], [-0.023, y, -0.027], 0.018, 0x644339, 0.015)
    glove.rod([-0.023, y, -0.027], [-0.033, y, 0.019], 0.016, 0x382e2b, 0.014)
    glove.oval(-0.029, y, 0.021, 0.021, 0.016, 0.019, 0x976941)
  }
  glove.rod([0.055, 0.015, 0.048], [-0.026, 0.041, 0.031], 0.023, 0x50362a)
  glove.mesh(wrist, finish, false, false)
  arm.rod([0, 0, 0], [0, 0, 1], 0.05, 0x243338, 0.092, 12)
  arm.rod([0, 0, 0], [0, 0, 0.21], 0.054, grip, 0.069, 12)
  for (let j = 0; j < 4; j++)
    arm.rod(
      [0, 0, 0.185 + j * 0.071],
      [0, 0, 0.24 + j * 0.071],
      0.073,
      j === 1 ? 0xae632d : 0x4a5050,
      0.075,
      10,
    )
  const sleeve = arm.mesh(root, finish, false, false)
  const elbow = new T.Vector3()
  return (g: Game, aspect: number, motion: boolean) => {
    root.visible = !!g.melee && !g.fighting
    if (!g.melee) return
    axe.visible = g.melee.kind === 'axe'
    bat.visible = !axe.visible
    rings.visible = electric.visible = fire.visible = flames.visible = g.charged
    electric.material.opacity = flames.material.opacity = motion ? 0.72 + 0.18 * Math.sin(g.time * 9) : 0.72
    const t = g.swing
    const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x, 0, 1))
    const wind = ease(t / 0.22) - ease((t - 0.22) / 0.16)
    const slash = ease((t - 0.22) / 0.32) - ease((t - 0.6) / 0.4)
    const extend = Math.sin(slash * Math.PI)
    const bob = motion ? g.player.move * Math.cos(g.player.bob * 2) * 0.016 : 0
    const power = g.heavy ? 1.37 : 1
    wrist.position.set(
      clamp(aspect * 0.209, 0.113, 0.302) + wind * 0.109 - 0.49 * slash,
      -0.206 + bob + wind * 0.157 * power - (0.39 * g.swapLeft) / 0.255 - 0.058 * slash + 0.063 * extend,
      -0.515 + wind * 0.09 - 0.211 * extend,
    )
    wrist.rotation.set(
      -0.71 + wind * 0.57 * power - extend * 0.59,
      -0.33 - 0.59 * slash,
      -0.245 - wind * 0.82 + slash * 1.67,
      'ZXY',
    )
    sleeve.position.copy(wrist.position)
    sleeve.position.x += 0.036
    sleeve.position.z += 0.047
    elbow.set(0.485, -0.464, -0.04)
    sleeve.scale.z = elbow.distanceTo(sleeve.position)
    sleeve.lookAt(elbow)
  }
}
