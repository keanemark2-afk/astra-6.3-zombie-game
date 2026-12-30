import * as T from 'three'
import { glow, metal, neon, Shapes } from './geometry'
import type { Car } from './driving'

const black = 0x111924,
  frame = 0x3c4957,
  steel = 0x8b9baa,
  brass = 0xe9a23f
const post = new Shapes(),
  cradle = new Shapes(),
  barrels = new Shapes(),
  light = new Shapes(),
  flash = new Shapes()
post.rod([0, -0.041, 0], [0, 0.089, 0], 0.293, black, 0.267, 20)
post.rod([0, 0.081, 0], [0, 0.115, 0], 0.26, brass, 0.26, 20)
post.rod([0, 0.11, 0], [0, 1, 0], 0.153, frame, 0.141, 14)
cradle.shell(0, -0.12, 0.056, 0.508, 0.162, 0.454, 0.041, black)
for (const k of [-1, 1]) {
  cradle.shell(k * 0.227, -0.008, 0, 0.069, 0.236, 0.287, 0.026, frame)
  cradle.rod([k * 0.246, 0, 0], [k * 0.292, 0, 0], 0.082, steel, 0.075, 12)
  barrels.rod([k * 0.102, 0, -0.21], [k * 0.102, 0, -1.134], 0.039, black, 0.042, 12)
  barrels.rod([k * 0.102, 0, -0.842], [k * 0.102, 0, -1.153], 0.057, frame, 0.063, 12)
  barrels.rod([k * 0.102, 0, -1.146], [k * 0.102, 0, -1.181], 0.061, brass, 0.061, 12)
  barrels.rod([k * 0.102, 0, -1.181], [k * 0.102, 0, -1.191], 0.047, black, 0.047, 12)
  for (let j = 0; j < 5; j++) {
    const z = -0.324 - j * 0.062
    barrels.rod([k * 0.102, 0, z], [k * 0.102, 0, z - 0.04], 0.063, steel, 0.063, 10)
  }
  light.box(k * 0.093, 0.044, 0.343, 0.081, 0.032, 0.021, 0xff6625)
  flash.rod([k * 0.102, 0, -1.19], [k * 0.102, 0, -1.546], 0.089, 0xffca52, 0.001)
}
barrels.shell(0, 0, 0.016, 0.371, 0.258, 0.649, 0.058, frame)
barrels.box(0, 0.128, 0.034, 0.31, 0.038, 0.527, black)
barrels.shell(-0.034, 0.199, -0.031, 0.147, 0.124, 0.19, 0.042, black)
light.rod([-0.034, 0.201, -0.124], [-0.034, 0.201, -0.132], 0.045, 0x6efaff)
for (let j = 0; j < 6; j++) barrels.box(0, -0.011 + j * 0.009, 0.081 + j * 0.039, 0.404, 0.103, 0.023, black)

const foot = post.geometry(),
  head = cradle.geometry(),
  gun = barrels.geometry(),
  led = light.geometry(),
  plume = flash.geometry()
function pod(index: number) {
  const s = new Shapes()
  for (const k of [-1, 1]) {
    const x = k * 0.209
    if (index === 1) {
      s.shell(x, 0, 0, 0.4, 0.41, 1.36, 0.05, 0x445063)
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const u = x + 0.093 * a,
            y = b * 0.093
          s.rod([u, y, -0.65], [u, y, -0.72], 0.086, black, 0.081, 12)
          s.rod([u, y, -0.705], [u, y, -0.84], 0.062, 0xef5728, 0.01, 12)
          s.rod([u, y, 0.676], [u, y, 0.698], 0.08, black, 0.064, 12)
        }
      s.box(x, 0.207, -0.366, 0.31, 0.017, 0.123, brass)
    } else if (index === 2) {
      s.rod([x, -0.032, 0.42], [x, -0.032, -0.46], 0.16, 0xc93620, 0.16, 14)
      for (const z of [-0.36, 0.25]) s.rod([x, -0.032, z], [x, -0.032, z + 0.077], 0.166, black, 0.166, 14)
      s.rod([x, 0, 0.41], [x, 0, 0.49], 0.107, brass, 0.072, 10)
    } else {
      s.shell(x, 0, 0.08, 0.31, 0.24, 0.72, 0.04, 0x69402a)
      for (let j = 0; j < 2; j++) {
        s.rod([x, j * 0.115, -0.15], [x, j * 0.115, -1.12], 0.066, steel, 0.069)
        s.rod([x, j * 0.115, -1.08], [x, j * 0.115, -1.17], 0.072, black, 0.074)
      }
      for (let j = 0; j < 5; j++)
        s.rod([x + k * 0.153, -0.06, j * 0.074], [x + k * 0.153, 0.08, j * 0.074], 0.032, 0xda3223)
    }
  }
  if (index === 2) {
    s.rod([0, 0, 0.45], [0, 0, -0.99], 0.113, frame, 0.077, 12)
    s.rod([0, 0, -0.83], [0, 0, -1.18], 0.088, brass, 0.148, 12)
  }
  return s.geometry()
}
const kits = [gun, pod(1), pod(2), pod(3)]
export function mountSentry(body: T.Group, car: Car) {
  const rig = new T.Group(),
    swivel = new T.Group(),
    weapon = new T.Group()
  const base = new T.Mesh(foot, metal),
    twin = new T.Mesh(gun, metal),
    flaring = new T.Mesh(plume, neon)
  const halo = glow(weapon, [0, 0, -1.23], 0xffb632, 1.39, 0.84)
  rig.position.y = car.h
  base.scale.y = swivel.position.y = car.mountHeight - car.h
  rig.add(base, swivel)
  swivel.add(new T.Mesh(head, metal), weapon)
  weapon.add(twin, new T.Mesh(led, neon), flaring)
  twin.castShadow = true
  // Fold the two inactive barrels beside the rotating cradle. Geometry is
  // shared by cars, including the mirrored models in the workshop.
  const folded = [-1, 1].map((side) => {
    const pack = new T.Group()
    pack.position.set(side * 0.58, 0.115, 0.06)
    const spare = new T.Mesh(gun, metal)
    spare.castShadow = true
    spare.scale.setScalar(0.63)
    const bracket = new Shapes()
    bracket.box(-side * 0.27, -0.096, 0, 0.65, 0.072, 0.28, frame)
    bracket.shell(0, -0.045, 0, 0.39, 0.092, 0.53, 0.025, black)
    bracket.box(0, -0.024, 0.273, 0.25, 0.042, 0.022, brass)
    bracket.mesh(pack, metal)
    pack.add(spare)
    rig.add(pack)
    return { pack, spare }
  })
  body.add(rig)
  return (c: Car) => {
    rig.visible = c.armed
    if (!c.armed) return
    twin.geometry = kits[c.tune.mount]
    let n = 0
    for (let i = 1; i < kits.length; i++) {
      if (i === c.tune.mount || !(c.tune.fitted & (1 << (i - 1)))) continue
      folded[n].pack.visible = true
      folded[n++].spare.geometry = kits[i]
    }
    for (; n < folded.length; n++) folded[n].pack.visible = false
    weapon.scale.setScalar(c.tune.fitted && c.tune.fitted & (c.tune.fitted - 1) ? 0.88 : 1)
    const t = c.turret
    swivel.rotation.y = t.yaw
    weapon.rotation.x = t.pitch
    weapon.position.z = t.flash * 1.17
    flaring.visible = halo.visible = t.flash > 0 && (c.occupied || c.driver)
  }
}
