import {
  isBoss,
  DIFFICULTY,
  GUNS,
  INFECTION,
  PERKS,
  SHIFT_LENGTH,
  type Gun,
  type Kind,
  type Perk,
} from './content'
import { Flow, MOTEL, type Layout } from './arena'
import { along, approach, clamp, direction, dist, rng, sphereHit, TAU, type Pt, type Vec } from './math'

export interface Input {
  forward: number
  strafe: number
  fire: boolean
  aim: boolean
  sprint: boolean
  dash: boolean
  reload: boolean
}
export function idle(): Input {
  return { forward: 0, strafe: 0, fire: false, aim: false, sprint: false, dash: false, reload: false }
}
export type Zombie = Pt & {
  id: number
  kind: Kind
  size: number
  yaw: number
  phase: number
  hp: number
  max: number
  speed: number
  delay: number
  wind: number
  action: 'bite' | 'spit' | 'slam' | 'rush'
  anim: number
  cd: number
  rush: number
  dx: number
  dz: number
  pushX: number
  pushZ: number
  burn: number
  ice: number
  stun: number
  hit: number
  death: number
  lastCrit: boolean
  moving: number
}
export type Drop = Pt & { type: 'med' | 'ammo'; life: number; id: number }
export type Orb = Vec & {
  velocity: Vec
  type: 'nova' | 'acid' | 'razor' | 'flare'
  damage: number
  left: number
  bounces: number
  hit: Set<number>
  id: number
}
export type Sfx =
  | 'reload'
  | 'loaded'
  | 'swap'
  | 'dead'
  | 'hit'
  | 'dash'
  | 'combo'
  | 'growl'
  | 'pickup'
  | 'boom'
  | 'slam'
  | 'spit'
  | 'charge'
  | 'hurt'
  | 'empty'
  | 'wave'
  | 'foot'
  | 'select'
  | 'clear'
  | 'victory'
  | 'lost'
  | 'crit'
  | 'ricochet'
  | 'boss'
export type GameEvent =
  | { type: 'shot'; gun: Gun }
  | { type: 'sound'; name: Sfx; p?: Pt }
  | { type: 'ray'; a?: Vec; b: Vec; color: string; width: number; arc?: boolean }
  | {
      type: 'burst'
      p: Vec
      fx: 'blood' | 'down' | 'dust' | 'spark' | 'acid' | 'nova' | 'ice' | 'fire' | 'pulse' | 'slam'
      radius?: number
    }
  | { type: 'points'; value: number; crit: boolean; p: Vec }
  | { type: 'notice'; message: string; color?: string }
  | { type: 'hurt'; dir: number }
export type Phase = 'fight' | 'cleared' | 'draft' | 'won' | 'lost'
type Contact = { z: Zombie; t: number; head: boolean }
export const eyeHeight = 1.56
export function head(z: Zombie): Vec {
  const s = z.size,
    f = (z.kind === 'sprinter' ? 0.34 : 0.21) * s
  const nod = Math.cos(z.phase * 2) * 0.034 * z.moving - (z.kind === 'sprinter' ? 0.09 : 0)
  return { x: z.x + Math.sin(z.yaw) * f, y: (1.638 + nod) * s, z: z.z + Math.cos(z.yaw) * f }
}
export function body(z: Zombie): Vec {
  return { x: z.x, y: 1.08 * z.size, z: z.z }
}
export const zRadius = (z: Zombie) => 0.325 * z.size
function intersect(o: Vec, d: Vec, z: Zombie, pad = 0): Contact {
  const s = z.size,
    wide = z.kind === 'brute' || isBoss(z.kind)
  const ht = sphereHit(o, d, head(z), 0.231 * s + pad)
  const torso = body(z)
  let t = sphereHit(o, d, { ...torso, y: s * 1.163 }, (wide ? 0.396 : 0.329) * s + pad)
  t = Math.min(t, sphereHit(o, d, { ...torso, y: s * 0.79 }, (wide ? 0.32 : 0.29) * s + pad))
  for (const k of [0.46, 0.19]) t = Math.min(t, sphereHit(o, d, { ...torso, y: s * k }, 0.236 * s + pad))
  return { z, t: Math.min(ht, t), head: ht !== Infinity && ht < t + 0.07 }
}

export class Game {
  phase: Phase = 'fight'
  player = {
    x: 0,
    z: 9.5,
    yaw: 0,
    pitch: -0.025,
    hp: 100,
    max: 100,
    invuln: 0,
    aim: 0,
    move: 0,
    bob: 0,
    sprint: 0,
    kick: 0,
    shake: 0,
    dash: 0,
    dashCD: 0,
    dx: 0,
    dz: 0,
    vx: 0,
    vz: 0,
  }
  slot: number
  previous = 1
  weapons = GUNS.map((g) => ({ rounds: g.capacity, stock: g.stock }))
  perks: Perk[] = []
  choices: (typeof PERKS)[number][] = []
  enemies: Zombie[] = []
  drops: Drop[] = []
  orbs: Orb[] = []
  events: GameEvent[] = []
  wave = 1
  endless = false
  time = 0
  waveTime = 0
  score = 0
  kills = 0
  headshots = 0
  chain = 0
  bestChain = 0
  streakTime = 0
  reloadLeft = 0
  swapLeft = 0
  cooldown = 0
  spin = 0
  flash = 0
  hit = 0
  crit = false
  fatal = false
  clearTime = 0
  lastHit?: Zombie
  private nextId = 0
  private rand: () => number
  private queue: Kind[] = []
  private nextSpawn = 0
  private flow: Flow
  private bigFlow: Flow
  private trigger = 0
  private dry = false
  private burst = 0
  private nextFoot = 0
  private roar = 0
  difficulty: (typeof DIFFICULTY)[number]
  constructor(
    difficulty = 1,
    slot = 0,
    seed = (Math.random() * 2 ** 32) >>> 0,
    readonly arena: Layout = MOTEL,
  ) {
    this.flow = new Flow(0.405, arena)
    this.bigFlow = new Flow(0.57, arena)
    this.difficulty = DIFFICULTY[difficulty]
    this.slot = slot
    this.previous = slot === 1 ? 0 : 1
    this.rand = rng(seed)
    this.begin()
  }
  get left() {
    return this.queue.length + this.enemies.filter((z) => z.hp > 0).length
  }
  get gun() {
    return GUNS[this.slot]
  }
  get ammo() {
    return this.weapons[this.slot]
  }
  get eye() {
    const p = this.player
    return { x: p.x, y: eyeHeight, z: p.z }
  }
  get direction() {
    const p = this.player
    return direction(p.yaw, p.pitch)
  }
  get rate() {
    return 1 + this.count('haste') * 0.18
  }
  get power() {
    return 1 + this.count('power') * 0.22
  }
  get reloadTime() {
    return this.gun.reload / (1 + this.count('reload') * 0.3)
  }
  get dashTime() {
    return 2.5 / (1 + this.count('dash'))
  }
  get multiplier() {
    return 1 + Math.min(4, Math.floor(this.chain / 4)) * 0.25
  }
  count(id: Perk) {
    return this.perks.filter((p) => p === id).length
  }
  private sound(name: Sfx, p?: Pt) {
    this.events.push({ type: 'sound', name, p })
  }
  private notice(message: string, color?: string) {
    this.events.push({ type: 'notice', message, color })
  }
  private effect(p: Vec, fx: Extract<GameEvent, { type: 'burst' }>['fx'], radius?: number) {
    this.events.push({ type: 'burst', p: { x: p.x, y: p.y, z: p.z }, fx, radius })
  }
  private begin() {
    this.phase = 'fight'
    this.waveTime = 0
    this.enemies = []
    this.orbs = []
    const w = this.wave
    const n = Math.min(65, [0, 9, 14, 20, 26, 33, 33][w] ?? 32 + w * 2)
    this.queue = Array.from({ length: n }, (_, i): Kind => {
      if (w % SHIFT_LENGTH === 0 && i === 0) return this.arena.theme === 'cinema' ? 'usher' : 'manager'
      if (w >= 4 && i % 10 === 3) return 'brute'
      if (w >= 3 && i % 7 === 2) return 'bloater'
      if (w >= 2 && (i % 4 === 1 || (w >= 5 && i % 7 === 0))) return 'sprinter'
      return 'drifter'
    })
    if (w === 1) {
      this.spawn(this.queue.shift()!, { x: 0, z: -1.8 })
      this.spawn(this.queue.shift()!, { x: 4.4, z: -5.8 })
      this.spawn(this.queue.shift()!, { x: -4.25, z: -2.9 })
      this.spawn(this.queue.shift()!, { x: 1.68, z: -11.3 })
      this.drop({ x: -9.9, z: 11.7 }, 'med')
      this.drop({ x: 11, z: 8.85 }, 'ammo')
    } else for (let i = 0; i < Math.min(4 + w, 10); i++) this.spawn(this.queue.shift()!)
    this.nextSpawn = 1.3
    this.sound(w % SHIFT_LENGTH === 0 ? 'boss' : 'wave')
  }
  private spawn(kind: Kind, pos?: Pt) {
    const p = this.player,
      def = INFECTION[kind]
    if (!pos) {
      const valid = this.arena.doors.filter(
        (d) => dist(d, p) > 10 && !this.enemies.some((z) => dist(d, z) < 1.2),
      )
      const list = valid.length ? valid : this.arena.doors.filter((d) => dist(d, p) > 7)
      pos = list[Math.floor(this.rand() * list.length)]
    }
    const size = def.size * (0.972 + 0.056 * this.rand())
    const max = Math.round(def.hp * this.difficulty.scale * (1 + 0.052 * (this.wave - 1)))
    const speed =
      def.speed *
      (0.89 + 0.22 * this.rand()) *
      this.difficulty.speed *
      (1 + Math.min(0.45, (this.wave - 1) * 0.038))
    this.enemies.push({
      ...pos,
      id: ++this.nextId,
      kind,
      size,
      yaw: Math.atan2(p.x - pos.x, p.z - pos.z),
      hp: max,
      max,
      speed,
      phase: this.rand() * TAU,
      wind: 0,
      action: 'bite',
      delay: 0,
      anim: 0,
      cd: 1 + this.rand() * 2,
      rush: 0,
      dx: 0,
      dz: 0,
      pushX: 0,
      pushZ: 0,
      ice: 0,
      burn: 0,
      hit: 0,
      death: 0,
      lastCrit: false,
      stun: 0,
      moving: 1,
    })
  }
  private drop(p: Pt, type: Drop['type']) {
    if (this.drops.length < 16 && this.arena.free(p, 0.17))
      this.drops.push({ x: p.x, z: p.z, id: ++this.nextId, type, life: 34 })
  }
  private clearWave() {
    this.clearTime = 1.45
    this.phase = 'cleared'
    this.orbs = []
    this.chain = 0
    this.streakTime = 0
    this.sound('clear')
  }
  private draft() {
    this.phase = 'draft'
    const available = PERKS.filter(
      (perk) => this.count(perk.id) < (perk.id === 'pulse' || perk.id === 'dash' ? 1 : 3),
    )
    this.choices = []
    if (available.length < 3)
      available.push(
        ...PERKS.filter((p) => p.id === 'power' || p.id === 'vitality' || p.id === 'haste').filter(
          (p) => !available.includes(p),
        ),
      )
    while (this.choices.length < 3)
      this.choices.push(available.splice(Math.floor(this.rand() * available.length), 1)[0])
  }
  continueRun() {
    if (this.phase === 'won') {
      this.endless = true
      this.draft()
    }
  }
  choose(i: number) {
    if (this.phase !== 'draft' || !this.choices[i]) return
    const perk = this.choices[i].id
    this.perks.push(perk)
    const p = this.player
    if (perk === 'vitality') {
      p.max += 35
      p.hp = p.max
    }
    p.hp = Math.min(p.max, p.hp + 20)
    p.invuln = 0.75
    p.dashCD = 0
    this.reloadLeft = 0
    this.cooldown = 0
    this.trigger = 0
    this.burst = 0
    this.spin = 0
    this.weapons.forEach((a, i) => {
      a.rounds = GUNS[i].capacity
      a.stock = Math.min(GUNS[i].stock, a.stock + Math.ceil(GUNS[i].stock * 0.38))
    })
    this.wave++
    this.begin()
  }
  equip(slot: number) {
    if (slot === this.slot || !GUNS[slot]) return
    this.previous = this.slot
    this.slot = slot
    this.reloadLeft = 0
    this.swapLeft = 0.255
    this.cooldown = 0
    this.burst = 0
    this.player.aim = 0
    this.flash = 0
    this.trigger = 0
    this.spin = 0
    this.dry = false
    this.sound('swap')
  }
  reload() {
    if (this.reloadLeft > 0 || !this.ammo.stock || this.ammo.rounds >= this.gun.capacity || this.burst > 0)
      return
    this.reloadLeft = this.reloadTime
    this.sound('reload')
  }
  look(dx: number, dy: number) {
    const p = this.player,
      scale = 1 / (1 + (this.gun.zoom - 1) * p.aim)
    p.yaw -= dx * scale
    p.pitch = clamp(p.pitch - dy * scale, -1.4, 1.4)
  }
  private move(dt: number, cmd: Input) {
    const p = this.player
    const length = Math.hypot(cmd.forward, cmd.strafe)
    const f = cmd.forward / Math.max(length, 1),
      r = cmd.strafe / Math.max(length, 1)
    const x = Math.cos(p.yaw) * r - Math.sin(p.yaw) * f,
      z = -Math.cos(p.yaw) * f - Math.sin(p.yaw) * r
    const sprint = cmd.sprint && !cmd.fire && !cmd.aim && length > 0.1
    p.sprint = approach(p.sprint, sprint ? 1 : 0, 12, dt)
    p.aim = approach(p.aim, cmd.aim && !this.reloadLeft && !this.swapLeft ? 1 : 0, 18, dt)
    p.invuln = Math.max(0, p.invuln - dt)
    p.dashCD = Math.max(0, p.dashCD - dt)
    p.shake = approach(p.shake, 0, 11, dt)
    p.kick = approach(p.kick, 0, 15, dt)
    if (cmd.dash && !p.dashCD) {
      p.dashCD = this.dashTime
      p.dash = 0.157
      p.invuln = Math.max(p.invuln, 0.29)
      const scale = Math.hypot(x, z)
      p.dx = scale > 0.01 ? x / scale : -Math.sin(p.yaw)
      p.dz = scale > 0.01 ? z / scale : -Math.cos(p.yaw)
      this.sound('dash')
      if (this.count('pulse')) this.explode({ ...p, y: 0.8 }, 'pulse', 4.8, 155)
    }
    const weight = this.gun.id === 'buzz' ? 1.14 : this.gun.id === 'gale' || this.gun.id === 'nova' ? 0.86 : 1
    const speed = 4.65 * (1 + 0.15 * this.count('speed')) * weight * (1 + 0.55 * p.sprint - 0.36 * p.aim)
    p.vx = approach(p.vx, x * speed, 20, dt)
    p.vz = approach(p.vz, z * speed, 20, dt)
    if (p.dash > 0) {
      const step = 23 * Math.min(p.dash, dt)
      this.arena.slide(p, p.dx * step, p.dz * step, 0.34)
      p.dash = Math.max(0, p.dash - dt)
    } else this.arena.slide(p, p.vx * dt, p.vz * dt, 0.34)
    p.move = Math.min(1, Math.hypot(p.vx, p.vz) / 4.65)
    p.bob += dt * (2 + p.move * 9 + p.sprint * 4)
    this.nextFoot -= dt
    if (p.move > 0.45 && this.nextFoot <= 0) {
      this.sound('foot')
      this.nextFoot = 0.36 - p.sprint * 0.095
    }
  }
  private shoot(dt: number, cmd: Input) {
    const g = this.gun,
      a = this.ammo,
      p = this.player
    this.flash = Math.max(0, this.flash - dt)
    this.hit = Math.max(0, this.hit - dt)
    this.swapLeft = Math.max(0, this.swapLeft - dt)
    this.cooldown = Math.max(-dt, this.cooldown - dt)
    if (cmd.fire) this.trigger = 0.116
    else {
      this.trigger = Math.max(0, this.trigger - dt)
      this.dry = false
    }
    if (cmd.reload) this.reload()
    if (this.reloadLeft > 0) {
      this.reloadLeft = Math.max(0, this.reloadLeft - dt)
      if (!this.reloadLeft) {
        const take = Math.min(a.stock, g.capacity - a.rounds)
        a.rounds += take
        a.stock -= take
        this.sound('loaded')
      }
    }
    this.spin = clamp(this.spin + dt * (this.trigger > 0 && a.rounds && !this.reloadLeft ? 1.45 : -1.7), 0, 1)
    if (this.swapLeft || this.reloadLeft || this.cooldown > 0) return
    if (!a.rounds) {
      if (a.stock) this.reload()
      else if (this.trigger && !this.dry) {
        this.sound('empty')
        this.notice('Empty   /   Switch weapon')
        this.dry = true
      }
      return
    }
    if (!this.trigger && !this.burst) return
    if (!this.burst && g.id === 'trident') this.burst = 3
    a.rounds--
    this.trigger = 0
    this.flash = 0.067
    this.events.push({ type: 'shot', gun: g })
    this.attack(g)
    if (this.burst > 0) this.burst = a.rounds ? this.burst - 1 : 0
    this.cooldown +=
      ((this.burst ? 0.072 : g.id === 'trident' ? g.interval - 0.144 : g.interval) *
        (g.id === 'gale' ? 2.4 - 1.4 * this.spin : 1)) /
      this.rate
    p.kick = Math.min(1.55, p.kick + g.recoil)
    p.shake = Math.min(0.55, p.shake + g.recoil * 0.19)
  }
  private attack(g: Gun) {
    const o = this.eye,
      p = this.player,
      d = this.direction
    if (g.id === 'flare') {
      for (const z of this.enemies) {
        const b = body(z),
          r = dist(z, p)
        if (z.hp <= 0 || r > g.reach || !this.arena.clear(p, z, 0, 1.23)) continue
        const projection = (b.x - o.x) * d.x + (b.y - o.y) * d.y + (b.z - o.z) * d.z
        if (projection > Math.hypot(r, b.y - o.y) * 0.955 - 0.22) {
          z.burn = 2.2
          this.damage(z, g.damage * this.power, false, b, d, 0.25, false)
        }
      }
      this.effect(along(o, d, Math.min(2, this.arena.trace(o, d, 2).t)), 'fire')
      return
    }
    if (g.id === 'nova' || g.id === 'razor') {
      const speed = g.id === 'nova' ? 23 : 32
      this.orbs.push({
        ...o,
        id: ++this.nextId,
        type: g.id,
        damage: g.damage,
        velocity: { x: d.x * speed, y: d.y * speed, z: d.z * speed },
        left: g.reach / speed,
        bounces: 2,
        hit: new Set(),
      })
      return
    }
    const pellets = g.id === 'riot' ? 10 : 1
    for (let i = 0; i < pellets; i++) {
      const angle = this.rand() * TAU,
        radius =
          (pellets > 1 && i === 0 ? 0 : Math.sqrt(this.rand())) *
          g.spread *
          (1 - (pellets > 1 ? 0.28 : 0.76) * p.aim) *
          (1 + 0.26 * p.move)
      const dir = direction(p.yaw + Math.cos(angle) * radius, p.pitch + Math.sin(angle) * radius)
      const wall = this.arena.trace(o, dir, g.reach)
      const hits = this.enemies
        .filter((z) => z.hp > 0)
        .map((z) => intersect(o, dir, z, g.id === 'arc' ? 0.23 : g.id === 'frost' ? 0.13 : 0))
        .filter((hit) => hit.t <= wall.t)
        .sort((a, b) => a.t - b.t)
      let end = along(o, dir, wall.t)
      if (g.id === 'frost') {
        if (hits.length) end = along(o, dir, hits[0].t)
        this.explode(end, 'ice', 3.52, g.damage)
      } else {
        for (const hit of hits) {
          const at = along(o, dir, hit.t)
          const multiplier = g.id === 'trident' && this.burst === 1 ? 2 : 1
          this.damage(
            hit.z,
            g.damage * this.power * multiplier,
            hit.head,
            at,
            dir,
            g.id === 'riot' ? 1.9 : g.recoil * 2,
            true,
            g.id === 'ace' ? 3 : 2.2,
          )
          if (g.id === 'arc') this.arc(hit.z, at, g)
          if (g.id !== 'needle') {
            end = at
            break
          }
        }
        if ((!hits.length || g.id === 'needle') && wall.axis >= 0) this.effect(end, 'spark')
      }
      const energy = g.id === 'needle' || g.id === 'arc' || g.id === 'frost'
      this.events.push({
        type: 'ray',
        b: end,
        color: energy ? g.color : '#ffd287',
        width: energy ? 0.038 : 0.012,
        arc: g.id === 'arc',
      })
    }
  }
  private arc(first: Zombie, at: Vec, g: Gun) {
    let a = at
    const seen = new Set([first])
    for (let i = 0; i < 4; i++) {
      let found: Zombie | undefined,
        best = 5.6
      for (const z of this.enemies) {
        const d = dist(a, z)
        if (seen.has(z) || z.hp <= 0 || d > best || !this.arena.clear(a, z, 0, 1.15)) continue
        best = d
        found = z
      }
      if (!found) break
      const b = body(found)
      seen.add(found)
      this.events.push({ type: 'ray', a, b, color: g.color, width: 0.038, arc: true })
      this.damage(found, g.damage * this.power * 0.77, false, b, { x: 0, y: 0, z: 0 }, 0, false)
      a = b
    }
  }
  private explode(at: Vec, fx: 'pulse' | 'nova' | 'ice', radius: number, power: number) {
    this.effect(at, fx, radius)
    this.sound(fx === 'ice' ? 'ricochet' : 'boom', at)
    this.player.shake += 0.26 * clamp(1 - dist(at, this.player) / 14, 0, 1)
    for (const z of this.enemies) {
      if (z.hp <= 0) continue
      const b = body(z)
      const r = Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z)
      if (
        r > radius ||
        (r > 1 &&
          !this.arena.clear({ x: at.x + (b.x - at.x) * 0.025, z: at.z + (b.z - at.z) * 0.025 }, b, 0, 1.38))
      )
        continue
      if (fx === 'ice') z.ice = 3
      const d = { x: (b.x - at.x) / (r || 1), y: 0, z: (b.z - at.z) / (r || 1) }
      this.damage(
        z,
        power * this.power * clamp(1.28 - r / radius, 0.38, 1),
        false,
        b,
        d,
        fx === 'ice' ? 1 : 12,
        true,
      )
    }
  }
  private projectiles(dt: number) {
    for (const orb of this.orbs) {
      const v = orb.velocity,
        pad = orb.type === 'razor' ? 0.116 : 0.13
      const collision = this.arena.trace(orb, v, dt, pad)
      let t = collision.t,
        stop = collision.axis >= 0
      orb.left -= dt
      const speed = Math.hypot(v.x, v.y, v.z)
      const d = { x: v.x / speed, y: v.y / speed, z: v.z / speed }
      if (orb.type === 'acid' || orb.type === 'flare') {
        if (sphereHit(orb, d, this.eye, 0.68) <= speed * t) {
          this.hurt(orb.damage, orb)
          stop = true
          if (!this.player.hp) return
        }
      } else {
        for (const z of this.enemies) {
          if (z.hp <= 0 || orb.hit.has(z.id)) continue
          const hit = intersect(orb, d, z, pad)
          if (hit.t > speed * t) continue
          if (orb.type === 'razor') {
            orb.hit.add(z.id)
            this.damage(z, this.power * orb.damage, hit.head, along(orb, d, hit.t), d, 3, true)
          } else {
            t = hit.t / speed
            stop = true
          }
        }
      }
      orb.x += t * v.x
      orb.y += t * v.y
      orb.z += t * v.z
      if (stop && orb.type === 'razor' && orb.bounces > 0) {
        if (collision.axis === 0) v.x *= -1
        else if (collision.axis === 1) v.y *= -1
        else v.z *= -1
        orb.x += v.x * 0.001
        orb.z += v.z * 0.001
        orb.y += v.y * 0.001
        orb.bounces--
        orb.hit.clear()
        this.effect(orb, 'spark')
        this.sound('ricochet', orb)
        stop = false
      }
      if (stop || orb.left <= 0) {
        if (orb.type === 'nova') this.explode(orb, 'nova', 4.8, orb.damage)
        else this.effect(orb, orb.type === 'acid' ? 'acid' : orb.type === 'flare' ? 'fire' : 'spark')
        orb.left = 0
      }
    }
    this.orbs = this.orbs.filter((o) => o.left > 0)
  }
  private damage(
    z: Zombie,
    damage: number,
    crit: boolean,
    point: Vec,
    d: Vec,
    push: number,
    show: boolean,
    critFactor = 2.2,
  ) {
    if (z.hp <= 0) return
    z.hp -= damage * (crit ? critFactor * (1 + 0.65 * this.count('crit')) : 1)
    const k = push / z.size ** 4
    z.pushX += d.x * k
    z.pushZ += d.z * k
    if (show || z.hp <= 0) {
      z.hit = 0.11
      this.lastHit = z
      this.effect(point, 'blood')
      if (!this.hit) this.sound(crit ? 'crit' : 'hit', z)
      this.crit = crit || (this.hit > 0 && this.crit)
      this.fatal = z.hp <= 0 || (this.hit > 0 && this.fatal)
      this.hit = 0.132
    }
    if (z.hp > 0) return
    z.hp = 0
    z.lastCrit = crit
    z.death = 0.001
    this.kills++
    if (crit) this.headshots++
    this.chain++
    this.bestChain = Math.max(this.chain, this.bestChain)
    this.streakTime = 3.1
    const value = Math.round(
      INFECTION[z.kind].points * (crit ? 1.5 : 1) * this.multiplier * this.difficulty.score,
    )
    this.score += value
    this.player.hp = Math.min(this.player.max, this.player.hp + 2 * this.count('heart'))
    this.events.push({ type: 'points', value, crit, p: head(z) })
    this.sound(this.chain % 4 === 0 ? 'combo' : 'dead', z)
    this.effect(body(z), 'down')
    if (z.kind === 'brute' || isBoss(z.kind) || this.kills % 5 === 0 || this.rand() < 0.055)
      this.drop(z, (this.player.hp < 50 && this.rand() < 0.72) || this.rand() < 0.36 ? 'med' : 'ammo')
  }
  private hurt(damage: number, from: Pt) {
    const p = this.player
    if (p.invuln > 0 || p.hp <= 0) return
    p.hp = Math.max(0, p.hp - Math.round(damage * this.difficulty.damage))
    p.invuln = 0.515
    p.shake += 0.75
    this.events.push({ type: 'hurt', dir: Math.atan2(from.x - p.x, p.z - from.z) })
    this.sound('hurt')
    if (!p.hp) {
      this.phase = 'lost'
      this.sound('lost')
    }
  }
  private prepare(z: Zombie, action: Zombie['action'], time: number) {
    z.action = action
    z.delay = z.wind = time
    z.dx = Math.sin(z.yaw)
    z.dz = Math.cos(z.yaw)
    if (action !== 'bite') this.sound('charge', z)
  }
  private strike(z: Zombie, r: number) {
    const p = this.player,
      k = INFECTION[z.kind]
    const reach = 1.39 * z.size + 0.34
    z.anim = 0.42
    switch (z.action) {
      case 'bite':
        if (r < reach && this.arena.clear(z, p, 0, 0.85)) this.hurt(k.damage, z)
        z.cd = 1.12
        break
      case 'spit': {
        const o = head(z),
          target = this.eye
        const dx = target.x - o.x,
          dy = target.y - o.y,
          dz = target.z - o.z
        const volley = z.kind === 'usher'
        const scale = (volley ? 10.4 : 8.6) / Math.hypot(dx, dy, dz)
        const count = volley ? (z.hp < z.max * 0.45 ? 3 : 2) : 0
        for (let i = -count; i <= count; i++) {
          const a = i * 0.187,
            cs = Math.cos(a),
            sn = Math.sin(a)
          const velocity = { x: (dx * cs + dz * sn) * scale, y: dy * scale, z: (dz * cs - dx * sn) * scale }
          this.orbs.push({
            ...o,
            id: ++this.nextId,
            type: volley ? 'flare' : 'acid',
            damage: volley ? 18 : 15,
            velocity,
            left: 3.5,
            hit: new Set(),
            bounces: 0,
          })
        }
        this.sound(volley ? 'boom' : 'spit', z)
        z.cd = volley ? 1.82 : 3.07
        break
      }
      case 'slam':
        this.effect({ ...z, y: 0.12 }, 'slam', 5.25)
        this.sound('slam', z)
        if (r < 5.25 && this.arena.clear(z, p, 0, 0.85)) this.hurt(32, z)
        z.cd = 2.9
        z.stun = 0.72
        break
      case 'rush':
        z.rush = 0.9
        z.cd = 2.5
        break
    }
  }
  private ai(z: Zombie, dt: number) {
    if (z.hp <= 0) {
      z.death += dt
      return
    }
    const p = this.player,
      r = dist(p, z),
      boss = isBoss(z.kind),
      rad = zRadius(z)
    z.hit = Math.max(0, z.hit - dt)
    z.ice = Math.max(0, z.ice - dt)
    if (z.burn > 0) {
      z.burn = Math.max(0, z.burn - dt)
      this.damage(z, dt * 31 * this.power, false, body(z), { x: 0, y: 0, z: 0 }, 0, false)
      if (!z.hp) return
    }
    if (Math.abs(z.pushX) + Math.abs(z.pushZ) > 0.015) {
      this.arena.slide(z, z.pushX * dt, z.pushZ * dt, rad)
      z.pushX *= Math.exp(-dt * 10)
      z.pushZ *= Math.exp(-dt * 10)
    }
    const delta = dt * (z.ice > 0 ? (boss ? 0.74 : 0.32) : 1)
    z.anim = Math.max(0, z.anim - delta)
    z.cd = Math.max(0, z.cd - delta)
    z.stun = Math.max(0, z.stun - delta)
    if (z.stun > 0) return
    if (z.rush > 0) {
      const x = z.x,
        y = z.z
      this.arena.slide(z, z.dx * delta * 13.8, z.dz * delta * 13.8, rad)
      if (r < 1.52) this.hurt(31, z)
      z.rush -= delta
      z.phase += delta * 18
      if (z.rush <= 0 || Math.hypot(z.x - x, z.z - y) < delta * 9) {
        z.rush = 0
        z.stun = 0.86
        this.sound('slam', z)
      }
      return
    }
    if (z.wind > 0) {
      z.wind = Math.max(0, z.wind - delta)
      z.moving = 0
      if (z.wind === 0) this.strike(z, r)
      return
    }
    const near = r < 1.17 * z.size + 0.24
    const sees = this.arena.clear(z, p, 0, 1.35)
    const target = near ? p : (rad > 0.39 ? this.bigFlow : this.flow).target(z, p)
    const yaw = Math.atan2(target.x - z.x, target.z - z.z)
    const turn = yaw - z.yaw
    z.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 11)
    if (z.cd <= 0 && sees) {
      z.yaw = Math.atan2(p.x - z.x, p.z - z.z)
      if (boss && r < 4.45) {
        this.prepare(z, 'slam', 1.04)
        return
      }
      if (z.kind === 'usher' && r < 19.5) {
        this.prepare(z, 'spit', 1.09)
        return
      }
      if (boss && r < 15.5 && this.arena.clear(z, p, rad)) {
        this.prepare(z, 'rush', 0.91)
        return
      }
      if (near && this.arena.clear(z, p, 0, 0.85)) {
        this.prepare(z, 'bite', z.kind === 'sprinter' ? 0.24 : 0.43)
        return
      }
      if (z.kind === 'bloater' && r < 17) {
        this.prepare(z, 'spit', 0.76)
        return
      }
      z.yaw = yaw
    }
    const stay =
      (near && sees && this.arena.clear(z, p, 0, 0.85)) || (z.kind === 'bloater' && sees && r < 12 && r > 4)
    const velocity = delta * z.speed * (z.anim > 0 ? 0.23 : 1) * (boss && z.hp < z.max * 0.45 ? 1.55 : 1)
    z.moving = approach(z.moving, stay ? 0 : 1, 10, dt)
    z.phase += delta * (1.8 + z.moving * z.speed * 2.42)
    if (!stay) this.arena.slide(z, Math.sin(yaw) * velocity, Math.cos(yaw) * velocity, rad)
  }
  private separate() {
    const p = this.player,
      zs = this.enemies
    for (let i = 0; i < zs.length; i++) {
      const a = zs[i]
      if (!a.hp) continue
      const ra = zRadius(a)
      for (let j = i + 1; j < zs.length; j++) {
        const b = zs[j]
        if (!b.hp || Math.abs(a.x - b.x) > 1.15 || Math.abs(a.z - b.z) > 1.15) continue
        const r = dist(a, b),
          spacing = ra + zRadius(b) + 0.08
        if (r >= spacing) continue
        const k = (0.36 * (spacing - r)) / (r || 1),
          dx = (a.x - b.x) * k,
          dz = (a.z - b.z) * k
        this.arena.slide(a, dx, dz, ra)
        this.arena.slide(b, -dx, -dz, zRadius(b))
      }
      const r = dist(a, p),
        spacing = ra + 0.53
      if (!p.dash && r < spacing) {
        const k = (spacing - r) / (r || 1)
        const dx = (a.x - p.x) * k,
          dz = (a.z - p.z) * k
        this.arena.slide(a, dx * 0.68, dz * 0.68, ra)
        this.arena.slide(p, -dx * 0.32, -dz * 0.32, 0.34)
      }
    }
  }
  private loot(dt: number) {
    const p = this.player
    for (const drop of this.drops) {
      drop.life -= dt
      if (dist(drop, p) > 1.48) continue
      if (drop.type === 'med') {
        if (p.hp === p.max) continue
        this.notice('+' + Math.min(p.max - p.hp, 35) + ' HP', '#82ffae')
        p.hp = clamp(p.hp + 35, 0, p.max)
      } else {
        if (this.weapons.every((a, i) => a.stock === GUNS[i].stock)) continue
        this.weapons.forEach((a, i) => {
          a.stock = Math.min(GUNS[i].stock, a.stock + Math.ceil(GUNS[i].stock * 0.34))
        })
        this.notice('Ammo   /   All weapons', '#ffd272')
      }
      drop.life = 0
      this.sound('pickup')
    }
    this.drops = this.drops.filter((d) => d.life > 0)
  }
  tick(dt: number, input: Input) {
    if (this.phase !== 'fight' && this.phase !== 'cleared') return
    this.time += dt
    this.waveTime += dt
    this.move(dt, input)
    this.shoot(dt, input)
    this.streakTime = Math.max(0, this.streakTime - dt)
    if (!this.streakTime) this.chain = 0
    this.projectiles(dt)
    if (!this.player.hp) return
    this.loot(dt)
    this.flow.update(this.player)
    this.bigFlow.update(this.player)
    for (const z of this.enemies) {
      this.ai(z, dt)
      if (!this.player.hp) return
    }
    this.separate()
    this.enemies = this.enemies.filter((z) => z.death < 1.55)
    if (this.phase === 'cleared') {
      this.clearTime -= dt
      if (this.clearTime <= 0) {
        if (!this.endless && this.wave === SHIFT_LENGTH) {
          this.phase = 'won'
          this.sound('victory')
        } else this.draft()
      }
      return
    }
    this.nextSpawn -= dt
    if (this.queue.length && this.nextSpawn <= 0 && this.enemies.length < 26) {
      this.spawn(this.queue.shift()!)
      this.nextSpawn = Math.max(0.32, 1.42 - 0.145 * this.wave) * (0.68 + this.rand() * 0.62)
    }
    this.roar -= dt
    if (this.roar <= 0) {
      let nearest: Zombie | undefined
      for (const z of this.enemies)
        if (z.hp > 0 && (!nearest || dist(z, this.player) < dist(nearest, this.player))) nearest = z
      if (nearest) this.sound('growl', nearest)
      this.roar = 1.6 + this.rand() * 2.1
    }
    if (!this.left) this.clearWave()
  }
}
