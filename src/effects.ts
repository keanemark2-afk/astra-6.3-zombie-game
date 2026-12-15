import { SOUTH } from './district'
import * as T from 'three'
import { X, Z } from './arena'
import { WEST } from './west'
import type { Game, GameEvent } from './game'
import { Shapes, metal, neon, spot, paint } from './geometry'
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
  private dust: Particle[] = []
  private beams: Trail[] = []
  private rings: Ring[] = []
  private decals: Decal[] = []
  private mist: T.InstancedMesh
  private lines: T.InstancedMesh
  private circles: T.InstancedMesh
  private stains: T.InstancedMesh
  private pickups = [dropModel(false), dropModel(true)]
  private loot: T.Group[][] = [[], []]
  private hazard: T.InstancedMesh
  private haze: T.Points
  private batches: T.InstancedMesh[]
  constructor(private scene: T.Object3D) {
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
    this.batches = [this.mist, this.lines, this.circles, this.hazard, this.stains]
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
    this.dust = []
    this.beams = []
    this.rings = []
    this.decals = []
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
  event(event: GameEvent, muzzle: T.Vector3, g: Game, gore: boolean) {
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
    if (event.type === 'shot') {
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
  update(g: Game, dt: number, gore: boolean, muzzle: T.Vector3) {
    const eye = v(g.eye)
    for (const batch of this.batches) batch.count = 0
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
      d.life -= dt
      d.vel.y -= dt * d.gravity
      d.pos.addScaledVector(d.vel, dt)
      if (d.life > 0 && d.pos.y > -3.4) {
        const fade = clamp((d.pos.distanceTo(eye) - 0.32) / 1.2, 0, 1)
        if (fade)
          push(this.mist, d.pos, vec.setScalar(d.size * fade * Math.sqrt(d.life / d.time)), tone.set(d.color))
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
          new T.Vector3(d.x, d.y + 0.017, d.z),
          vec.setScalar(d.size),
          tone.set(0x491221),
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
