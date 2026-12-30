import { pingInterval } from './decoy'
import type { Car } from './driving'
import type { Crash } from './crash'
import { SOUTH } from './district'
import * as T from 'three'
import { X, Z } from './arena'
import { WEST } from './west'
import type { Game, GameEvent } from './game'
import { Shapes, metal, neon, spot, paint, glow } from './geometry'
import { clamp, TAU, type Vec } from './math'
import {
  howlRadius,
  leapRadius,
  leapTarget,
  slamRadius,
  healRadius,
  rootsRadius,
  rushTime,
  plated,
} from './reactions'

const v = (p: Vec) => new T.Vector3(p.x, p.y, p.z)
function lureModel(parent: T.Object3D) {
  const group = new T.Group(),
    body = new Shapes(),
    light = new Shapes()
  const amber = 0xffb639
  body.rod([0, -0.088, 0], [0, 0.055, 0], 0.075, 0x313437, 0.076, 12)
  body.rod([0, -0.045, 0], [0, 0.019, 0], 0.076, 0xc55b21, 0.077, 12)
  light.rod([0, 0.046, 0], [0, 0.081, 0], 0.072, amber, 0.057, 12)
  for (const y of [-0.069, 0.027]) body.rod([0, y, 0], [0, y + 0.015, 0], 0.081, 0x15171d, 0.081, 12)
  for (let j = 0; j < 6; j++) {
    const a = (TAU * j) / 6
    body.box(0.077 * Math.sin(a), -0.012, 0.077 * Math.cos(a), 0.009, 0.026, 0.01, 0x27202a, 0, a)
  }
  body.mesh(group, metal, false)
  light.mesh(group, neon, false, false)
  const signal = glow(group, [0, 0.09, 0], amber, 1.52, 0.94)
  parent.add(group)
  return { group, signal }
}
const Y = new T.Vector3(0, 1, 0)
const stub = new T.Object3D(),
  tone = new T.Color(),
  vec = new T.Vector3(),
  rot = new T.Quaternion()
const random = Math.random
const rayGeo = new T.CylinderGeometry(0.37, 0.57, 1, 5)
const orbGeo = new T.IcosahedronGeometry(1, 0)
const solid = new T.MeshBasicMaterial({ toneMapped: false })
interface Particle {
  wet?: number
  pos: T.Vector3
  vel: T.Vector3
  size: number
  time: number
  life: number
  color: number
  gravity: number
}
interface Trail {
  a: T.Vector3
  b: T.Vector3
  width: number
  color: string
  life: number
  max: number
}
interface Ring {
  p: T.Vector3
  radius: number
  life: number
  max: number
  color: number
}
interface Decal {
  y: number
  x: number
  z: number
  size: number
  turn: number
}
function pool(parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material, count: number) {
  const mesh = new T.InstancedMesh(geometry, material, count)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count = 0
  mesh.frustumCulled = false
  mesh.setColorAt(0, tone.set(0xffffff))
  mesh.instanceColor?.setUsage(T.DynamicDrawUsage)
  parent.add(mesh)
  return mesh
}
function push(mesh: T.InstancedMesh, pos: T.Vector3, scale: T.Vector3, c: T.Color, q?: T.Quaternion) {
  if (mesh.count >= mesh.instanceMatrix.count) return
  stub.position.copy(pos)
  stub.scale.copy(scale)
  if (q) stub.quaternion.copy(q)
  else stub.quaternion.identity()
  stub.updateMatrix()
  mesh.setMatrixAt(mesh.count, stub.matrix)
  mesh.setColorAt(mesh.count++, c)
}
function beam(mesh: T.InstancedMesh, a: T.Vector3, b: T.Vector3, width: number, c: T.Color) {
  const delta = b.clone().sub(a)
  const length = delta.length()
  if (length < 0.001) return
  rot.setFromUnitVectors(Y, delta.normalize())
  push(mesh, delta.copy(a).lerp(b, 0.5), vec.set(width, length, width), c, rot)
}
function dropModel(med: boolean) {
  const root = new T.Group(),
    s = new Shapes(),
    e = new Shapes()
  const label = med ? 0x68ffaa : 0xffdb62
  s.shell(0, 0, 0, 0.68, 0.419, 0.34, 0.046, med ? 0x356057 : 0x715330)
  s.box(0, 0.16, 0, 0.705, 0.071, 0.366, 0x2e3436)
  for (const sign of [-1, 1]) {
    s.box(sign * 0.26, 0, 0, 0.052, 0.443, 0.369, 0x1d2931)
    if (med) {
      e.box(0, -0.019, sign * 0.184, 0.246, 0.071, 0.024, label)
      e.box(0, -0.019, sign * 0.184, 0.071, 0.247, 0.024, label)
    } else {
      for (let j = -1; j < 2; j++) e.box(0.089 * j, -0.019, sign * 0.184, 0.061, 0.182, 0.024, label)
    }
  }
  s.mesh(root, metal, false)
  e.mesh(root, neon, false, false)
  const disc = new T.Mesh(
    new T.RingGeometry(0.415, 0.439, 26),
    new T.MeshBasicMaterial({ color: label, side: T.DoubleSide, transparent: true, opacity: 0.8 }),
  )
  disc.rotation.x = -Math.PI * 0.5
  disc.position.y = -0.317
  root.add(disc)
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      color: label,
      map: spot(),
      depthWrite: false,
      transparent: true,
      opacity: 0.31,
      blending: T.AdditiveBlending,
    }),
  )
  sprite.scale.set(1.421, 1.421, 1)
  root.add(sprite)
  return root
}
function markMap() {
  return paint(128, 128, (c) => {
    c.fillStyle = '#fff'
    for (let i = 0; i < 125; i++) {
      const a = random() * TAU,
        r = random() ** 2 * 52
      c.beginPath()
      c.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 0.4 + random() * (1 - r / 54) * 11, 0, TAU)
      c.fill()
    }
  })
}
export class Effects {
  private debris: {
    p: T.Vector3
    v: T.Vector3
    r: T.Vector3
    spin: T.Vector3
    scale: T.Vector3
    color: number
    spark: boolean
    time: number
    rest: boolean
  }[] = []
  private chips: T.InstancedMesh
  private smoke: { sprite: T.Sprite; v: T.Vector3; life: number; max: number; start: number }[] = []
  private puffPool: T.Sprite[] = []
  private steamAt = 0
  private flashPoint = new T.Vector3()
  private flashTime = 0
  private flare: ReturnType<typeof glow>
  private puff(p: T.Vector3, size: number, seconds: number, v: T.Vector3, color: number) {
    if (this.smoke.length > 54) return
    const sprite =
      this.puffPool.pop() ??
      new T.Sprite(new T.SpriteMaterial({ map: spot(true), transparent: true, depthWrite: false }))
    if (!sprite.parent) this.scene.add(sprite)
    sprite.position.copy(p)
    sprite.material.color.setHex(color)
    sprite.visible = true
    this.smoke.push({ sprite, v, life: seconds, max: seconds, start: size })
  }
  private scatter(hit: Crash) {
    const { p, normal: n, tangent } = hit
    const power = clamp(hit.speed / 34, 0.08, 1)
    const shards = hit.scrape || hit.landing ? 0 : Math.round((hit.metal ? 43 : 30) * power)
    const count = shards + (hit.scrape ? 11 : Math.round(12 + power * 56))
    const at = v(p)
    if (!hit.scrape) {
      this.flashPoint.copy(at)
      this.flashTime = Math.max(this.flashTime, 0.15 * power)
      for (let i = 0; i < power * 14; i++) {
        const x = (random() - 0.5) * 6,
          z = (random() - 0.5) * 6
        this.puff(
          at,
          1.85 + random() * 2.12,
          0.51 + random() * 0.79,
          new T.Vector3(x, 1 + random() * 3, z),
          i % 3 ? 0x8a8281 : 0x332d30,
        )
      }
    }
    for (let i = 0; i < count; i++) {
      const spark = i >= shards,
        glass = !spark && i % 3 !== 1
      const scale = (spark ? 0.011 : glass ? 0.055 : 0.089) * (0.52 + random() * 0.87)
      const normal =
        (random() * (hit.metal ? 1.74 : 1) - (hit.metal ? 0.82 : 0)) * (3 + power * (spark ? 19 : 9))
      const along =
        (random() - 0.5) * (7 + power * (spark ? 37 : 19)) + clamp(tangent, -25, 25) * (spark ? 0.43 : 0.18)
      const vel = new T.Vector3(
        normal * n.x - along * n.z,
        random() * (2 + power * 10) + (spark ? 0.7 : 2),
        normal * n.z + along * n.x,
      )
      if (hit.scrape) vel.y *= 0.56
      const colors = glass ? [0x99bacf, 0xdefbff, 0x6ca5be, 0xc6eced] : [0x161922, 0x9c2421, 0x29292d, 0x484d58]
      this.debris.push({
        p: at.clone(),
        v: vel,
        r: new T.Vector3(random(), random(), random()),
        spin: new T.Vector3(6 + random() * 16, random() * 11, random() * 18),
        scale: new T.Vector3(scale, 0.16 * scale, scale * (1.38 + random() * 2.05)),
        color: colors[Math.floor(random() * 4)],
        spark,
        time: spark ? 0.139 + random() * 0.38 : 1.66 + random() * 2.92,
        rest: false,
      })
    }
    if (this.debris.length > 370) this.debris.splice(0, this.debris.length - 370)
  }
  private crashEffects(g: Game, dt: number) {
    this.flare.visible = this.flashTime > 0
    if (this.flashTime > 0) {
      this.flare.position.copy(this.flashPoint)
      this.flare.material.opacity = this.flashTime * 6.5
      this.flashTime -= dt
    }
    for (const piece of this.debris) {
      const { p, v, r, spin, scale, spark } = piece
      piece.time -= dt
      if (!piece.rest) {
        v.y -= dt * 21
        p.addScaledVector(v, dt)
        r.addScaledVector(spin, dt)
        if (p.y < 0.045) {
          p.y = 0.045
          v.y *= -0.37
          v.x *= 0.62
          v.z *= 0.62
          spin.multiplyScalar(0.46)
          if (Math.abs(v.y) < 1.44) {
            piece.rest = true
            r.set(0, r.y, 0)
          }
        }
      }
      if (piece.time <= 0) continue
      if (spark) {
        const a = clamp(piece.time * 5, 0, 1)
        const end = p.clone().addScaledVector(v, -(0.018 + scale.x) * a)
        beam(this.lines, p, end, scale.x * 2.36 * a, tone.set(piece.time > 0.146 ? 0xffb23b : 0xff4a14))
        push(this.mist, p, vec.setScalar(scale.x * 1.52 * a), tone.set(0xfff3b1))
      } else {
        rot.setFromEuler(new T.Euler(r.x, r.y, r.z))
        push(
          this.chips,
          p,
          vec.copy(scale).multiplyScalar(Math.min(1, piece.time * 2.7)),
          tone.set(piece.color),
          rot,
        )
      }
    }
    this.debris = this.debris.filter((piece) => piece.time > 0)
    const car = g.vehicle
    if (car && car.damage.wear > 0.39 && g.time > this.steamAt) {
      this.steamAt = g.time + 0.056 + random() * 0.056
      const smoke = car.damage.wear > 0.78
      const end = car.damage.front >= car.damage.rear ? -1 : 1
      const { x, z } = car.point(car.damage.left > car.damage.right ? -0.65 : 0.65, end * car.l * 0.79)
      const forward = car.speed * 0.33
      this.puff(
        new T.Vector3(x, car.h * 0.51, z),
        smoke ? 1.26 : 0.77,
        smoke ? 0.91 : 0.66,
        new T.Vector3(
          -Math.sin(car.yaw) * forward + random() - 0.53,
          1.84 + random(),
          -Math.cos(car.yaw) * forward + random() - 0.43,
        ),
        smoke ? 0x453e3e : 0xccdddd,
      )
    }
    this.smoke = this.smoke.filter((a) => {
      const { sprite } = a
      a.life -= dt
      if (a.life <= 0) {
        sprite.visible = false
        this.puffPool.push(sprite)
        return false
      }
      const t = 1 - a.life / a.max
      sprite.position.addScaledVector(a.v, dt)
      sprite.scale.setScalar(a.start * (0.22 + t))
      sprite.material.opacity = 0.52 * Math.sin(Math.PI * t) * (1 - t)
      return true
    })
  }
  private dust: Particle[] = []
  private beams: Trail[] = []
  private rings: Ring[] = []
  private decals: Decal[] = []
  private mist: T.InstancedMesh
  private beacon?: ReturnType<typeof lureModel>
  private lines: T.InstancedMesh
  private circles: T.InstancedMesh
  private stains: T.InstancedMesh
  private skidMarks: T.InstancedMesh
  private tracks: { center: T.Vector3; turn: number; length: number; time: number; blood: number }[] = []
  private wheels = new Map<Car, { last: T.Vector3[]; at: number; puff: number }>()
  private pickups = [dropModel(false), dropModel(true)]
  private loot: T.Group[][] = [[], []]
  private hazard: T.InstancedMesh
  private haze: T.Points
  private batches: T.InstancedMesh[]
  constructor(private scene: T.Object3D) {
    this.flare = glow(scene, [0, 0, 0], 0xff912e, 6, 0)
    this.chips = pool(
      scene,
      new T.BoxGeometry(1, 1, 1),
      new T.MeshStandardMaterial({ roughness: 0.26, metalness: 0.42 }),
      196,
    )
    this.mist = pool(scene, orbGeo, solid, 1050)
    this.lines = pool(scene, rayGeo, solid, 430)
    this.circles = pool(
      scene,
      new T.RingGeometry(0.93, 1, 66),
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity: 0.84,
      }),
      80,
    )
    this.hazard = pool(
      scene,
      new T.CircleGeometry(1, 48),
      new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, opacity: 0.23 }),
      32,
    )
    this.stains = pool(
      scene,
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ map: markMap(), transparent: true, opacity: 0.89, depthWrite: false }),
      70,
    )
    this.skidMarks = pool(
      scene,
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false }),
      240,
    )
    this.batches = [this.chips, this.skidMarks, this.mist, this.lines, this.circles, this.hazard, this.stains]
    const pos = new Float32Array(500 * 3)
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = WEST.edge + random() * (X - WEST.edge)
      pos[i + 1] = random() * 11
      pos[i + 2] = random() * (SOUTH + Z) - Z
    }
    const gt = new T.BufferGeometry()
    gt.setAttribute('position', new T.BufferAttribute(pos, 3))
    this.haze = new T.Points(
      gt,
      new T.PointsMaterial({
        color: 0xffae58,
        size: 0.075,
        map: spot(),
        opacity: 0.84,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    scene.add(this.haze)
  }
  reset() {
    this.debris = []
    this.steamAt = this.flashTime = 0
    this.flare.visible = false
    for (const a of this.smoke) {
      a.sprite.visible = false
      this.puffPool.push(a.sprite)
    }
    this.smoke = []
    this.dust = []
    this.beams = []
    this.rings = []
    this.decals = []
    this.tracks = []
    this.wheels.clear()
    this.loot.flat().forEach((m) => (m.visible = false))
    for (const m of this.batches) m.count = 0
  }
  private particle(
    p: Vec,
    color: number,
    size: number,
    life: number,
    gravity: number,
    vx: number,
    vy: number,
    vz: number,
  ) {
    if (this.dust.length >= 990) return
    this.dust.push({ pos: v(p), vel: new T.Vector3(vx, vy, vz), color, gravity, size, life, time: life })
  }
  private ray(a: T.Vector3, b: T.Vector3, width: number, color: string, life = 0.064) {
    this.beams.push({ a, b, width, color, max: life, life })
  }
  private splatter(e: Extract<GameEvent, { type: 'roadkill' }>, gore: boolean) {
    const { direction: d, p, side, speed, bounce } = e
    const force = clamp(speed / 42, 0.22, 1)
    const count = bounce ? 16 : Math.ceil(48 + force * 36)
    if (gore) {
      if (this.decals.length >= 70) this.decals.shift()
      this.decals.push({ x: p.x, y: 0, z: p.z, size: bounce ? 1.78 : 3.35, turn: Math.atan2(d.x, d.z) })
    }
    // Long streaks leave the bumper before the heavier fragments fall.
    // On landing a smaller fan breaks away tangentially from the body.
    for (let i = 0; i < (gore ? count : 8); i++) {
      const chunk = i % 8 === 0
      const lateral = ((random() - 0.5) * 2 + side * 0.26) * (bounce ? 5 : 6 + 7 * force)
      const carry = bounce ? random() * 5 : (random() - 0.21) * speed + random() * 3
      const up = (bounce ? 0.4 : 1.9) + random() * (bounce ? 3.2 : 5.4 + 4.7 * force)
      const color = gore ? [0x65081a, 0xb60d17, 0xe42b1c, 0x901321, 0x55061a, 0xfa4028][i % 6] : 0xc9b9a2
      const size = (chunk ? 0.081 + random() * 0.073 : 0.019 + random() * 0.043) * (bounce ? 0.79 : 1)
      if (this.dust.length >= 984) break
      this.particle(
        p,
        color,
        size,
        bounce ? 0.29 + random() * 0.24 : 0.7 + random() * 0.64,
        25,
        d.x * carry + d.z * lateral,
        up,
        d.z * carry - d.x * lateral,
      )
      const a = this.dust.at(-1)!
      if (gore) a.wet = chunk ? 2 : 1
    }
  }
  event(event: GameEvent, muzzle: T.Vector3, g: Game, gore: boolean) {
    if (event.type === 'crash') return this.scatter(event.hit)
    if (event.type === 'roadkill') return this.splatter(event, gore)
    if (event.type === 'ray') {
      const a = event.a ? v(event.a) : muzzle,
        b = v(event.b)
      if (event.arc) {
        let prev = a
        const n = clamp(Math.ceil(a.distanceTo(b) * 3), 6, 33)
        for (let j = 1; j <= n; j++) {
          const end = a.clone().lerp(b, j / n)
          if (j < n) end.add(new T.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.29))
          this.ray(prev, end, 0.055, event.color, 0.17)
          this.ray(prev, end, 0.024, '#eeffff', 0.19)
          prev = end
        }
      } else this.ray(a, b, event.width, event.color, event.width > 0.03 ? 0.141 : 0.054)
    }
    if (event.type === 'shot' && !event.mounted) {
      if (event.gun.id === 'flare') {
        const d = g.direction
        for (let j = 0; j < 9; j++) {
          const a = 21 + random() * 4
          this.particle(
            muzzle,
            j % 2 ? 0xff5a18 : 0xffb631,
            0.169 + random() * 0.09,
            0.18 + random() * 0.157,
            -1.25,
            d.x * a + (random() - 0.5) * 5.8,
            d.y * a + (random() - 0.5) * 5.8,
            d.z * a + (random() - 0.5) * 5.8,
          )
        }
      } else {
        for (let j = 0; j < 5; j++)
          this.particle(muzzle, 0xffcd68, 0.034, 0.064, 3, random() * 6 - 3, random() * 3, random() * 6 - 3)
      }
    }
    if (event.type !== 'burst') return
    const { fx, p, radius } = event
    const blood = fx === 'blood' || fx === 'down' || fx === 'head'
    if (gore && fx === 'down') {
      if (this.decals.length >= 70) this.decals.shift()
      this.decals.push({
        x: p.x,
        y: event.floor ?? 0,
        z: p.z,
        size: 1.53 + random() * 0.92,
        turn: random() * TAU,
      })
    }
    const palettes = {
      blood: [0x490d19, 0x991523, 0xc22314],
      head: [0x631222, 0xde341b, 0x970e1d],
      howl: [0xff469d, 0xb648ff, 0xffabdc],
      pounce: [0x46ffee, 0xeafcff],
      mend: [0x43ff83, 0xd9ffdf],
      roots: [0xffb120, 0xe87805, 0xffec88],
      down: [0x4e1022, 0x741328, 0xbe261b],
      spark: [0xffeaa5, 0xff8a38],
      ice: [0x8cd6ff, 0xdceeff],
      acid: [0xd6fe32, 0x68c423],
      dust: [0x846f65],
      rocket: [0xff591b, 0xffaa2e, 0xffea89],
      void: [0xa842ff, 0xd58afd, 0x978dff],
      sonic: [0x45fffb, 0x82ffe6],
      nova: [0xff1b69, 0xff9a32, 0xffcb99],
      fire: [0xfd5e16, 0xffcd2e],
      pulse: [0xffc73c, 0xfffe91],
      slam: [0xff4a20, 0xff9e41],
    }
    const palette = blood && !gore ? palettes.dust : palettes[fx]
    if (radius) {
      this.rings.push({ p: v(p), radius, life: 0.33, max: 0.33, color: palette[0] })
    }
    if (fx === 'roots')
      for (let i = 0; i < 16; i++) {
        const a = (i * TAU) / 16
        const start = v(p).add(new T.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(rootsRadius * 0.87))
        this.ray(
          start,
          start
            .clone()
            .lerp(v(p), 0.38)
            .add(new T.Vector3(0, 0.82 + random() * 1.22, 0)),
          0.093,
          '#ffac32',
          0.39,
        )
      }
    const head = fx === 'head'
    const count = radius ? 57 : fx === 'down' ? 19 : head ? 16 : fx === 'blood' ? 8 : fx === 'fire' ? 2 : 4
    if (head) {
      // A short starburst stays readable even with blood effects disabled.
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7 + random() * 0.27
        const out = new T.Vector3(Math.cos(a), 0.4 + random(), Math.sin(a)).multiplyScalar(
          0.18 + random() * 0.18,
        )
        this.ray(v(p).addScaledVector(out, 0.33), v(p).add(out), 0.026, '#ffce71', 0.107)
      }
    }
    for (let i = 0; i < count; i++) {
      const f = (radius ? radius * 4 : 4) * (0.32 + random() * 0.76),
        a = random() * TAU
      const jet = event.direction
      const carry = jet ? f * (head ? 1.35 : 0.83) : 0
      this.particle(
        p,
        palette[i % palette.length],
        (0.022 + random() * 0.052) * (radius ? 1.35 : fx === 'spark' ? 0.36 : 1),
        0.13 + random() * (radius ? 0.39 : 0.26),
        blood ? 18 : 9,
        Math.sin(a) * f + (jet?.x ?? 0) * carry,
        f * (random() - (head ? -0.46 : 0.23)) + (jet?.y ?? 0) * carry,
        Math.cos(a) * f + (jet?.z ?? 0) * carry,
      )
    }
  }
  private ring(p: T.Vector3, size: number, c: number, fill = false) {
    push(
      fill ? this.hazard : this.circles,
      p,
      vec.setScalar(size),
      tone.set(c),
      rot.setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI * 0.5),
    )
  }
  private tireTracks(g: Game, gore: boolean) {
    for (const car of g.world?.colliders ?? g.cars) {
      if (!car.occupied && !car.recoil) continue
      const blood = gore && car.occupied ? car.blood : 0
      const spin = Math.abs(car.recoil?.spin ?? car.damage.spin)
      const sliding = car.skid >= 0.28 || spin > 0.62 || Math.abs(car.slip) > 2
      if (car.air || (!blood && !sliding)) continue
      let wheel = this.wheels.get(car)
      if (!wheel) this.wheels.set(car, (wheel = { last: [], at: g.time, puff: 0 }))
      wheel.at = g.time
      const smoke = sliding && wheel.puff < g.time && Math.hypot(car.speed, car.slip) > 5
      if (smoke) wheel.puff = g.time + 0.082
      for (const [i, side] of [-1, 1].entries()) {
        const tire = car.point(side * (car.w - 0.12), car.l * 0.607)
        const point = new T.Vector3(tire.x, 0.029, tire.z)
        const last = wheel.last[i]
        if (last) {
          const length = last.distanceTo(point)
          if (length < 0.12) continue
          if (length < 9) {
            this.tracks.push({
              center: last.clone().lerp(point, 0.5),
              turn: Math.atan2(point.x - last.x, point.z - last.z),
              length,
              time: g.time,
              blood,
            })
            if (this.tracks.length > 240) this.tracks.shift()
          }
        }
        wheel.last[i] = point
        if (smoke)
          this.puff(
            point,
            1.14 + Math.min(spin, 0.92),
            0.53 + random() * 0.31,
            new T.Vector3(random() - 0.5, 0.58 + random() * 0.51, random() - 0.5),
            0xa2a8af,
          )
      }
    }
    for (const [car, wheel] of this.wheels) if (wheel.at < g.time) this.wheels.delete(car)
    while (this.tracks.length && g.time - this.tracks[0].time > 10) this.tracks.shift()
    for (const mark of this.tracks) {
      if (mark.blood && !gore) continue
      const width = (mark.blood ? 0.258 * Math.sqrt(mark.blood) : 0.215) * clamp(10 - g.time + mark.time, 0, 1)
      push(
        this.skidMarks,
        mark.center,
        vec.set(width, mark.length + 0.023, 1),
        tone.set(mark.blood ? 0x920b17 : 0x0b0e16),
        rot.setFromEuler(new T.Euler(-Math.PI / 2, mark.turn, 0, 'YXZ')),
      )
    }
  }
  update(g: Game, dt: number, gore: boolean, muzzle: T.Vector3) {
    const eye = v(g.eye)
    for (const batch of this.batches) batch.count = 0
    if (g.decoy) {
      const { group, signal } = (this.beacon ??= lureModel(this.scene))
      const d = g.decoy
      group.visible = true
      group.position.copy(d.center)
      group.rotation.set(d.land ? 0 : d.spin, d.spin * 0.43, 0)
      const phase = 1 - d.ping / pingInterval
      signal.material.opacity = d.land ? 0.27 + 0.71 * (1 - phase) ** 3 : 0.38
      if (d.land) {
        const point = v(d.land)
        point.y += 0.06
        this.ring(point, 0.39, 0xffd282)
        this.ring(point, 0.39 + phase * 1.62, 0xffab46)
      }
    } else if (this.beacon) this.beacon.group.visible = false
    this.tireTracks(g, gore)
    this.crashEffects(g, dt)
    const time = g.time
    for (const b of g.beats) {
      if (b.radius < 0) continue
      const center = new T.Vector3(b.x, b.y + 0.092, b.z)
      this.ring(center, b.radius, 0xcd69ff)
      this.ring(center, b.radius + 0.16, 0xffd7ff)
      this.ring(center.add(new T.Vector3(0, 0.35, 0)), b.radius, 0x9d49ed)
    }
    this.haze.position.set(Math.sin(time * 0.73) * 1.4, 0.47 * Math.cos(time * 0.26), Math.sin(time * 0.35))
    for (const z of g.enemies) {
      if (z.hp <= 0) continue
      if (z.burn > 0 || z.ice > 0) {
        this.particle(
          { x: z.x + random() * 0.45 - 0.225, y: z.y + random() * 1.5 + 0.09, z: z.z + random() * 0.43 - 0.22 },
          z.burn > 0 ? (random() > 0.5 ? 0xff5d13 : 0xffb31b) : 0xaceaff,
          0.05,
          0.27,
          -1,
          0,
          1.5,
          0,
        )
      }
      if (z.frenzy > 0) {
        this.ring(new T.Vector3(z.x, z.y + 0.05, z.z), 0.44 * z.size, 0xff4cba)
      }
      if (plated(z)) {
        this.ring(new T.Vector3(z.x, z.y + 0.68, z.z), 0.47, 0x548fff)
      }
      if (z.wind <= 0) continue
      const p = new T.Vector3(z.x, z.y + 0.048, z.z),
        f = 1 - z.wind / z.delay
      if (z.action === 'blink' && z.mark) {
        const dest = v(z.mark)
        dest.y += 0.06
        this.ring(dest, 0.85, 0xc48cff)
        beam(this.lines, p, dest, 0.025 + f * 0.033, tone.set(0xa85bff))
      } else if (z.action === 'drain' || z.action === 'flare') {
        const drain = z.action === 'drain',
          radius = drain ? 5.6 : 3.35,
          color = drain ? 0xff2c89 : 0xff6714
        this.ring(p, radius, color, true)
        this.ring(p, radius, color)
        this.ring(p, (1 - f) * radius, color)
        if (drain)
          beam(
            this.lines,
            p.clone().add(new T.Vector3(0, 1, 0)),
            eye.clone().lerp(p, 0.06),
            0.019 + f * 0.044,
            tone.set(color),
          )
      } else if (z.action === 'roots' && z.mark) {
        const mark = v(z.mark)
        mark.y += 0.064
        this.ring(mark, rootsRadius, 0xff9618, true)
        this.ring(mark, rootsRadius, 0xff9b17)
        this.ring(mark, rootsRadius * (1 - f), 0xffeb8a)
        for (let j = 0; j < 8; j++) {
          const a = (j * TAU) / 8
          const base = mark.clone().add(new T.Vector3(Math.cos(a) * rootsRadius, 0, Math.sin(a) * rootsRadius))
          beam(
            this.lines,
            base,
            base.clone().add(new T.Vector3(0, 0.16 + 0.36 * f, 0)),
            0.068,
            tone.set(0xffcd45),
          )
        }
      } else if (['mend', 'beat', 'call', 'echo'].includes(z.action)) {
        const medic = z.action === 'mend',
          color = medic ? 0x60ff99 : z.action === 'call' ? 0xffab31 : 0xcf76ff
        if (medic) this.ring(p, healRadius, color)
        for (let j = 0; j < 3; j++) {
          const phase = (f + j / 3) % 1
          this.ring(p.clone().add(new T.Vector3(0, 0.09 + phase * 1.74, 0)), (1 - phase) * 1.11 + 0.39, color)
        }
      } else if (z.action === 'slam' || z.action === 'howl') {
        const howl = z.action === 'howl'
        const radius = howl ? howlRadius : slamRadius(z)
        this.ring(p, radius, howl ? 0xba186f : 0xff3711, true)
        this.ring(p, radius, howl ? 0xff469d : 0xff4215)
        this.ring(p, radius * f, howl ? 0xffccff : 0xffcf5b)
        if (howl)
          for (let i = 0; i < 3; i++)
            this.ring(
              p.clone().add(new T.Vector3(0, 1.5 + i * 0.15, 0)),
              0.3 + ((f + i / 3) % 1) * 0.57,
              0xff82de,
            )
      } else if (z.action === 'leap') {
        const target = v(leapTarget(z))
        target.y += 0.054
        this.ring(target, leapRadius, 0xff4a13, true)
        this.ring(target, leapRadius, 0xff6421)
        this.ring(target, leapRadius * (1 - f), 0xffffa8)
        const path = target.clone().sub(p)
        for (let j = 0; j < 8; j++)
          beam(
            this.lines,
            p.clone().addScaledVector(path, j / 10),
            p.clone().addScaledVector(path, j / 10 + 0.063),
            0.059,
            tone.set(0x55fff0),
          )
      } else if (z.action === 'rush') {
        for (let i = -1; i <= 1; i++) {
          const a = p.clone().add(new T.Vector3(i * z.dz, 0, -i * z.dx))
          beam(
            this.lines,
            a,
            a.clone().add(new T.Vector3(z.dx, 0, z.dz).multiplyScalar(13.8 * rushTime(z))),
            i === 0 ? 0.023 + f * 0.12 : 0.05,
            tone.set(z.kind === 'skater' ? 0xffc028 : 0xff4316),
          )
        }
      } else if (z.action === 'spit') {
        push(
          this.mist,
          new T.Vector3(z.x + z.dx * 0.33, z.y + z.size * 1.5, z.z + z.dz * 0.33),
          vec.setScalar(0.196 * f),
          tone.set(z.kind === 'usher' ? 0xff273e : 0xd9ff35),
        )
      }
    }
    for (const d of this.dust) {
      if (d.wet && !gore) {
        d.life = 0
        continue
      }
      d.life -= dt
      d.vel.y -= dt * d.gravity
      d.pos.addScaledVector(d.vel, dt)
      if (d.wet && d.pos.y <= 0.055) {
        if (d.wet === 2) {
          if (this.decals.length >= 70) this.decals.shift()
          this.decals.push({
            x: d.pos.x,
            y: 0,
            z: d.pos.z,
            turn: Math.atan2(d.vel.x, d.vel.z),
            size: d.size * 6.2,
          })
          d.pos.y = 0.08
          d.vel.multiplyScalar(0.25)
          d.vel.y *= -1
          d.wet = 1
        } else d.life = 0
      }
      if (d.life > 0 && d.pos.y > -3.4) {
        const fade = clamp((d.pos.distanceTo(eye) - 0.32) / 1.2, 0, 1)
        if (fade) {
          const radius = d.size * fade * Math.sqrt(d.life / d.time)
          if (d.wet) {
            const length = d.wet === 2 ? 1.38 : clamp(d.vel.length() * 0.17, 1.55, 6.8)
            rot.setFromUnitVectors(Y, vec.copy(d.vel).normalize())
            push(this.mist, d.pos, vec.set(radius, radius * length, radius), tone.set(d.color), rot)
          } else push(this.mist, d.pos, vec.setScalar(radius), tone.set(d.color))
        }
      }
    }
    this.dust = this.dust.filter((d) => d.life > 0)
    for (const r of this.beams) {
      beam(this.lines, r.a, r.b, r.width * Math.sqrt(r.life / r.max), tone.set(r.color))
      r.life -= dt
    }
    this.beams = this.beams.filter((r) => r.life > 0)
    for (const ring of this.rings) {
      const radius = ring.radius * (1 - (ring.life / ring.max) ** 2)
      this.ring(ring.p, radius, ring.color)
      ring.life -= dt
    }
    this.rings = this.rings.filter((r) => r.life > 0)
    if (gore)
      for (const d of this.decals) {
        push(
          this.stains,
          new T.Vector3(d.x, d.y + 0.026, d.z),
          vec.setScalar(d.size),
          tone.set(0x680d17),
          rot.setFromEuler(new T.Euler(-Math.PI / 2, d.turn, 0, 'YXZ')),
        )
      }
    for (const o of g.orbs) {
      const saw = o.type === 'razor',
        rocket = o.type === 'rocket' || o.type === 'swarm',
        c = rocket
          ? 0xff9231
          : o.type === 'void'
            ? 0xba76ff
            : saw
              ? 0xc5ff63
              : o.type === 'nova'
                ? 0xff477a
                : o.type === 'flare'
                  ? 0xff3737
                  : 0xc4fe42
      // Visuals leave the visible weapon and converge on the gameplay path.
      // Keep the first few frames and the tail of the trail outside the camera.
      const p = v(o),
        velocity = v(o.velocity)
      const distance = p.distanceTo(eye)
      const departing =
        (saw || rocket || o.type === 'void' || o.type === 'nova') && p.clone().sub(eye).dot(velocity) > 0
      const length = Math.min(velocity.length() * 0.084, Math.max(0, distance - 0.87))
      const a = velocity.normalize().multiplyScalar(-length).add(p)
      if (departing) {
        p.lerp(muzzle, clamp((3.5 - distance) / 3.1, 0, 1))
        a.lerp(muzzle, clamp((3.5 - distance + length) / 3.1, 0, 1))
      }
      const size = clamp(p.distanceTo(eye) * 0.29, 0.12, 1)
      if (rocket) {
        const axis = p.clone().sub(a).normalize()
        const tip = p.clone().addScaledVector(axis, 0.26 * size)
        const tail = p.clone().addScaledVector(axis, -0.31 * size)
        beam(this.lines, tail, tip, 0.225 * size, tone.set(0x48545b))
        beam(this.lines, p, tip, 0.247 * size, tone.set(0xff6533))
        push(this.mist, tail, vec.setScalar(0.141 * size), tone.set(0xffeda9))
        beam(this.lines, tail, a, 0.095 * size, tone.set(0xffb438))
        this.particle(a, 0x8c8683, 0.142 * size, 0.52, 1, random() - 0.5, 0.48, random() - 0.5)
      } else {
        push(this.mist, p, vec.set(0.187, saw ? 0.034 : 0.187, 0.187).multiplyScalar(size), tone.set(c))
        if (o.type === 'void') this.ring(p, 0.4 * size, c)
        if (saw) this.ring(p, 0.281 * size, c)
        else push(this.mist, p, vec.set(0.122, 0.214, 0.122).multiplyScalar(size), tone.set(0xfffec7))
        beam(this.lines, p, a, 0.061 * size, tone.set(c))
      }
      this.particle(p, c, 0.059 * size, 0.2, 2, random() - 0.5, random() - 0.5, random() - 0.5)
    }
    const counts = [0, 0]
    this.loot.flat().forEach((m) => (m.visible = false))
    for (const drop of g.drops) {
      if (drop.life < 4 && drop.life % 1 < 0.18) continue
      const k = drop.type === 'med' ? 1 : 0
      const i = counts[k]++
      if (!this.loot[k][i]) {
        this.loot[k][i] = this.pickups[k].clone()
        this.scene.add(this.loot[k][i])
      }
      const m = this.loot[k][i]
      m.visible = true
      m.position.set(drop.x, drop.y + 0.417 + 0.068 * Math.sin(time * 3 + drop.id), drop.z)
      m.rotation.y = time * 1.74
    }
    for (const batch of this.batches) {
      batch.instanceMatrix.needsUpdate = true
      batch.instanceColor!.needsUpdate = true
    }
  }
}
