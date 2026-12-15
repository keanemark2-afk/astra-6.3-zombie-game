import {
  isBoss,
  BREAK_SECONDS,
  bossWave,
  DIFFICULTY,
  GUNS,
  STARTER,
  INFECTION,
  PERKS,
  SHIFT_LENGTH,
  type Gun,
  type Kind,
  type Perk,
} from './content'
import { Shop, prices, killReward, streakBonus, waveBonus, STORE, SUPPLIES } from './shop'
import { VAULT, WEST } from './west'
import { stockCases, type Cache } from './loot'
import { skyRoute, top, payout } from './heights'
import { advance, crossing, guestDoors, storey, type Crossing, type RoomDoor } from './motel'
import { Flow, MOTEL, Z, type Layout } from './arena'
import {
  flinch,
  howlRadius,
  leapDuration,
  leapRadius,
  lift,
  react,
  slamRadius,
  healRadius,
  rootsRadius,
  pulseRange,
  pulseSpeed,
  rushTime,
  plated,
} from './reactions'
import { along, approach, clamp, direction, dist, rng, sphereHit, TAU, type Pt, type Vec } from './math'

export interface Input {
  forward: number
  strafe: number
  fire: boolean
  aim: boolean
  sprint: boolean
  dash: boolean
  interact?: boolean
  reload: boolean
}
export function idle(): Input {
  return { forward: 0, strafe: 0, fire: false, aim: false, sprint: false, dash: false, reload: false }
}
export type Zombie = Vec & {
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
  action:
    | 'bite'
    | 'spit'
    | 'slam'
    | 'rush'
    | 'leap'
    | 'howl'
    | 'mend'
    | 'roots'
    | 'beat'
    | 'drain'
    | 'blink'
    | 'flare'
    | 'call'
    | 'echo'
  mark?: Vec
  climb?: Crossing
  calls?: number
  anim: number
  cd: number
  rush: number
  leap: number
  reach: number
  frenzy: number
  dx: number
  dz: number
  pushX: number
  pushZ: number
  burn: number
  ice: number
  stun: number
  hit: number
  hits: number
  zone: 'head' | 'chest' | 'leg' | 'gut'
  side: number
  front: number
  force: number
  death: number
  lastCrit: boolean
  moving: number
}
export type Drop = Vec & { type: 'med' | 'ammo'; life: number; id: number }
export type Orb = Vec & {
  velocity: Vec
  type: 'nova' | 'rocket' | 'swarm' | 'void' | 'acid' | 'razor' | 'flare'
  damage: number
  left: number
  bounces: number
  hit: Set<number>
  id: number
}
export type Sfx =
  | 'reload'
  | 'pump'
  | 'loaded'
  | 'swap'
  | 'dead'
  | 'hit'
  | 'dash'
  | 'door'
  | 'rung'
  | 'jump'
  | 'land'
  | 'combo'
  | 'growl'
  | 'pickup'
  | 'search'
  | 'boom'
  | 'slam'
  | 'spit'
  | 'charge'
  | 'inhale'
  | 'snarl'
  | 'howl'
  | 'pounce'
  | 'mend'
  | 'roots'
  | 'beat'
  | 'rattle'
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
      fx:
        | 'blood'
        | 'head'
        | 'howl'
        | 'pounce'
        | 'mend'
        | 'roots'
        | 'down'
        | 'dust'
        | 'spark'
        | 'acid'
        | 'nova'
        | 'rocket'
        | 'void'
        | 'sonic'
        | 'ice'
        | 'fire'
        | 'pulse'
        | 'slam'
      radius?: number
      floor?: number
      direction?: Vec
    }
  | { type: 'points'; value: number; credits: number; crit: boolean; p: Vec }
  | { type: 'notice'; message: string; color?: string }
  | { type: 'hurt'; dir: number }
export type Phase = 'fight' | 'cleared' | 'draft' | 'won' | 'lost'
type Contact = { z: Zombie; t: number; head: boolean }
export const eyeHeight = 1.56
export function head(z: Zombie): Vec {
  const fast = z.kind === 'sprinter' || z.kind === 'leaper' || z.kind === 'skater'
  const jolt = flinch(z)
  const s = z.size,
    lateral = z.side * jolt * 0.09 * s,
    f = ((fast ? 0.34 : 0.21) - (z.zone === 'gut' ? -0.18 : 0.12) * jolt * z.front) * s
  const nod = Math.cos(z.phase * 2) * 0.034 * z.moving - (fast ? 0.09 : 0)
  return {
    x: z.x + Math.sin(z.yaw) * f + Math.cos(z.yaw) * lateral,
    y: z.y + lift(z) + (1.638 + nod - (z.zone === 'leg' ? 0.16 : 0.03) * jolt) * s,
    z: z.z + Math.cos(z.yaw) * f - Math.sin(z.yaw) * lateral,
  }
}
export function body(z: Zombie): Vec {
  return { x: z.x, y: z.y + lift(z) + 1.08 * z.size, z: z.z }
}
export const zRadius = (z: Zombie) => 0.325 * z.size
function intersect(o: Vec, d: Vec, z: Zombie, pad = 0): Contact {
  const s = z.size,
    wide = z.kind === 'brute' || z.kind === 'shell' || isBoss(z.kind)
  const ht = sphereHit(o, d, head(z), 0.231 * s + pad)
  const base = z.y + lift(z)
  const at = (h: number) => ({ x: z.x, y: Math.max(z.y + 0.16, base + s * h), z: z.z })
  let t = sphereHit(o, d, at(1.163), (wide ? 0.396 : 0.329) * s + pad)
  t = Math.min(t, sphereHit(o, d, at(0.79), (wide ? 0.32 : 0.29) * s + pad))
  for (const k of [0.46, 0.19]) t = Math.min(t, sphereHit(o, d, at(k), 0.236 * s + pad))
  return { z, t: Math.min(ht, t), head: ht !== Infinity && ht < t + 0.07 }
}

export class Game {
  phase: Phase = 'fight'
  player = {
    x: 0,
    y: 0,
    z: 9.5,
    yaw: 0,
    pitch: -0.025,
    hp: 100,
    armor: 0,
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
  readonly arena: Layout
  readonly panels: RoomDoor[]
  trip?: Crossing
  slot: number
  previous = STARTER
  shop = new Shop()
  weapons = GUNS.map((g) => ({ rounds: g.capacity, stock: g.stock }))
  perks: Perk[] = []
  choices: (typeof PERKS)[number][] = []
  enemies: Zombie[] = []
  drops: Drop[] = []
  caches: Cache[] = []
  private lootRoll: () => number
  orbs: Orb[] = []
  beats: (Vec & { radius: number; passed: boolean })[] = []
  events: GameEvent[] = []
  wave = 1
  endless = false
  time = 0
  waveTime = 0
  score = 0
  earned = 0
  vaultTime = 0
  kills = 0
  summons = 0
  detonations = 0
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
  breakLeft = 0
  readonly relays: number[] = [0, 0, 0, 0]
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
    slot = STARTER,
    seed = (Math.random() * 2 ** 32) >>> 0,
    readonly layout: Layout = MOTEL,
  ) {
    // Keep each run's moving doors separate from the reusable scenery and
    // flow graph. Enemies can plan paths to a shut door and trigger it on approach.
    this.panels = layout.multi ? guestDoors() : []
    this.arena = layout.multi ? { ...layout, ...layout.collision(this.panels) } : layout
    this.flow = new Flow(0.405, layout)
    this.bigFlow = new Flow(0.57, layout)
    this.difficulty = DIFFICULTY[difficulty]
    this.slot = this.shop.owns(slot) ? slot : STARTER
    this.rand = rng(seed)
    this.lootRoll = rng(seed ^ 0x7a33e4)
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
    return { x: p.x, y: p.y + eyeHeight, z: p.z }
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
  private effect(p: Vec, fx: Extract<GameEvent, { type: 'burst' }>['fx'], radius?: number, floor?: number) {
    this.events.push({ type: 'burst', p: { x: p.x, y: p.y, z: p.z }, fx, radius, floor })
  }
  private begin() {
    this.breakLeft = 0
    this.choices = []
    this.phase = 'fight'
    this.waveTime = 0
    this.vaultTime = 0
    this.enemies = []
    this.orbs = []
    this.beats = []
    const w = this.wave
    if ((w - 1) % 3 === 0) {
      this.caches = stockCases(this.arena.sites, this.lootRoll)
      if (w > 1) this.notice('Loot cases restocked', '#89ddff')
    }
    const n = Math.min(65, [0, 9, 14, 20, 26, 33, 33][w] ?? 32 + w * 2)
    this.queue = Array.from({ length: n }, (_, i): Kind => {
      if (w % SHIFT_LENGTH === 0 && i === 0) return this.arena.theme === 'cinema' ? 'usher' : 'manager'
      if (w % SHIFT_LENGTH === 5 && i === 0) return this.arena.multi ? 'warden' : 'conductor'
      if (w >= 2 && i % 15 === 10) return 'shade'
      if (w >= 3 && i % 18 === 12) return 'cinder'
      if (w >= 4 && i % 19 === 14) return 'siphon'
      if (bossWave(w) && i === 0) return this.arena.multi ? 'keeper' : 'headliner'
      if (w >= 2 && i % 13 === 7) return 'skater'
      if (w >= 3 && i % 17 === 5) return 'medic'
      if (w >= 4 && i % 14 === 8) return 'shell'
      if (w >= 3 && i % 16 === 6) return 'siren'
      if (w >= 2 && i % (w >= 5 ? 8 : 12) === 4) return 'leaper'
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
    this.sound(bossWave(w) ? 'boss' : 'wave')
  }
  private spawn(kind: Kind, pos?: Pt) {
    const p = this.player,
      def = INFECTION[kind]
    if (!pos) {
      // Keep the opening waves local and let later spawns follow players into the side streets.
      const nearby = this.arena.doors.filter((d) =>
        p.z >= Z || p.x < WEST.entry + 9 ? dist(d, p) < 34 : d.x >= WEST.entry && d.z <= Z,
      )
      const valid = nearby.filter((d) => dist(d, p) > 10 && !this.enemies.some((z) => dist(d, z) < 1.2))
      const list = valid.length ? valid : nearby.filter((d) => dist(d, p) > 7)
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
      y: pos.y ?? 0,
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
      leap: 0,
      reach: 0,
      frenzy: 0,
      dx: 0,
      dz: 0,
      pushX: 0,
      pushZ: 0,
      ice: 0,
      burn: 0,
      hit: 0,
      hits: 0,
      zone: 'chest',
      side: 1,
      front: 1,
      force: 1,
      death: 0,
      lastCrit: false,
      stun: 0,
      moving: 1,
    })
  }
  private drop(p: Pt, type: Drop['type']) {
    if (this.drops.length < 16 && this.arena.free(p, 0.17))
      this.drops.push({ x: p.x, y: p.y ?? 0, z: p.z, id: ++this.nextId, type, life: 34 })
  }
  private reward(credits: number) {
    this.earned += credits
    this.shop.credits += credits
  }
  get nearbyCase() {
    if (this.trip || (this.phase !== 'fight' && this.phase !== 'cleared')) return
    const p = this.player
    return this.caches.find(
      (c) =>
        c.openedAt === undefined &&
        Math.abs(c.y - p.y) < 1.2 &&
        dist(c, p) <= 2.25 &&
        this.arena.visible(this.eye, { x: c.x, y: c.y + 0.32, z: c.z }),
    )
  }
  get terminal() {
    if (this.trip || (!this.onBreak && this.phase !== 'fight')) return
    const p = this.player
    if (p.y !== -storey && p.y !== top) return
    return this.arena.blocks.find(
      (b) => dist(p, b.station) < 2.18 && this.arena.visible(this.eye, { ...b.station, y: p.y + 1.67 }),
    )
  }
  get canUse() {
    return !!(this.nearbyCase || this.terminal)
  }
  private operate() {
    const b = this.terminal
    if (!b) return
    const state = this.relays[b.i]
    if (state === 2) {
      this.notice(b.name + ' signal sent')
      return
    }
    if (this.player.y === -storey) {
      this.relays[b.i] = 1
      this.notice(b.name + ' powered   /   Transmit on roof', '#81fff0')
      this.sound('loaded')
    } else if (!state) this.notice(b.name + ' offline   /   Restore power in B1', '#ffcd74')
    else {
      this.relays[b.i] = 2
      this.reward(payout)
      this.player.armor = Math.min(50, this.player.armor + 15)
      this.notice(b.name + ' online   /   +' + payout + ' CR & armor', '#76ff9e')
      this.sound('pickup')
    }
  }
  private search() {
    const c = this.nearbyCase
    if (!c) return this.operate()
    c.openedAt = this.time
    const p = this.player
    let reward = ''
    switch (c.contents) {
      case 'ammo': {
        let rounds = 0
        for (const [i, a] of this.weapons.entries()) {
          if (!this.shop.owns(i) || !Number.isFinite(a.stock)) continue
          const extra = Math.min(GUNS[i].stock - a.stock, Math.ceil(GUNS[i].stock * 0.25))
          rounds += extra
          a.stock += extra
        }
        if (rounds) reward = '+' + rounds + ' ammo'
        break
      }
      case 'med': {
        const heal = Math.min(20, p.max - p.hp)
        p.hp += heal
        if (heal) reward = '+' + heal + ' HP'
        break
      }
      case 'armor': {
        const armor = Math.min(15, 50 - p.armor)
        p.armor += armor
        if (armor) reward = '+' + armor + ' armor'
        break
      }
    }
    const credits = c.credits + (!reward && c.contents !== 'credits' ? 3 : 0)
    this.reward(credits)
    this.notice((reward ? reward + '   /   ' : 'Loot   /   ') + '+' + credits + ' CR', '#94e2ff')
    this.sound('search')
  }
  get vaultActive() {
    return this.phase === 'fight' && this.vaultTime < VAULT.seconds
  }
  private capture(dt: number) {
    if (!this.vaultActive) return
    if (this.player.y !== 0 || dist(this.player, VAULT) > VAULT.radius) {
      this.vaultTime = 0
      return
    }
    this.vaultTime += dt
    if (this.vaultTime >= VAULT.seconds - 1e-9) {
      this.vaultTime = VAULT.seconds
      this.reward(VAULT.credits)
      this.notice('Vault secured   +' + VAULT.credits + ' CR', '#74ffb9')
      this.sound('pickup')
    }
  }
  private clearWave() {
    const bonus = waveBonus(this.wave)
    this.reward(bonus)
    this.notice('Wave bonus   +' + bonus + ' CR', '#ffce71')
    this.clearTime = 1.45
    this.phase = 'cleared'
    this.breakLeft = this.onBreak ? BREAK_SECONDS : 0
    this.orbs = []
    this.beats = []
    this.chain = 0
    this.streakTime = 0
    this.sound('clear')
  }
  get onBreak() {
    return this.phase === 'cleared' && (this.endless || this.wave !== SHIFT_LENGTH)
  }
  countDown(dt: number) {
    if (!this.breakLeft || (!this.onBreak && this.phase !== 'draft')) return false
    this.breakLeft = Math.max(0, this.breakLeft - dt)
    if (this.breakLeft > 1e-8) return false
    this.finishBreak()
    const perk = this.choices[0]
    this.choose(0)
    this.notice('Auto perk   /   ' + perk.name, '#82ffce')
    return true
  }
  finishBreak() {
    if (this.onBreak) this.draft()
  }
  get atShop() {
    const { x, y, z } = this.player
    return (
      (this.phase === 'fight' || this.phase === 'cleared') &&
      y === 0 &&
      Math.abs(x) < STORE.halfWidth - 0.2 &&
      z >= STORE.front &&
      z < STORE.counter
    )
  }
  needsSupply(index: number) {
    const p = this.player
    switch (SUPPLIES[index]?.id) {
      case 'armor':
        return p.armor < 50
      case 'med':
        return p.hp < p.max
      case 'ammo':
        return this.weapons.some(
          (a, i) =>
            this.shop.owns(i) && isFinite(a.stock) && (a.rounds < GUNS[i].capacity || a.stock < GUNS[i].stock),
        )
      default:
        return false
    }
  }
  purchase(index: number) {
    if (!this.atShop) return false
    if (index < GUNS.length) return this.shop.buy(index)
    const i = index - GUNS.length
    const item = SUPPLIES[i]
    if (!item || !this.needsSupply(i) || this.shop.credits < item.price) return false
    this.shop.credits -= item.price
    const p = this.player
    if (item.id === 'med') p.hp = Math.min(p.max, p.hp + 50)
    if (item.id === 'armor') p.armor = 50
    if (item.id === 'ammo') {
      this.reloadLeft = 0
      this.weapons.forEach((a, slot) => {
        if (this.shop.owns(slot)) {
          a.rounds = GUNS[slot].capacity
          a.stock = GUNS[slot].stock
        }
      })
    }
    return true
  }
  sell(slot: number) {
    if (!this.atShop || !this.shop.sell(slot)) return false
    if (slot === this.slot) this.equip(STARTER)
    if (slot === this.previous) this.previous = STARTER
    this.weapons[slot] = { rounds: GUNS[slot].capacity, stock: GUNS[slot].stock }
    return true
  }
  returnToBreak() {
    if (this.phase === 'draft') this.phase = 'cleared'
  }
  private draft() {
    this.phase = 'draft'
    // Walking back to the counter must keep the original perk roll.
    if (this.choices.length) return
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
      this.breakLeft = BREAK_SECONDS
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
    p.hp = Math.min(p.max, p.hp + 10)
    p.invuln = 0.75
    p.dashCD = 0
    this.reloadLeft = 0
    this.cooldown = 0
    this.trigger = 0
    this.burst = 0
    this.spin = 0
    this.weapons.forEach((a, i) => {
      a.rounds = GUNS[i].capacity
      a.stock = Math.min(GUNS[i].stock, a.stock + Math.ceil(GUNS[i].stock * 0.16))
    })
    this.wave++
    this.begin()
  }
  cycle(step: 1 | -1) {
    for (let i = 1; i < GUNS.length; i++) {
      const slot = (this.slot + i * step + GUNS.length) % GUNS.length
      if (this.shop.owns(slot)) return this.equip(slot)
    }
  }
  equip(slot: number) {
    if (slot === this.slot || !GUNS[slot]) return
    if (!this.shop.owns(slot)) {
      const gun = GUNS[slot]
      this.notice(gun.name + '   /   Shop   ' + prices[gun.id] + ' CR', '#ffce71')
      return
    }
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
  get route() {
    if (this.trip) return
    return skyRoute(this.arena.sky, this.player) ?? (this.layout.multi ? crossing(this.player) : undefined)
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
    const route = (cmd.interact || cmd.dash) && this.route
    if (route) {
      this.trip = { ...route, from: { x: p.x, y: p.y, z: p.z }, elapsed: 0 }
      p.dash = p.vx = p.vz = p.move = 0
      this.sound(route.action === 'jump' ? 'jump' : 'rung')
    }
    if (this.trip) {
      const trip = this.trip
      const rung = Math.floor(trip.elapsed * 5)
      if (advance(p, trip, dt)) {
        this.trip = undefined
        p.shake += 0.26
        this.sound('land')
      } else if (trip.action !== 'jump' && Math.floor(trip.elapsed * 5) !== rung) this.sound('rung')
      return
    }
    if (cmd.dash && !p.dashCD) {
      p.dashCD = this.dashTime
      p.dash = 0.157
      p.invuln = Math.max(p.invuln, 0.29)
      const scale = Math.hypot(x, z)
      p.dx = scale > 0.01 ? x / scale : -Math.sin(p.yaw)
      p.dz = scale > 0.01 ? z / scale : -Math.cos(p.yaw)
      this.sound('dash')
      if (this.count('pulse')) this.explode({ ...p, y: p.y + 0.8 }, 'pulse', 4.8, 155)
    }
    const weight =
      this.gun.id === 'buzz'
        ? 1.14
        : ['gale', 'nova', 'rocket', 'swarm', 'void'].includes(this.gun.id)
          ? 0.86
          : 1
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
    const cycle = (0.68 * g.interval) / this.rate
    if (g.pump && this.cooldown > cycle && this.cooldown - dt <= cycle) this.sound('pump')
    this.cooldown = Math.max(-dt, this.cooldown - dt)
    if (cmd.fire) this.trigger = 0.116
    else {
      this.trigger = Math.max(0, this.trigger - dt)
      this.dry = false
    }
    if (cmd.reload) this.reload()
    if (g.pump && a.rounds && this.trigger) this.reloadLeft = 0
    if (this.reloadLeft > 0) {
      this.reloadLeft = Math.max(0, this.reloadLeft - dt)
      if (!this.reloadLeft) {
        const take = Math.min(a.stock, g.pump ? 1 : g.capacity - a.rounds)
        a.rounds += take
        a.stock -= take
        this.sound('loaded')
        if (g.pump && a.stock && a.rounds < g.capacity && !this.trigger) this.reloadLeft = this.reloadTime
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
          r = Math.hypot(dist(z, p), b.y - o.y)
        if (z.hp <= 0 || r > g.reach || !this.arena.visible(o, b)) continue
        const projection = (b.x - o.x) * d.x + (b.y - o.y) * d.y + (b.z - o.z) * d.z
        if (projection > r * 0.955 - 0.22) {
          z.burn = 2.2
          this.damage(z, g.damage * this.power, false, b, d, 0.25, false)
        }
      }
      this.effect(along(o, d, Math.min(2, this.arena.trace(o, d, 2).t)), 'fire')
      return
    }
    if (g.id === 'nova' || g.id === 'razor' || g.id === 'rocket' || g.id === 'swarm' || g.id === 'void') {
      const speed = { nova: 23, razor: 32, rocket: 39, swarm: 30, void: 19 }[g.id]
      for (const offset of g.id === 'swarm' ? [-1, 0, 1] : [0]) {
        const v = offset ? direction(p.yaw + offset * g.spread, p.pitch) : d
        this.orbs.push({
          ...o,
          id: ++this.nextId,
          type: g.id,
          damage: g.damage,
          velocity: { x: v.x * speed, y: v.y * speed, z: v.z * speed },
          left: g.reach / speed,
          bounces: 2,
          hit: new Set(),
        })
      }
      return
    }
    const pellets = g.pellets ?? 1
    const electric = g.id === 'arc' || g.id === 'storm'
    const pierce = g.id === 'needle' || g.id === 'prism'
    const finisher = g.id === 'magnum' && this.ammo.rounds === 0
    const sonic = g.id === 'echo' && this.ammo.rounds % 5 === 0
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
        .map((z) => intersect(o, dir, z, electric ? 0.23 : g.id === 'frost' ? 0.13 : 0))
        .filter((hit) => hit.t <= wall.t)
        .sort((a, b) => a.t - b.t)
      let end = along(o, dir, wall.t)
      if (g.id === 'frost' || g.id === 'comet' || sonic) {
        if (hits.length) end = along(o, dir, hits[0].t)
        const at = hits.length ? end : along(o, dir, Math.max(0, wall.t - 0.01))
        if (sonic) this.explode(at, 'sonic', 2.9, g.damage * 2)
        else if (g.id === 'comet') this.explode(at, 'rocket', 2.4, g.damage)
        else this.explode(at, 'ice', 3.52, g.damage)
      } else {
        for (const [index, hit] of hits.entries()) {
          const at = along(o, dir, hit.t)
          const multiplier =
            finisher || (g.id === 'trident' && this.burst === 1) ? 2 : g.id === 'eagle' && index === 1 ? 0.5 : 1
          this.damage(
            hit.z,
            g.damage * this.power * multiplier,
            hit.head,
            at,
            dir,
            pellets > 1 ? 1.9 : g.recoil * 2,
            true,
            g.id === 'ace' ? 3 : 2.2,
          )
          if (electric) this.arc(hit.z, at, g)
          if (g.id === 'leech') p.hp = Math.min(p.max, p.hp + 3)
          if (g.id === 'ember') hit.z.burn = 2.8
          if (g.id === 'prism') hit.z.ice = 1.25
          if (g.id === 'whiteout') hit.z.ice = 2
          if (!pierce && !(g.id === 'eagle' && index === 0)) {
            end = at
            break
          }
        }
        if ((!hits.length || pierce || (g.id === 'eagle' && hits.length < 2)) && wall.axis >= 0)
          this.effect(end, 'spark')
      }
      const energy =
        pierce ||
        electric ||
        sonic ||
        finisher ||
        ['frost', 'whiteout', 'leech', 'ember', 'comet'].includes(g.id)
      this.events.push({
        type: 'ray',
        b: end,
        color: energy ? g.color : '#ffd287',
        width: energy ? 0.038 : 0.012,
        arc: electric,
      })
    }
  }
  private arc(first: Zombie, at: Vec, g: Gun) {
    let a = at
    const seen = new Set([first])
    for (let i = 0; i < (g.id === 'storm' ? 2 : 4); i++) {
      let found: Zombie | undefined,
        best = 5.6
      for (const z of this.enemies) {
        const d = Math.hypot(dist(a, z), a.y - body(z).y)
        if (seen.has(z) || z.hp <= 0 || d > best || !this.arena.visible(a, body(z))) continue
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
  private explode(
    at: Vec,
    fx: 'pulse' | 'nova' | 'rocket' | 'void' | 'sonic' | 'ice',
    radius: number,
    power: number,
  ) {
    this.effect(at, fx, radius)
    this.sound(fx === 'ice' ? 'ricochet' : 'boom', at)
    this.player.shake += 0.26 * clamp(1 - dist(at, this.player) / 14, 0, 1)
    for (const z of this.enemies) {
      if (z.hp <= 0) continue
      const b = body(z)
      const r = Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z)
      if (r > radius || !this.arena.visible(at, b)) continue
      if (fx === 'ice') z.ice = 3
      if (fx === 'void' || fx === 'sonic') z.stun = isBoss(z.kind) ? 0.15 : 0.8
      const d = { x: (b.x - at.x) / (r || 1), y: 0, z: (b.z - at.z) / (r || 1) }
      this.damage(
        z,
        power * this.power * clamp(1.28 - r / radius, 0.38, 1),
        false,
        b,
        d,
        fx === 'void' ? -Math.min(17, r * 5) : fx === 'sonic' ? 2 : fx === 'ice' ? 1 : 12,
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
        if (orb.type === 'rocket' || orb.type === 'swarm')
          this.explode(orb, 'rocket', orb.type === 'rocket' ? 6 : 3.5, orb.damage)
        else if (orb.type === 'void') this.explode(orb, 'void', 7, orb.damage)
        else if (orb.type === 'nova') this.explode(orb, 'nova', 4.8, orb.damage)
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
    const shell = plated(z)
    if (shell && !crit && show) damage *= 0.42
    z.hp -= damage * (crit ? critFactor * (1 + 0.65 * this.count('crit')) : 1)
    if (shell && !plated(z)) {
      this.effect(body(z), 'ice', 0.72)
      this.sound('rattle', z)
      z.stun = 0.47
    }
    const k = push / z.size ** 4
    z.pushX += d.x * k
    z.pushZ += d.z * k
    if (show || z.hp <= 0 || (!z.hit && damage >= 2)) react(z, point, d, crit, damage)
    if (show || z.hp <= 0) {
      this.lastHit = z
      this.events.push({ type: 'burst', p: point, fx: crit ? 'head' : 'blood', direction: d })
      if (!this.hit || (crit && !this.crit)) this.sound(crit ? 'crit' : 'hit', z)
      if (
        crit &&
        z.hp > 0 &&
        z.wind > 0 &&
        (z.action === 'leap' ||
          z.action === 'howl' ||
          z.action === 'mend' ||
          z.action === 'drain' ||
          z.action === 'blink' ||
          z.action === 'flare' ||
          z.kind === 'skater')
      ) {
        z.wind = 0
        z.stun = 0.61
        z.cd = 1.8
        this.notice('Interrupted', '#83ffee')
      }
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
    const credits = killReward(z.kind, crit)
    const bonus = streakBonus(this.chain)
    if (bonus) this.notice(this.chain + ' streak   +' + bonus + ' CR', '#ffce71')
    this.reward(credits + bonus)
    this.score += value
    this.player.hp = Math.min(this.player.max, this.player.hp + 2 * this.count('heart'))
    this.events.push({ type: 'points', value, credits, crit, p: head(z) })
    this.sound(bonus ? 'combo' : 'dead', z)
    this.effect(body(z), 'down', undefined, z.y)
    if (z.kind === 'brute' || isBoss(z.kind) || this.kills % 8 === 0 || this.rand() < 0.025)
      this.drop(z, (this.player.hp < 50 && this.rand() < 0.72) || this.rand() < 0.36 ? 'med' : 'ammo')
  }
  private hurt(damage: number, from: Pt) {
    const p = this.player
    if (p.invuln > 0 || p.hp <= 0) return
    const incoming = Math.round(damage * this.difficulty.damage)
    const absorbed = Math.min(p.armor, incoming)
    p.armor -= absorbed
    p.hp = Math.max(0, p.hp - incoming + absorbed)
    p.invuln = 0.515
    p.shake += 0.75
    this.events.push({ type: 'hurt', dir: Math.atan2(from.x - p.x, p.z - from.z) })
    this.sound('hurt')
    if (!p.hp) {
      this.phase = 'lost'
      this.shop = new Shop()
      this.slot = this.previous = STARTER
      this.sound('lost')
    }
  }
  private prepare(z: Zombie, action: Zombie['action'], time: number) {
    z.action = action
    z.delay = z.wind = time
    z.dx = Math.sin(z.yaw)
    z.dz = Math.cos(z.yaw)
    if (action === 'blink') {
      const reach = Math.max(0, dist(z, this.player) - 1.35)
      z.mark = { x: z.x + z.dx * reach, y: z.y, z: z.z + z.dz * reach }
      this.sound('snarl', z)
    } else if (action === 'echo') {
      this.notice('Warden   /   Two shockwaves', '#58dfff')
      this.sound('beat', z)
    } else if (action === 'call') {
      this.notice('Conductor   /   Reinforcements', '#ffb64c')
      this.sound('inhale', z)
    } else if (action === 'roots') {
      const { x, y, z: pz } = this.player
      z.mark = { x, y, z: pz }
      this.sound('roots', z)
      this.notice('Roots   /   Move off the amber circle', '#ffbd57')
    } else if (action === 'beat') {
      this.sound('beat', z)
      this.notice('Shockwave   /   Dash through purple', '#cf9bff')
    } else if (action === 'mend') this.sound('mend', z)
    else if (action === 'rush' && z.kind === 'skater') this.sound('rattle', z)
    else if (action === 'leap') this.sound('snarl', z)
    else if (action === 'howl') this.sound('inhale', z)
    else if (action !== 'bite') this.sound('charge', z)
  }
  private canRally(z: Zombie, ally: Zombie) {
    return (
      ally !== z &&
      ally.hp > 0 &&
      !isBoss(ally.kind) &&
      ally.kind !== 'siren' &&
      Math.hypot(dist(z, ally), z.y - ally.y) <= 9 &&
      this.arena.visible(body(z), body(ally))
    )
  }
  private canHeal(z: Zombie, ally: Zombie) {
    return (
      ally.hp > 0 &&
      ally.hp < ally.max &&
      ally.kind !== 'medic' &&
      !isBoss(ally.kind) &&
      Math.hypot(dist(z, ally), z.y - ally.y) < healRadius &&
      this.arena.visible(body(z), body(ally))
    )
  }
  private shockwaves(dt: number) {
    const p = this.player
    for (const b of this.beats) {
      b.radius += dt * pulseSpeed
      if (!b.passed && dist(b, p) <= b.radius + 0.3) {
        // Each wave crosses the player only once, including when they dash or take cover.
        b.passed = true
        if (Math.abs(p.y - b.y) < 0.9 && this.arena.clear(b, p, 0, 0.58))
          this.hurt(INFECTION.headliner.damage, b)
      }
    }
    if (this.beats.length) this.beats = this.beats.filter((b) => b.radius < pulseRange)
  }
  private strike(z: Zombie, r: number) {
    const p = this.player,
      k = INFECTION[z.kind]
    const reach = 1.39 * z.size + 0.34
    z.anim = 0.42
    switch (z.action) {
      case 'blink': {
        const m = z.mark!
        this.effect(body(z), 'ice', 0.5)
        this.arena.slide(z, m.x - z.x, m.z - z.z, zRadius(z))
        this.effect(body(z), 'ice', 0.5)
        z.mark = undefined
        z.cd = 0.42
        break
      }
      case 'drain':
        if (r < 5.6 && this.arena.clear(z, p, 0, 1.3) && !p.invuln) {
          this.hurt(k.damage, z)
          z.hp = Math.min(z.max, z.hp + 38)
          this.events.push({ type: 'ray', a: body(z), b: this.eye, color: '#ff2781', width: 0.066 })
          this.sound('howl', z)
        }
        z.cd = 3
        break
      case 'flare':
        this.effect({ ...z, y: z.y + 0.2 }, 'slam', 3.35)
        this.sound('boom', z)
        if (r < 3.35 && this.arena.clear(z, p, 0, 0.8)) this.hurt(k.damage, z)
        this.detonations++
        z.hp = 0
        z.death = 0.001
        break
      case 'echo':
        for (const radius of [0, -7.8]) this.beats.push({ x: z.x, y: z.y, z: z.z, radius, passed: false })
        this.sound('boom', z)
        z.cd = 4.5
        break
      case 'call': {
        let n = 0
        for (let j = 0; j < 12 && n < 2; j++) {
          const angle = z.yaw + Math.PI + j * 2.62
          const site = { x: z.x + Math.sin(angle) * 2.4, z: z.z + Math.cos(angle) * 2.4, y: z.y }
          if (
            !this.arena.free(site, 0.49) ||
            !this.arena.clear(z, site, 0.42) ||
            dist(site, p) < 3 ||
            this.enemies.some((a) => dist(a, site) < 1)
          )
            continue
          this.spawn(n ? 'shade' : 'cinder', site)
          this.summons++
          this.effect({ ...site, y: site.y + 0.35 }, 'mend', 0.82)
          n++
        }
        z.calls = (z.calls ?? 0) + 1
        z.cd = 3.8
        this.sound('howl', z)
        break
      }
      case 'mend': {
        for (const ally of this.enemies) {
          if (!this.canHeal(z, ally)) continue
          ally.hp = Math.min(ally.max, ally.hp + 52)
          this.events.push({ type: 'ray', a: body(z), b: body(ally), color: '#65ff96', width: 0.073 })
          this.effect(body(ally), 'mend', 0.7)
        }
        this.sound('mend', z)
        z.cd = 4.8
        break
      }
      case 'roots': {
        const mark = z.mark!
        this.sound('slam', mark)
        this.effect({ ...mark, y: mark.y + 0.07 }, 'roots', rootsRadius)
        if (Math.abs(p.y - mark.y) < 1 && dist(mark, p) < rootsRadius && this.arena.clear(mark, p, 0, 0.7))
          this.hurt(k.damage, mark)
        z.mark = undefined
        z.cd = z.hp < 0.45 * z.max ? 1.83 : 2.77
        z.stun = 0.47
        break
      }
      case 'beat':
        this.beats.push({ x: z.x, y: z.y, z: z.z, radius: 0, passed: false })
        this.sound('boom', z)
        z.cd = z.hp < 0.45 * z.max ? 2.45 : 3.24
        z.stun = 0.56
        break
      case 'bite':
        if (r < reach && this.arena.clear(z, p, 0, 0.85)) this.hurt(k.damage, z)
        z.cd = z.kind === 'sprinter' ? 0.84 : 1.12
        break
      case 'leap':
        z.leap = leapDuration
        z.cd = 3.15
        this.sound('pounce', z)
        break
      case 'howl': {
        const radius = howlRadius
        this.sound('howl', z)
        this.effect({ x: z.x, y: z.y + 0.14, z: z.z }, 'howl', radius)
        if (r < radius && this.arena.clear(z, p, 0, 1.2)) this.hurt(k.damage, z)
        let rallied = 0
        for (const ally of this.enemies) {
          if (!this.canRally(z, ally)) continue
          ally.frenzy = 4.3
          rallied++
        }
        if (rallied && r < 15) this.notice('Siren   /   Horde enraged', '#ff81ce')
        z.cd = 5.6
        z.stun = 0.46
        break
      }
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
      case 'slam': {
        const radius = slamRadius(z)
        this.effect({ ...z, y: z.y + 0.12 }, 'slam', radius)
        this.sound('slam', z)
        if (r < radius && this.arena.clear(z, p, 0, 0.85)) this.hurt(z.kind === 'brute' ? 24 : 32, z)
        z.cd = 2.9
        z.stun = 0.72
        break
      }
      case 'rush':
        z.rush = rushTime(z)
        z.cd = 2.5
        break
    }
  }
  private ai(z: Zombie, dt: number) {
    z.hit = Math.max(0, z.hit - dt)
    if (z.hp <= 0) {
      z.death += dt
      return
    }
    const p = this.player,
      r = Math.hypot(dist(p, z), p.y - z.y),
      boss = isBoss(z.kind),
      rad = zRadius(z)
    z.frenzy = Math.max(0, z.frenzy - dt)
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
    if (z.climb) {
      if (advance(z, z.climb, dt)) z.climb = undefined
      return
    }
    const delta = dt * (z.ice > 0 ? (boss ? 0.74 : 0.32) : 1)
    z.anim = Math.max(0, z.anim - delta)
    z.cd = Math.max(0, z.cd - delta * (z.frenzy ? 1.4 : 1))
    z.stun = Math.max(0, z.stun - delta)
    if (z.stun > 0) return
    if (z.leap > 0) {
      const step = (z.reach * Math.min(z.leap, delta)) / leapDuration
      this.arena.slide(z, z.dx * step, z.dz * step, rad)
      z.leap = Math.max(0, z.leap - delta)
      if (!z.leap) {
        this.effect({ x: z.x, y: z.y + 0.055, z: z.z }, 'pounce', leapRadius)
        this.sound('land', z)
        if (Math.hypot(dist(z, p), z.y - p.y) < leapRadius && this.arena.clear(z, p, 0, 0.85))
          this.hurt(INFECTION.leaper.damage, z)
        z.stun = 0.45
      }
      return
    }
    if (z.rush > 0) {
      const x = z.x,
        y = z.z
      this.arena.slide(z, z.dx * delta * 13.8, z.dz * delta * 13.8, rad)
      const skate = z.kind === 'skater'
      const contact = r < (skate ? 1.08 : 1.52) && this.arena.clear(z, p, 0, 0.85)
      if (contact) this.hurt(skate ? INFECTION.skater.damage : 31, z)
      z.rush -= delta
      z.phase += delta * 18
      if (z.rush <= 0 || (contact && skate) || Math.hypot(z.x - x, z.z - y) < delta * 9) {
        z.rush = 0
        z.stun = 0.86
        this.sound(skate ? 'rattle' : 'slam', z)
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
    const target = near && sees ? p : (rad > 0.39 ? this.bigFlow : this.flow).target(z, p)
    if ('climb' in target && target.climb && dist(z, target) < 0.55) {
      z.climb = { ...target.climb, from: { x: z.x, y: z.y, z: z.z }, elapsed: 0 }
      z.pushX = z.pushZ = 0
      return
    }
    const yaw = Math.atan2(target.x - z.x, target.z - z.z)
    const turn = yaw - z.yaw
    z.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 11)
    if (z.cd <= 0 && sees) {
      z.yaw = Math.atan2(p.x - z.x, p.z - z.z)
      if (z.kind === 'shade' && r > 4 && r < 10 && this.arena.clear(z, p, rad)) {
        this.prepare(z, 'blink', 0.77)
        return
      }
      if (z.kind === 'cinder' && r < 2.75) {
        this.prepare(z, 'flare', 1.04)
        return
      }
      if (z.kind === 'siphon' && r < 5.3) {
        this.prepare(z, 'drain', 0.97)
        return
      }
      if (z.kind === 'warden' && r > 3 && r < pulseRange && Math.abs(z.y - p.y) < 0.85) {
        this.prepare(z, 'echo', 1.22)
        return
      }
      if (z.kind === 'conductor' && r < 17 && (z.calls ?? 0) < 2 && (!z.calls || z.hp < z.max * 0.5)) {
        this.prepare(z, 'call', 1.36)
        return
      }
      if (z.kind === 'skater' && r > 2.8 && r < 8 && this.arena.clear(z, p, rad)) {
        this.prepare(z, 'rush', 0.68)
        return
      }
      if (z.kind === 'medic' && r < 15 && this.enemies.some((a) => this.canHeal(z, a))) {
        this.prepare(z, 'mend', 0.97)
        return
      }
      if (z.kind === 'keeper' && r > 3 && r < 18) {
        this.prepare(z, 'roots', 1.17)
        return
      }
      if (z.kind === 'headliner' && r > 3 && r < pulseRange && Math.abs(p.y - z.y) < 0.9) {
        this.prepare(z, 'beat', 1.12)
        return
      }
      if (boss && r < 4.45) {
        this.prepare(z, 'slam', 1.04)
        return
      }
      if (z.kind === 'brute' && r < 2.76) {
        this.prepare(z, 'slam', 0.79)
        return
      }
      if (z.kind === 'leaper' && r > 3.3 && r < 8.4 && this.arena.clear(z, p, rad)) {
        z.reach = r
        this.prepare(z, 'leap', 0.66)
        return
      }
      if (z.kind === 'siren' && r < 12 && (r < howlRadius || this.enemies.some((a) => this.canRally(z, a)))) {
        this.prepare(z, 'howl', 1.03)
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
    const velocity =
      delta * z.speed * (z.anim > 0 ? 0.23 : 1) * (boss && z.hp < z.max * 0.45 ? 1.55 : z.frenzy ? 1.56 : 1)
    z.moving = approach(z.moving, stay ? 0 : 1, 10, dt)
    z.phase += delta * (1.8 + z.moving * z.speed * 2.42 * (z.frenzy ? 1.46 : 1))
    if (!stay) this.arena.slide(z, Math.sin(yaw) * velocity, Math.cos(yaw) * velocity, rad)
  }
  private separate() {
    const p = this.player,
      zs = this.enemies
    for (let i = 0; i < zs.length; i++) {
      const a = zs[i]
      if (!a.hp || a.leap || a.climb) continue
      const ra = zRadius(a)
      for (let j = i + 1; j < zs.length; j++) {
        const b = zs[j]
        if (
          !b.hp ||
          b.leap ||
          b.climb ||
          Math.abs(a.y - b.y) > 1.15 ||
          Math.abs(a.x - b.x) > 1.15 ||
          Math.abs(a.z - b.z) > 1.15
        )
          continue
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
      if (!p.dash && !this.trip && Math.abs(a.y - p.y) < 1.15 && r < spacing) {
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
      if (Math.hypot(dist(drop, p), p.y - drop.y) > 1.48 || !this.arena.clear(p, drop, 0, 0.7)) continue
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
    if (this.countDown(dt)) return
    if (this.phase !== 'fight' && this.phase !== 'cleared') return
    this.time += dt
    this.waveTime += dt
    for (const door of this.panels)
      if (door.update(dt, this.player, this.enemies))
        this.sound('door', { x: door.x, y: door.bottom, z: door.z })
    if (input.interact) this.search()
    this.move(dt, input)
    this.shoot(dt, input)
    this.streakTime = Math.max(0, this.streakTime - dt)
    if (!this.streakTime) this.chain = 0
    this.projectiles(dt)
    this.shockwaves(dt)
    if (!this.player.hp) return
    this.loot(dt)
    this.flow.update(this.trip?.to ?? this.player)
    this.bigFlow.update(this.trip?.to ?? this.player)
    for (const z of this.enemies) {
      this.ai(z, dt)
      if (!this.player.hp) return
    }
    this.separate()
    this.enemies = this.enemies.filter((z) => z.death < 1.55)
    if (this.phase === 'cleared') {
      this.clearTime = Math.max(0, this.clearTime - dt)
      if (!this.clearTime && !this.onBreak) {
        this.phase = 'won'
        this.sound('victory')
      }
      return
    }
    this.capture(dt)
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
