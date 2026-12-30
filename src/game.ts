import { trades, type Person } from './people'
import { Brawl } from './brawl'
import type { TrackRoute } from './routes'
import { Strip } from './strip'
import { Decoy, lureCooldown } from './decoy'
import { Challenge, rallyPoint, type MissionId, type Ride } from './challenges'
import { trackSentry, coolSentry, coolRack } from './sentry'
import { cadence, footPlant, lean, pelvis, pivot, relativeAngle } from './gait'
import { Steps, type Footfall } from './steps'
import { coast, type Crash } from './crash'
import { launch, lifetime, tumble, type Tumble } from './tumble'
import { Career, bay, inBay } from './career'
import { Race, delivery, jobs, otherJobs, races } from './jobs'
import { mounts, type Make } from './collection'
import { World } from './world'
import { boundary, divide, paved, turnAround } from './county'
import { Car, drive, gates, gateReward } from './driving'
import { Overdrive } from './overdrive'
import { exitZ, lane, mileage, slope } from './highway'
import { killsToCharge, meleeWeapons, type Melee } from './melee'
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
  punch?: boolean
  kick?: boolean
  fire: boolean
  aim: boolean
  sprint: boolean
  dash: boolean
  interact?: boolean
  brake?: boolean
  boost?: boolean
  horn?: boolean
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
  hobble: number
  lame: number
  slope: number
  gaze: number
  reaching: number
  nod: number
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
  tumble?: Tumble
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
  | 'bolt'
  | 'boost'
  | 'horn'
  | 'gear'
  | 'ignition'
  | 'crash'
  | 'swing'
  | 'chop'
  | 'crack'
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
  | 'select'
  | 'clear'
  | 'victory'
  | 'lost'
  | 'crit'
  | 'ricochet'
  | 'boss'
export type GameEvent =
  | Footfall
  | { type: 'ping'; p: Vec }
  | { type: 'voice'; key: 'groan' | 'lunge' | 'choke'; z: Zombie }
  | { type: 'crash'; hit: Crash }
  | { type: 'roadkill'; p: Vec; direction: Vec; speed: number; side: number; bounce: boolean; remote?: boolean }
  | { type: 'shot'; gun: Gun; mounted?: boolean }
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
  const tilt = lean(z)
  const jolt = flinch(z)
  const s = z.size,
    lateral = z.side * jolt * 0.09 * s,
    f = (0.078 + 0.7 * Math.sin(tilt) - (z.zone === 'gut' ? -0.18 : 0.12) * jolt * z.front) * s
  return {
    x: z.x + Math.sin(z.yaw) * f + Math.cos(z.yaw) * lateral,
    y: z.y + lift(z) + (pelvis(z) + 0.766 * Math.cos(tilt) - (z.zone === 'leg' ? 0.16 : 0.03) * jolt) * s,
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
    run: 0,
    bank: 0,
    grade: 0,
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
  arena: Layout
  panels: RoomDoor[]
  trip?: Crossing
  cars: Car[]
  vehicle?: Car
  cockpit = false
  thirdPerson = false
  unarmed = false
  brawl = new Brawl()
  get fighting() {
    return this.unarmed || !!this.brawl.phase
  }
  toggleFists() {
    if (this.vehicle || this.challenge?.locked) return
    const on = !this.unarmed
    this.melee = undefined
    this.resetWeapon()
    this.unarmed = on
    this.notice(on ? 'Fists   /   Punch · Punch · Kick' : 'Gun drawn')
  }
  toggleView() {
    if (this.vehicle) this.cockpit = !this.cockpit
    else this.thirdPerson = !this.thirdPerson
  }
  focusPoint() {
    const o = this.eye,
      d = this.direction
    let distance = this.arena.trace(o, d, 65).t
    for (const z of this.enemies) if (z.hp > 0) distance = Math.min(distance, intersect(o, d, z).t)
    return along(o, d, Math.max(0.44, distance))
  }
  rearView = false
  get cameraYaw() {
    if (this.vehicle) {
      if (this.rearView) return this.vehicle.yaw + Math.PI
      if (this.cockpit) return this.vehicle.yaw
    }
    return this.player.yaw
  }
  gates = new Set<number>()
  private cameraHold = 0
  private ramDelay = new Map<number, number>()
  challenge?: Challenge
  race?: Overdrive
  strip?: Strip
  startStrip(c: Career, id: Make, index: number, route?: TrackRoute) {
    const run = (this.strip = new Strip(c, id, index, route))
    this.vehicle = run.car
    this.cars = run.death
      ? [run.car, ...run.death.rivals.map((r) => r.car)]
      : run.rival
        ? [run.car, run.rival]
        : [run.car]
    Object.assign(this.player, { x: run.car.x, z: run.car.z, yaw: 0, pitch: 0 })
    this.enemies = []
    this.time = 0
  }
  raceBest = 0
  pulseReady = 0
  decoy?: Decoy
  decoyReady = 0
  get canDecoy() {
    return !this.vehicle && !this.race && !this.challenge?.locked && this.phase === 'fight' && !this.trip
  }
  private hornReady = 0
  private ambushReady = 0
  private roadSpawn() {
    const x =
      this.player.x -
      (this.vehicle && Math.sin(this.vehicle.yaw) < -0.3 && mileage(this.player.x) > 85 ? -1 : 1) *
        (46 + this.rand() * 30)
    return { x, z: lane(x) + (this.rand() - 0.5) * 14, y: 0 }
  }
  melee?: Melee
  meleeCharge = 0
  get charged() {
    return this.meleeCharge >= killsToCharge
  }
  swing = 0
  heavy = false
  private struck = false
  private swingHeld = false
  private queuedSwing?: boolean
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
  relays: number[] = [0, 0, 0, 0]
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
  private steps = new Steps()
  private roar = 0
  difficulty: (typeof DIFFICULTY)[number]
  constructor(
    difficulty = 1,
    slot = STARTER,
    seed = (Math.random() * 2 ** 32) >>> 0,
    public layout: Layout = MOTEL,
  ) {
    // Keep each run's moving doors separate from the reusable scenery and
    // flow graph. Enemies can plan paths to a shut door and trigger it on approach.
    this.panels = layout.multi ? guestDoors() : []
    this.cars = layout.fleet()
    this.arena = { ...layout, ...layout.collision(this.panels, this.cars) }
    this.flow = new Flow(0.405, layout, this.cars)
    this.bigFlow = new Flow(0.57, layout, this.cars)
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
    this.gates.clear()
    this.ramDelay.clear()
    this.decoy = undefined
    this.decoyReady = 0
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
    if (!pos && mileage(p.x) > 14) pos = this.roadSpawn()
    if (!pos) {
      // Keep the opening waves local and let later spawns follow players into the side streets.
      const open = this.arena.doors.filter((d) => this.arena.free(d, 0.54))
      const nearby = open.filter((d) =>
        p.z >= Z || p.x < WEST.entry + 9 ? dist(d, p) < 34 : d.x >= WEST.entry && d.z <= Z,
      )
      const valid = nearby.filter((d) => dist(d, p) > 10 && !this.enemies.some((z) => dist(d, z) < 1.2))
      const list = valid.length ? valid : nearby.filter((d) => dist(d, p) > 7)
      const available = list.length ? list : open.filter((d) => dist(d, p) > 7)
      pos = available[Math.floor(this.rand() * available.length)]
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
      hobble: 0,
      lame: 1,
      slope: 0,
      gaze: 0,
      reaching: 0,
      nod: 0,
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
    return this.enemies[this.enemies.length - 1]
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
    if (this.vehicle || this.trip || (this.phase !== 'fight' && this.phase !== 'cleared')) return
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
    if (this.challenge?.locked) return
    if (this.vehicle || this.trip || (!this.onBreak && this.phase !== 'fight')) return
    const p = this.player
    if (p.y !== -storey && p.y !== top) return
    return this.arena.blocks.find(
      (b) => dist(p, b.station) < 2.18 && this.arena.visible(this.eye, { ...b.station, y: p.y + 1.67 }),
    )
  }
  get neighbour() {
    return this.world?.here.neighbours.nearest(this)
  }
  extortionTarget(aim = this.player.aim > 0.35) {
    const a = this.neighbour
    if (!a?.cash || this.route) return
    if (a.surrender) return a
    if (!aim || this.melee || this.fighting || this.reloadLeft || this.swapLeft) return
    const p = this.player,
      d = this.direction
    if ((a.x - p.x) * d.x + (a.z - p.z) * d.z > dist(a, p) * 0.85) return a
  }
  private talk(person: Person) {
    const locals = this.world!.here.neighbours
    const p = this.player
    let reward = ''
    if (!person.helped) {
      const style = trades[person.job][0]
      if (person.weapon) {
        const slot = GUNS.findIndex((g) => g.id === person.weapon)
        const gun = GUNS[slot]
        this.shop.grant(slot)
        this.weapons[slot] = { rounds: gun.capacity, stock: gun.stock }
        this.equip(slot)
        reward = gun.name + ' equipped'
      } else if (['scrubs', 'chef', 'apron'].includes(style)) {
        const heal = Math.min(p.max - p.hp, 20)
        if (heal) {
          p.hp += heal
          reward = '+' + heal + ' HP'
        }
      } else if (['vest', 'coat', 'coveralls', 'rescue'].includes(style)) {
        const armor = Math.min(50 - p.armor, 12)
        if (armor) {
          p.armor += armor
          reward = '+' + armor + ' armor'
        }
      } else if (style === 'pack' || style === 'ranger') {
        const extra = Number.isFinite(this.gun.stock)
          ? Math.min(this.gun.capacity, this.gun.stock - this.ammo.stock)
          : 0
        if (extra > 0) {
          this.ammo.stock += extra
          reward = '+' + extra + ' ammo'
        }
      }
      if (reward) {
        person.helped = true
        this.sound('pickup')
      }
    }
    const line =
      person.visits % 3 === 2
        ? locals.people.some((a) => a.weapon && !a.helped && a.place === 'Clock Hall')
          ? 'Find the scout in Clock Hall. Look for a gold dot on the map.'
          : 'We’re keeping watch here at ' + person.place + '. Travel safe.'
        : trades[person.job][1 + (person.visits % 3)]
    person.visits++
    person.wave = 1.38
    locals.speech = { person, line, reward, until: this.time + 4.5 }
  }
  get canUse() {
    if (this.challenge?.id === 'rally') return false
    return !!(this.vehicle || this.nearbyCase || this.terminal || this.nearbyCar || this.neighbour)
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
    if (c.weapon && c.stop !== undefined && this.world) {
      const slot = GUNS.findIndex((g) => g.id === c.weapon)
      const gun = GUNS[slot]
      this.shop.grant(slot)
      this.weapons[slot] = { rounds: gun.capacity, stock: gun.stock }
      this.equip(slot)
      this.world.looted.add(c.stop)
      if (this.world.pin === c.stop) this.world.pin = undefined
      const complete = this.world.looted.size === 6
      const credits = c.credits + (complete ? 350 : 0)
      this.reward(credits)
      p.armor = Math.min(50, p.armor + 15)
      this.notice(gun.name + '   /   ' + this.world.looted.size + ' of 6   /   +' + credits + ' CR', '#ffce71')
      this.sound(complete ? 'victory' : 'pickup')
      return
    }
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
    return !this.challenge && this.phase === 'fight' && this.vaultTime < VAULT.seconds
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
    this.decoy = undefined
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
    if (this.challenge?.locked) return false
    const { x, y, z } = this.player
    return (
      (this.phase === 'fight' || this.phase === 'cleared') &&
      !this.vehicle &&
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
  cycleMelee() {
    if (this.vehicle) return
    if (this.melee === meleeWeapons[1]) return this.equip(this.slot)
    this.equipMelee(this.melee ? meleeWeapons[1] : meleeWeapons[0])
  }
  equipMelee(weapon: Melee) {
    if (this.challenge?.locked) return
    if (this.melee === weapon) return
    this.melee = weapon
    this.resetWeapon()
  }
  cycle(step: 1 | -1) {
    if (this.melee) return this.equip(this.slot)
    for (let i = 1; i < GUNS.length; i++) {
      const slot = (this.slot + i * step + GUNS.length) % GUNS.length
      if (this.shop.owns(slot)) return this.equip(slot)
    }
  }
  equip(slot: number) {
    if (this.challenge?.locked && this.challenge.weapon !== slot) return
    if ((slot === this.slot && !this.melee && !this.fighting) || !GUNS[slot]) return
    if (!this.shop.owns(slot)) {
      const gun = GUNS[slot]
      this.notice(gun.name + '   /   Shop   ' + prices[gun.id] + ' CR', '#ffce71')
      return
    }
    if (slot !== this.slot) this.previous = this.slot
    this.slot = slot
    this.melee = undefined
    this.resetWeapon()
  }
  private resetWeapon() {
    this.brawl.reset()
    this.unarmed = false
    this.swing = 0
    this.queuedSwing = undefined
    this.swingHeld = false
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
    if (
      this.vehicle ||
      this.melee ||
      this.reloadLeft > 0 ||
      !this.ammo.stock ||
      this.ammo.rounds >= this.gun.capacity ||
      this.burst > 0
    )
      return
    this.reloadLeft = this.reloadTime
    this.sound('reload')
  }
  look(dx: number, dy: number) {
    if (this.race) return
    if (this.vehicle) {
      if (this.rearView || this.cockpit) return
      if (dx || dy) this.cameraHold = 0.78
      this.player.yaw -= dx
      this.player.pitch = clamp(this.player.pitch - dy, -0.67, 0.19)
      return
    }
    const p = this.player,
      scale = 1 / (1 + (this.gun.zoom - 1) * p.aim)
    p.yaw -= dx * scale
    p.pitch = clamp(p.pitch - dy * scale, -1.4, 1.4)
  }
  get route() {
    if (this.vehicle || this.trip) return
    return skyRoute(this.arena.sky, this.player) ?? (this.layout.multi ? crossing(this.player) : undefined)
  }
  get nearbyCar() {
    if (this.challenge?.locked) return
    const p = this.player
    if (this.vehicle || p.y !== 0 || this.trip || this.atShop || this.route) return
    let best = 2.06,
      nearest: Car | undefined
    for (const car of this.world?.colliders ?? this.cars) {
      if (car.recoil || car.occupied || dist(car, p) > 5) continue
      // Race opponents are colliders too, but never part of street traffic.
      if (car.driver && !this.world?.traffic.nearby.includes(car)) continue
      const gap = car.distance(p)
      if (gap >= best) continue
      const a = car.local(p)
      if (car.driver && (Math.abs(a.z) > 1.55 || Math.abs(a.x) < car.w || gap > 1.55)) continue
      const edge = car.point(clamp(a.x, -car.w, car.w), clamp(a.z, -car.l, car.l))
      const delta = { x: edge.x - p.x, y: 0, z: edge.z - p.z }
      if (this.arena.trace({ ...p, y: 0.76 }, delta, 0.99).axis !== -1) continue
      best = gap
      nearest = car
    }
    return nearest
  }
  get atGarage() {
    return !!(
      this.world &&
      this.phase === 'fight' &&
      !this.trip &&
      inBay(this.player) &&
      (!this.vehicle || Math.hypot(this.vehicle.speed, this.vehicle.slip) < 3)
    )
  }
  get inBayCar() {
    return this.atGarage ? (this.vehicle ?? this.cars.find((c) => inBay(c))) : undefined
  }
  checkIn(car = this.inBayCar) {
    const w = this.world
    if (!w || !this.atGarage || !car || !inBay(car) || !w.career.claim(car.kind)) return false
    w.garagePin = false
    car.tuneUp(w.career.tune(car.kind)!)
    car.damage.reset()
    car.speed = car.slip = car.steer = 0
    car.boost = 1
    car.blood = 0
    return true
  }
  updateTune(id: Make) {
    const tune = this.world?.career.tune(id)
    if (tune) for (const c of this.cars) if (c.personal && c.kind === id) c.tuneUp(tune)
  }
  get canTow() {
    return !!(
      this.world &&
      !this.world.job &&
      !this.world.police.active &&
      this.vehicle &&
      this.phase === 'fight' &&
      !this.atGarage &&
      (this.vehicle.damage.wear > 0 || Math.hypot(this.vehicle.speed, this.vehicle.slip) < 2)
    )
  }
  tow() {
    const c = this.vehicle,
      w = this.world
    if (!this.canTow || !w || !c) return false
    const other = w.colliders.filter((q) => q !== c)
    const site = [0, -4.85, 4.85, -10.91, 10.91]
      .map((dx) => ({ x: bay.x + dx, z: bay.z, yaw: Math.PI / 2 }))
      .find((p) => !this.arena.contact(Car.create(c.kind, p.x, p.z, p.yaw), other, w.here.plan))
    if (!site) return false
    w.drift.reset()
    c.park()
    c.damage.reset()
    Object.assign(c, site, { occupied: true, blood: 0, boost: 1 })
    Object.assign(this.player, site, { pitch: 0, shake: 0, invuln: 2 })
    this.rearView = false
    this.cameraHold = 0
    w.order = undefined
    w.result = undefined
    w.pin = undefined
    w.garagePin = false
    if (!this.checkIn(c)) w.garagePin = true
    this.flow.refresh()
    this.bigFlow.refresh()
    w.navigation.reset()
    this.notice('Towed   /   Fully repaired', '#73ffe5')
    this.sound('loaded')
    return true
  }
  driveFromGarage(id: Make, neon = false) {
    const w = this.world
    const tune = w?.career.tune(id)
    if (!this.atGarage || !w || !tune || w.job?.kind === 'race') return false
    const old = this.inBayCar
    const car = Car.create(id, bay.x, bay.z, Math.PI / 2).tuneUp(tune)
    const stored = this.cars.find((c) => c.personal && c.kind === id && c !== old)
    const others = this.cars.filter((c) => c !== old && c !== stored)
    if (this.arena.contact(car, others, w.here.plan)) return false
    car.neonKit = neon || !!old?.neonKit
    car.paintSeed = 0
    if (old) {
      old.park()
      this.cars.splice(this.cars.indexOf(old), 1)
    }
    if (stored) this.cars.splice(this.cars.indexOf(stored), 1)
    this.vehicle = undefined
    this.cars.push(car)
    w.refresh()
    w.garagePin = false
    w.order = undefined
    w.result = undefined
    w.career.select(id)
    this.useCar(car)
    this.player.invuln = 1.5
    this.notice(car.model.name + '   /   Ready', '#72ffe4')
    return true
  }
  private income(amount: number, text: string) {
    const w = this.world
    if (!w) return
    const prev = w.income
    if (prev && prev.until > this.time + 0.72 && prev.text === text) amount += prev.amount
    w.income = { text, amount, until: this.time + 1.7 }
  }
  startJob(index: number) {
    const w = this.world,
      p = this.player,
      car = this.vehicle
    if (!w || w.job || w.police.active || this.phase !== 'fight' || this.trip || !jobs[index]) return false
    if (index < races.length) {
      if (!car) return false
      const r = new Race(index, w.index, (id) => Car.create(id))
      const start = r.position(w.index, 0, 0)
      r.place(w.index)
      const blocked = (c: Car) =>
        this.arena.contact(
          c,
          this.cars.filter((q) => q !== car),
          w.here.plan,
        )
      if (blocked(Car.create(car.kind, start.x, start.z, start.yaw)) || r.rivals.some((q) => blocked(q.car)))
        return false
      car.park()
      car.occupied = true
      car.boost = 1
      Object.assign(car, start)
      Object.assign(p, start, { pitch: 0, invuln: 4, shake: 0 })
      this.cameraHold = 0
      this.rearView = false
      this.enemies = []
      this.orbs = []
      this.beats = []
      w.job = r
      w.traffic.nearby.length = 0
      this.sound('beat')
    } else if (index === races.length) {
      if (!car) return false
      w.job = delivery(p, w.here.plan.sites, w.index, w.career.jobs)
      this.notice('Deliver to ' + w.job.target.name + '   /   Stop in the ring', '#ffce71')
    } else {
      w.job = { kind: 'hunt', initial: 90, remaining: 90, kills: this.kills, nextSpawn: 0 }
      this.notice('Horde control   /   10 kills in 90s', '#ffce71')
    }
    w.drift.reset()
    w.pin = undefined
    w.garagePin = false
    w.order = undefined
    w.result = undefined
    w.refresh()
    this.sound('loaded')
    return true
  }
  finishJob(title = 'Job cancelled', detail = 'No payout', payout = 0) {
    const w = this.world,
      job = w?.job
    if (!w || !job) return
    if (payout) {
      const record = w.career.complete(
        payout,
        job.kind === 'race' ? job.index : undefined,
        job.kind === 'race' ? job.elapsed : undefined,
      )
      if (record) detail += '   /   PB'
      this.earned += payout
      this.sound('victory')
    } else this.sound('empty')
    w.result = { title, detail, payout, time: this.time }
    w.job = undefined
    w.refresh()
  }
  private contracts(w: World, dt: number) {
    const job = w.job,
      p = this.player,
      car = this.vehicle
    if (!job) return
    if (job.kind === 'race') {
      if (!car) return this.finishJob('Race abandoned')
      const was = Math.ceil(-job.elapsed)
      const state = job.tick(
        dt,
        car,
        w.index,
        (c) => this.arena.contact(c, w.colliders, w.here.plan),
        this.secondaryImpact,
      )
      if (was > 0 && was !== Math.ceil(-job.elapsed)) this.sound(was === 1 ? 'bolt' : 'beat')
      if (state === 'gate') {
        this.notice('Gate   /   +15 CR at finish', '#65f9ed')
        this.sound('pickup')
      } else if (state === 'missed') this.notice('Gate missed', '#ffad53')
      else if (state === 'finish')
        this.finishJob(
          ['1st place', '2nd place', '3rd place'][job.rank - 1],
          job.elapsed.toFixed(2) + ' s   /   ' + job.passed + ' gates',
          job.payout,
        )
      else if (state)
        this.finishJob(
          state === 'gates' ? 'Missed required gates' : job.remaining <= 0 ? 'Time expired' : 'Left the course',
        )
      return
    }
    job.remaining -= dt
    if (job.remaining <= 0) return this.finishJob('Time expired')
    if (job.kind === 'delivery') {
      if (car && job.region === w.index && dist(car, job.target) < 6 && Math.abs(car.speed) < 2.8)
        this.finishJob(
          'Delivered',
          job.target.name + '   /   ' + Math.ceil(job.remaining) + 's left',
          otherJobs[0].prize,
        )
      return
    }
    if (this.kills - job.kills >= 10)
      return this.finishJob(
        'Bounty complete',
        '10 KILLS   /   ' + Math.ceil(job.remaining) + 's left',
        otherJobs[1].prize,
      )
    if (this.time < job.nextSpawn || this.enemies.filter((z) => z.hp).length >= 12) return
    job.nextSpawn = this.time + 2.35
    for (let j = 0; j < 5; j++) {
      const type = j === 4 ? 'sprinter' : 'drifter'
      if (p.x >= WEST.edge) {
        this.spawn(type)
        continue
      }
      const heading = car?.yaw ?? p.yaw
      for (let i = 0; i < 10; i++) {
        const offset = (this.rand() - 0.5) * 8
        const ahead = (car ? 33 + Math.abs(car.speed) * 0.45 : 16) + 8 * this.rand()
        const x = p.x - Math.sin(heading) * ahead
        const z =
          car && Math.abs(car.z - lane(car.x)) < 9 ? lane(x) + offset : p.z - Math.cos(heading) * ahead + offset
        if (
          x > WEST.edge ||
          x < divide ||
          Math.abs(z - exitZ) > boundary ||
          !this.arena.free({ x, z }, 0.6) ||
          dist(p, { x, z }) < 10 ||
          this.enemies.some((e) => dist(e, { x, z }) < 1)
        )
          continue
        this.spawn(type, { x, z })
        break
      }
    }
  }
  world?: World
  startWorld(career = new Career()) {
    this.world = new World(this.layout, this.lootRoll, career)
    this.shop = new Shop(career)
    this.cars = this.world.cars
    this.enterRegion()
    this.queue = []
    this.notice('Meet the locals   /   Gold dots carry guns', '#85fff2')
  }
  private enterRegion() {
    const r = this.world!.here
    this.layout = r.layout
    this.arena = r.arena
    this.panels = r.panels
    this.flow = r.flow
    this.bigFlow = r.bigFlow
    this.gates = r.gates
    this.vaultTime = r.vaultTime
    this.caches = r.caches
    this.relays = r.relays
  }
  private travel(world: World) {
    const p = this.player
    if (p.x < divide) {
      // Rebase at the tunnel midpoint. Preserve the car, its momentum, all
      // parked cars, nearby threats and projectiles in the same continuous run.
      world.here.vaultTime = this.vaultTime
      world.cross()
      this.enterRegion()
      turnAround(p)
      this.decoy?.cross()
      p.vx *= -1
      p.vz *= -1
      p.dx *= -1
      p.dz *= -1
      for (const z of this.enemies) {
        turnAround(z)
        z.dx *= -1
        z.dz *= -1
        z.pushX *= -1
        z.pushZ *= -1
        if (z.tumble) {
          z.tumble.dx *= -1
          z.tumble.dz *= -1
        }
        if (z.mark) turnAround(z.mark)
      }
      for (const orb of this.orbs) {
        turnAround(orb)
        orb.velocity.x *= -1
        orb.velocity.z *= -1
      }
      this.drops.forEach(turnAround)
      this.beats.forEach(turnAround)
      this.notice(this.arena.name + '   /   1.54 KM', '#72ffe4')
    }
    const d = mileage(p.x)
    const site = world.closest(p)
    if (site && !world.visited.has(site.name)) {
      world.visited.add(site.name)
      this.notice(site.name + '   /   ' + site.service, '#ffd888')
      this.sound('loaded')
    }
    if (!d && !world.visited.has(this.arena.name)) {
      world.visited.add(this.arena.name)
      this.reward(100)
      this.notice(this.arena.name + '   /   +100 CR', '#72ffe4')
      this.sound('clear')
    }
    this.enemies = this.enemies.filter((z) => dist(z, p) < 105)
    const town = d === 0
    const key = town ? this.arena.name : (site?.name ?? world.index + ' / ' + Math.floor(d / 240))
    if ((world.encounters.get(key) ?? -Infinity) + 110 > this.time || d > 1390 || (d > 0 && d < 64)) return
    world.encounters.set(key, this.time)
    const kinds: Kind[] = town
      ? ['drifter', 'sprinter', 'drifter', 'brute', 'drifter', 'bloater']
      : site
        ? ['drifter', 'drifter', 'sprinter', site.id % 2 ? 'shell' : 'brute']
        : ['drifter', 'drifter', 'sprinter']
    for (const kind of kinds) {
      if (town) {
        this.spawn(kind)
        continue
      }
      for (let j = 0; j < 16; j++) {
        const x = site
          ? site.x + this.rand() * 34 - 17
          : p.x + (Math.sin(this.vehicle?.yaw ?? p.yaw) < 0 ? 1 : -1) * (33 + this.rand() * 16)
        const z = site ? site.z - site.side * (9 + this.rand() * 13) : lane(x) + this.rand() * 9 - 4.5
        const q = { x, z }
        if (dist(q, p) < 12 || !this.arena.free(q, 0.62) || this.enemies.some((e) => dist(e, q) < 1.5)) continue
        this.spawn(kind, q)
        break
      }
    }
  }
  private challengeSpawn = (kind: Kind, pos?: Pt) => this.spawn(kind, pos)
  startChallenge(id: MissionId, ride?: Ride) {
    const mission = (this.challenge = new Challenge(id, this.arena.theme === 'cinema', ride))
    this.queue = []
    this.events.length = 0
    this.enemies = []
    if (id === 'rally') {
      const { make, tune } = mission.ride
      const start = rallyPoint(0)
      const car = Car.create(make, start.x, start.z, Math.PI / 2).tuneUp(tune)
      // The collision and navigation grids share this array by reference.
      this.cars.push(car)
      this.useCar(car)
      this.caches = []
      this.drops = []
    }
    mission.begin(this, this.challengeSpawn)
  }
  startOverdrive(best = 0) {
    const car = this.nearbyCar!
    const race = (this.race = new Overdrive(this.arena.theme === 'cinema'))
    this.raceBest = best
    this.enemies = []
    this.queue = []
    this.events.length = 0
    car.x = WEST.edge - 5
    car.z = lane(car.x) + race.offset
    car.speed = 24
    car.yaw = Math.PI / 2
    this.useCar(car)
    race.populate(car.x, this.roadPack)
  }
  private roadPack = (pos: Pt, tough: boolean) => {
    this.spawn(tough ? 'brute' : 'drifter', pos).moving = 0
  }
  private honk(car: Car) {
    if (this.time < this.hornReady) return
    this.hornReady = this.time + 0.65
    this.sound('horn')
    if (this.time < this.pulseReady) return
    this.pulseReady = this.time + 9
    const a = { x: car.x, z: car.z, y: car.h + 0.18 }
    this.effect({ ...a, y: 0.35 }, 'sonic', 12)
    this.sound('slam')
    let hits = 0
    for (const z of this.enemies) {
      const r = dist(z, car)
      if (!z.hp || r > 12 || Math.abs(z.y) > 2 || !this.arena.visible(a, body(z))) continue
      const b = body(z)
      const d = { x: (z.x - car.x) / (r || 1), y: 0.25, z: (z.z - car.z) / (r || 1) }
      this.events.push({ type: 'ray', a, b, color: '#76faff', width: 0.056, arc: true })
      if (!isBoss(z.kind)) z.stun = 1.2
      this.damage(z, 136 - r * 4, false, b, d, 18, true)
      hits++
    }
    if (hits) this.notice('Sonic horn    /    ' + hits + ' hit', '#6af9ff')
  }
  private raceTick(dt: number, input: Input, race: Overdrive) {
    const car = this.vehicle!,
      p = this.player
    const boosting = car.boosting,
      gear = car.gear,
      fever = race.fever
    const remaining = Math.ceil(race.seconds)
    const landed = race.step(car, dt, input.strafe, !!input.brake || input.forward < -0.5, !!input.boost)
    p.shake = approach(p.shake, 0, 11, dt)
    if (landed) {
      this.effect({ x: car.x, z: car.z, y: 0.1 }, 'spark', 1.8)
      p.shake = 0.62
      this.sound('land')
    }
    if (car.boosting && !boosting) this.sound('boost')
    if (car.gear > gear) this.sound('gear')
    p.x = car.x
    p.z = car.z
    p.yaw = car.yaw
    this.rearView = input.aim
    this.hit = Math.max(0, this.hit - dt)
    // Resolve once at the nose, or at the foot of a ramp. Missed props
    // stay visible until the chase camera has cleared them.
    race.markers = race.markers.filter((item) => {
      if (item.passed) return item.x < car.x + 18
      if (item.x < car.x - (item.kind === 'ramp' ? 6 : car.l)) return true
      item.passed = true
      const gap = Math.abs(car.z - item.z)
      const magnet = race.fever && item.kind === 'bolt'
      if (gap > (magnet ? 6.5 : item.kind === 'wall' ? 1.65 + car.w : 1.8)) return true
      const at = { ...item, y: 1 }
      if (item.kind === 'wall') {
        if (car.air > 1.3) {
          this.score += race.award(160, 'FLYOVER', '#62f7ef')
          return true
        }
        this.effect(at, 'rocket', 2.4)
        this.events.push({
          type: 'crash',
          hit: {
            p: at,
            normal: { x: 1, z: 0 },
            speed: car.speed,
            tangent: 0,
            metal: true,
            scrape: false,
            side: 0,
          },
        })
        if (car.boosting) {
          this.score += race.award(130, 'SMASH', '#ffaa4e')
          race.wrecks++
          this.sound('boom')
          p.shake = 0.29
        } else {
          race.crash()
          car.speed *= 0.49
          p.shake = 1
          this.sound('crash')
        }
      } else if (item.kind === 'ramp') {
        race.jump(item)
        this.sound('jump')
        this.score += race.award(100, 'TAKEOFF', '#69ffed')
        return true
      } else if (item.kind === 'clock') {
        race.seconds += 3
        this.sound('mend')
        this.score += race.award(100, '+3 SEC', '#ff92db')
        this.effect(at, 'howl', 1.4)
      } else {
        race.bolts++
        car.boost = Math.min(1, car.boost + 0.07)
        this.sound('bolt')
        this.score += race.award(40, 'BOLT', '#ffe37e')
        this.effect(at, 'pulse', 0.84)
      }
      return false
    })
    for (const z of this.enemies) {
      if (!z.hp) {
        this.fall(z, dt)
        z.hit = Math.max(0, z.hit - dt)
        continue
      }
      // These lane targets stay planted as the car approaches.
      z.yaw = Math.PI / 2 - Math.atan(slope(z.x))
      const dx = car.x - z.x,
        dz = car.z - z.z
      z.reaching = clamp(1 - Math.hypot(dx, dz) / 17, 0, 1)
      z.gaze = approach(z.gaze, clamp(relativeAngle(Math.atan2(dx, dz) - z.yaw), -0.78, 0.78), 10, dt)
      if (z.x > car.x - car.l && z.x <= car.x && car.air < 1 && Math.abs(z.z - car.z) < 1.65) {
        this.damage(z, z.hp + 1, false, body(z), direction(car.yaw, 0), 35, true, 2.2, car)
        p.shake = 0.22
      }
    }
    this.enemies = this.enemies.filter((z) => z.x < car.x + 24 && z.death < lifetime(z))
    race.populate(car.x, this.roadPack)
    if (!fever && race.fever) this.sound('combo')
    if (remaining <= 6 && race.seconds > 0 && Math.ceil(race.seconds) < remaining) this.sound('beat')
    if (race.seconds <= 0) {
      this.phase = 'won'
      this.sound('victory')
    }
  }
  private useCar(car: Car) {
    const p = this.player
    if (this.vehicle) {
      // Try the driver's door first, then the other door, quarter panels and bumpers.
      const w = car.w + 0.66,
        l = car.l + 0.66
      const exits = [
        [-w, 0],
        [w, 0],
        [-w, 1],
        [w, 1],
        [-w, -1],
        [w, -1],
        [0, l],
        [0, -l],
      ]
      const exit = exits
        .map(([x, z]) => car.point(x, z))
        .find(
          (q) =>
            this.arena.free(q, 0.38) &&
            this.arena.clear(p, q, 0.27) &&
            !this.enemies.some((z) => z.hp > 0 && Math.abs(z.y) < 1 && dist(q, z) < zRadius(z) + 0.43),
        )
      if (!exit) {
        this.notice('Exit blocked   /   Move the car', '#ffb751')
        return
      }
      car.park()
      const parked = this.checkIn(car)
      Object.assign(p, exit, { pitch: -0.025, yaw: car.yaw, invuln: Math.max(0.48, p.invuln) })
      if (parked) this.notice('Parked   /   ' + car.model.name + '   /   Garage', '#74ffb9')
      this.vehicle = undefined
      this.rearView = false
      this.swapLeft = 0.255
      this.sound('door')
    } else {
      if (car.driver) {
        const world = this.world
        if (!world?.traffic.take(car)) return
        this.cars.push(car)
        world.refresh()
        world.here.neighbours.displace(this, car)
        this.sound('door')
        this.notice('Hijacked   /   ' + car.model.name, '#ffbf69')
      }
      this.vehicle = car
      if (car.recoil) car.park()
      car.occupied = true
      this.cameraHold = 0
      this.resetWeapon()
      Object.assign(p, {
        x: car.x,
        z: car.z,
        yaw: car.yaw,
        pitch: 0,
        vx: 0,
        vz: 0,
        move: 0,
        dash: 0,
        sprint: 0,
        kick: 0,
      })
      this.sound('ignition')
    }
    this.flow.refresh()
    this.bigFlow.refresh()
    this.world?.navigation.reset()
  }
  uTurn() {
    const car = this.vehicle
    if (!car || (!this.world && this.challenge?.id !== 'rally') || this.world?.job?.kind === 'race') return
    if (Math.hypot(car.speed, car.slip) > 2) {
      this.notice('Brake to a stop for a U-turn', '#ffd888')
      return
    }
    // Reversing the parked footprint is safe even between two garage walls.
    car.yaw += car.yaw > 0 ? -Math.PI : Math.PI
    car.speed = car.slip = car.steer = this.cameraHold = 0
    this.player.yaw = car.yaw
    this.player.pitch = 0
    this.sound('gear')
  }
  private secondaryImpact = (hit: Crash) => {
    if (dist(this.player, hit.p) > 84) return
    this.events.push({ type: 'crash', hit })
    if (!hit.remote) this.player.shake = Math.min(1, this.player.shake + 0.024 * hit.speed)
  }
  private driveCar(car: Car, dt: number, cmd: Input) {
    if (cmd.reload) this.uTurn()
    const p = this.player
    this.rearView = cmd.aim
    const startX = car.x,
      startZ = car.z
    const boost = car.boosting,
      gear = car.gear
    const impact = drive(
      car,
      dt,
      cmd.forward,
      cmd.strafe,
      !!(cmd.brake || cmd.dash),
      (c) => this.arena.contact(c, this.world?.colliders ?? this.cars, this.world?.here.plan),
      cmd.boost,
      !this.world || car.x >= WEST.edge || paved(this.world.here.plan, car),
      this.strikeWithCar,
    )
    if (car.boosting && !boost) this.sound('boost')
    if (car.gear > gear && gear > 0) this.sound('gear')
    if (cmd.horn) this.honk(car)
    if (!this.world && startX >= WEST.edge && car.x < WEST.edge)
      this.notice('Route 9    /    Outbound', '#83f9ff')
    if (startX < WEST.edge && car.x >= WEST.edge) this.notice(this.arena.name, '#83f9ff')
    if (impact) {
      this.events.push({ type: 'crash', hit: impact })
      if (!impact.scrape) {
        p.shake = Math.min(1.48, p.shake + impact.speed * 0.044)
        this.sound('crash', impact.p)
        if (impact.speed > 12) car.boosting = false
      }
    }
    p.x = car.x
    p.z = car.z
    this.cameraHold = Math.max(0, this.cameraHold - dt)
    if (!this.cameraHold) {
      const delta = car.yaw - p.yaw
      p.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 8))
      p.pitch = approach(p.pitch, 0, 5, dt)
    }
    for (const [i, gate] of gates.entries()) {
      if (this.gates.has(i) || this.phase !== 'fight') continue
      const before = gate.across ? startX - gate.x : startZ - gate.z
      const after = gate.across ? p.x - gate.x : p.z - gate.z
      const across = gate.across ? p.z - gate.z : p.x - gate.x
      if (Math.abs(across) > 6.2 || before === after || before * after > 0) continue
      this.gates.add(i)
      const done = this.gates.size === gates.length
      if (done) this.reward(gateReward)
      this.notice(
        done ? 'Circuit complete   +' + gateReward + ' CR' : 'Gate cleared   ' + this.gates.size + ' / 4',
        '#72ffe4',
      )
      this.sound(done ? 'pickup' : 'loaded')
    }
    this.strikeWithCar(car)
    coolRack(car, dt, false)
    if (car.tune.mount) {
      this.roofWeapon(car, dt, cmd.fire)
      return
    }
    const round = trackSentry(car, this.enemies, dt, body, this.arena.visible)
    if (round) {
      const { start: a, end: b, direction: d, target } = round
      this.events.push(
        { type: 'shot', gun: GUNS[0], mounted: true },
        { type: 'ray', a, b, color: '#ffcc61', width: 0.025 },
      )
      this.damage(target, 53, false, b, d, 1.6, true)
      if (car.turret.hot) this.sound('empty')
    }
  }
  switchMount(slot = 0) {
    const car = this.vehicle
    if (!car || !car.selectWeapon(slot)) return false
    if (car.personal && this.world) this.world.career.mount(car.kind, car.tune.mount)
    this.sound('swap')
    if (!this.strip)
      this.notice(mounts[car.tune.mount - 1].name + '   /   Lv ' + car.tune[mounts[car.tune.mount - 1].id])
    return true
  }
  private roofWeapon(car: Car, dt: number, fire: boolean) {
    const w = mounts[car.tune.mount - 1],
      level = car.tune[w.id] - 1,
      t = car.turret
    coolSentry(t, dt)
    const pivot = { x: car.x, z: car.z, y: car.mountHeight + car.air }
    let best = Infinity,
      yaw = 0,
      pitch = -0.045
    for (const z of this.enemies) {
      const d = dist(car, z),
        loc = car.local(z)
      if (z.hp <= 0 || d < 1.45 || d > w.range || loc.z > -0.58 * d) continue
      const rank = d + 0.65 * Math.abs(loc.x)
      if (rank >= best || !this.arena.visible(pivot, body(z))) continue
      best = rank
      yaw = Math.atan2(-loc.x, -loc.z)
      pitch = Math.atan2(body(z).y - pivot.y, d)
    }
    t.yaw += clamp(yaw - t.yaw, -6 * dt, 6 * dt)
    t.pitch += clamp(pitch - t.pitch, -5 * dt, 5 * dt)
    if (!fire || t.cooldown || t.hot) return
    t.cooldown = w.delay
    t.flash = 0.072
    t.heat = Math.min(1, t.heat + w.heat / (1 + 0.12 * level))
    t.hot = t.heat >= 1
    this.events.push({ type: 'shot', gun: GUNS.find((g) => g.id === w.gun)!, mounted: true })
    if (t.hot) this.sound('empty')
    const d = direction(car.yaw + t.yaw, t.pitch),
      damage = w.damage * (1 + 0.23 * level)
    const origin = along(pivot, d, Math.min(1.14, this.arena.trace(pivot, d, 1.14, 0.14).t))
    if (w.id === 'pod') {
      const speed = 76 + Math.max(0, car.speed)
      this.orbs.push({
        ...origin,
        id: ++this.nextId,
        type: 'rocket',
        velocity: { x: d.x * speed, y: d.y * speed, z: d.z * speed },
        damage,
        left: w.range / speed,
        hit: new Set(),
        bounces: 0,
      })
      return
    }
    const flame = w.id === 'torch',
      cone = flame ? 0.91 : 0.96
    for (const z of this.enemies) {
      if (z.hp <= 0) continue
      const b = body(z),
        r = Math.hypot(dist(z, car), b.y - pivot.y)
      if (
        r > w.range ||
        (z.x - pivot.x) * d.x + (b.y - pivot.y) * d.y + (z.z - pivot.z) * d.z < r * cone - 0.08 ||
        !this.arena.visible(pivot, b)
      )
        continue
      if (flame) z.burn = 2.45
      this.damage(z, damage * (flame ? 1 : 1 - (0.72 * r) / w.range), false, b, d, flame ? 0.19 : 6.5, !flame)
    }
    for (let n = -4; n <= 4; n++) {
      const ray = direction(car.yaw + t.yaw + n * 0.058, t.pitch + Math.sin(n * 4 + this.time * 6) * 0.081)
      const length = this.arena.trace(origin, ray, w.range - 1).t
      const b = along(origin, ray, length)
      this.events.push({
        type: 'ray',
        a: origin,
        b: flame ? along(origin, ray, length * 0.52) : b,
        color: flame ? '#ff7923' : '#ffc977',
        width: flame ? 0.1 : 0.017,
      })
      if (flame)
        for (let i = 1; i <= 4; i++)
          this.effect(along(origin, ray, (length * (i + Math.sin(n * 63 + i) * 0.32)) / 4.5), 'fire')
      else if (length < w.range - 1) this.effect(b, 'spark')
    }
  }
  private strikeWithCar = (car: Car) => {
    // Include the horizontal motion of wrecks and the outer edge of a drift.
    // A parked car and the trailing edge of a moving car cannot farm kills.
    const speed = Math.hypot(car.speed, car.slip)
    if (speed < 3 || car.air > 1.4) return
    const remote = !car.occupied
    const locals = this.world?.here.neighbours
    if (locals && !remote) {
      for (const a of locals.active) {
        if (a.impact || dist(a, car) > 4 || car.distance(a) > 0.42) continue
        const q = car.local(a)
        const front = -q.z * Math.sign(car.speed) > 0.28 && Math.abs(car.speed) >= 3
        const side = q.x * Math.sign(car.slip) > car.w * 0.75 && Math.abs(car.slip) >= 3
        if ((!front && !side) || !this.arena.clear(car, a, 0, 0.76)) continue
        const c = Math.cos(car.yaw),
          s = Math.sin(car.yaw)
        const dir = { x: (car.slip * c - car.speed * s) / speed, z: (-car.speed * c - car.slip * s) / speed }
        locals.hit(this, a, dir, speed, true)
        const loss = 1 - 0.049 / car.spec.mass
        car.speed *= loss
        car.slip *= loss
        this.player.shake = Math.max(this.player.shake, Math.min(0.56, speed * 0.019))
        this.sound('crack', { x: a.x, y: 1, z: a.z })
      }
    }
    for (const z of this.enemies) {
      if (!z.hp || z.climb || Math.abs(z.y) > 0.3 || lift(z) > car.air + car.h || dist(z, car) > 4) continue
      if (car.distance(z) > zRadius(z) + 0.04 || (this.ramDelay.get(z.id) ?? 0) > this.time) continue
      const local = car.local(z)
      const front = local.z * Math.sign(car.speed) < -0.28 && Math.abs(car.speed) >= 3
      const side = local.x * Math.sign(car.slip) > car.w * 0.75 && Math.abs(car.slip) >= 3
      if (!front && !side) continue
      const c = Math.cos(car.yaw),
        s = Math.sin(car.yaw)
      const d = { x: (car.slip * c - car.speed * s) / speed, y: 0, z: (-car.speed * c - car.slip * s) / speed }
      const force = front ? speed : Math.abs(car.slip)
      this.damage(z, force * 17 * car.spec.mass, false, body(z), d, force * 1.5, true, 2.2, car)
      this.ramDelay.set(z.id, this.time + 0.75)
      const resistance = 1 - (isBoss(z.kind) ? 0.64 : z.hp ? 0.32 : 0.08) / (1 + 0.28 * car.tune.armor)
      if (remote && car.recoil) {
        car.recoil.x *= resistance
        car.recoil.z *= resistance
      } else {
        if (front) car.speed *= resistance
        if (side) car.slip *= resistance
        this.player.shake += 0.26
      }
      this.sound('crack', z)
    }
  }
  // Resolve one contact list so a jab cannot pass through someone to hit a second target.
  private meleeTargets(reach: number, arc: number, count: number, margin: number) {
    const p = this.player,
      d = direction(p.yaw, 0),
      eye = this.eye
    const candidates: (Zombie | Person)[] = this.enemies.filter((z) => z.hp > 0)
    if (this.world && p.y === 0) candidates.push(...this.world.here.neighbours.active)
    return candidates
      .filter((target) => {
        const local = 'cash' in target
        const r = dist(p, target)
        if (r > reach + (local ? 0.32 : zRadius(target))) return false
        const b = local ? { x: target.x, y: 1.22, z: target.z } : body(target)
        return (
          Math.abs(b.y - eye.y - Math.sin(p.pitch) * r) < 1.39 &&
          (target.x - p.x) * d.x + (target.z - p.z) * d.z > r * Math.cos(arc) - margin &&
          this.arena.visible(eye, b)
        )
      })
      .sort((a, b) => dist(a, p) - dist(b, p))
      .slice(0, count)
  }
  private strikeFist = () => {
    const b = this.brawl,
      m = b.spec,
      p = this.player
    const targets = this.meleeTargets(m.reach, m.arc, m.count, 0.08)
    if (!targets.length) return false
    for (const z of targets) {
      const r = dist(z, p) || 1
      if ('cash' in z) {
        this.world!.here.neighbours.hit(this, z, { x: (z.x - p.x) / r, z: (z.z - p.z) / r }, m.push)
        this.hit = 0.132
        continue
      }
      this.damage(
        z,
        m.damage * this.power,
        false,
        body(z),
        { x: (z.x - p.x) / r, y: b.move === 'uppercut' ? 0.53 : 0, z: (z.z - p.z) / r },
        m.push,
        true,
      )
      if (!isBoss(z.kind)) z.stun = Math.max(z.stun, b.kicking ? 0.49 : 0.24)
    }
    this.sound(b.hits === 2 ? 'slam' : b.kicking ? 'crack' : 'hit')
    p.shake = Math.max(p.shake, b.hits === 2 ? 0.37 : 0.13)
    if (b.hits === 2) this.notice('3-hit combo   /   ' + m.name, '#ffcd69')
    return true
  }
  private swingWeapon(weapon: Melee, dt: number, cmd: Input) {
    const pressed = cmd.fire || cmd.aim
    // Remember one fresh tap while drawing the weapon or finishing a swing.
    // Holding the button repeats, but releasing it never queues an extra hit.
    if (pressed && !this.swingHeld && (this.swapLeft || this.swing >= 0.83)) this.queuedSwing = cmd.aim
    this.swingHeld = pressed
    if (!this.swing) {
      if (this.swapLeft || (!pressed && this.queuedSwing === undefined)) return
      this.heavy = this.queuedSwing ?? cmd.aim
      this.queuedSwing = undefined
      this.struck = false
      this.sound('swing')
    }
    this.swing += (dt * this.rate) / (weapon.interval * (this.heavy ? 1.55 : 1))
    if (this.swing >= 0.38 && !this.struck) {
      this.struck = true
      const p = this.player,
        eye = this.eye
      const targets = this.meleeTargets(weapon.reach, weapon.arc, weapon.targets, 0.13)
      const firstEnemy = targets.find((a): a is Zombie => 'hp' in a)
      for (const z of targets) {
        const r = dist(z, p) || 1
        const dir = { x: (z.x - p.x) / r, y: 0, z: (z.z - p.z) / r }
        if ('cash' in z) {
          this.world!.here.neighbours.hit(this, z, dir, weapon.push * (this.heavy ? 1.65 : 1))
          this.hit = 0.132
          continue
        }
        this.damage(
          z,
          weapon.damage * this.power * (this.heavy ? 1.95 : 1),
          false,
          body(z),
          dir,
          weapon.push * (this.heavy ? 1.65 : 1),
          true,
        )
        if (!isBoss(z.kind)) z.stun = Math.max(z.stun, this.heavy ? 0.48 : 0.18)
      }
      if (firstEnemy && this.charged && this.heavy) {
        const origin = body(firstEnemy)
        if (weapon.kind === 'bat') {
          this.effect(origin, 'sonic', 2.7)
          this.sound('slam')
          this.arc(firstEnemy, origin, weapon.color, 128, 5)
          this.notice('Chain lightning', weapon.color)
        } else {
          this.explode(origin, 'fire', 5.8, 145)
          this.notice('Firestorm', weapon.color)
        }
        // Spend after applying damage so a single swing cannot recharge itself.
        this.meleeCharge = 0
      }
      if (targets.length) {
        this.sound(weapon.kind === 'bat' ? 'crack' : 'chop')
        p.shake += this.heavy ? 0.42 : 0.22
      } else {
        const wall = this.arena.trace(eye, this.direction, weapon.reach)
        if (wall.axis >= 0) {
          this.effect(along(eye, this.direction, wall.t), 'spark')
          this.sound('rattle')
        }
      }
    }
    if (this.swing >= 1) this.swing = 0
  }
  private distract(dt: number, deploy: boolean) {
    if (deploy && this.canDecoy) {
      if (this.time >= this.decoyReady) {
        this.decoy = new Decoy(this.eye, this.direction)
        this.decoyReady = this.time + lureCooldown
        this.sound('swing')
      } else this.notice('Decoy ready in ' + Math.ceil(this.decoyReady - this.time) + ' s', '#ffce72')
    }
    const d = this.decoy
    if (!d) return
    const signal = d.step(this.arena, dt)
    if (signal === 'bounce') this.sound('rattle', d.center)
    if (signal === 'ping') this.events.push({ type: 'ping', p: d.center })
    if (!d.time) this.decoy = undefined
  }
  private move(dt: number, cmd: Input) {
    const p = this.player
    const length = Math.hypot(cmd.forward, cmd.strafe)
    const f = cmd.forward / Math.max(length, 1),
      r = cmd.strafe / Math.max(length, 1)
    const x = Math.cos(p.yaw) * r - Math.sin(p.yaw) * f,
      z = -Math.cos(p.yaw) * f - Math.sin(p.yaw) * r
    const sprint = cmd.sprint && !cmd.fire && !cmd.aim && length > 0.1
    p.sprint = approach(p.sprint, sprint ? 1 : 0, sprint ? 7.6 : 14, dt)
    p.aim = approach(
      p.aim,
      !this.melee && !this.fighting && !this.vehicle && cmd.aim && !this.reloadLeft && !this.swapLeft ? 1 : 0,
      18,
      dt,
    )
    p.invuln = Math.max(0, p.invuln - dt)
    p.dashCD = Math.max(0, p.dashCD - dt)
    p.shake = approach(p.shake, 0, 11, dt)
    p.kick = approach(p.kick, 0, 15, dt)
    if (this.vehicle) {
      this.brawl.reset()
      this.steps.rest()
      p.run = p.bank = p.grade = p.sprint = 0
      return this.driveCar(this.vehicle, dt, cmd)
    }
    const route = (cmd.interact || cmd.dash) && this.route
    if (route) {
      this.trip = { ...route, from: { x: p.x, y: p.y, z: p.z }, elapsed: 0 }
      p.run = p.bank = p.grade = p.dash = p.vx = p.vz = p.move = 0
      this.sound(route.action === 'jump' ? 'jump' : 'rung')
    }
    if (this.trip) {
      this.steps.rest()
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
    const weight = this.melee
      ? 1
      : this.gun.id === 'buzz'
        ? 1.14
        : ['gale', 'nova', 'rocket', 'swarm', 'void'].includes(this.gun.id)
          ? 0.86
          : 1
    const speed = 4.65 * (1 + 0.15 * this.count('speed')) * weight * (1 + 0.55 * p.sprint - 0.36 * p.aim)
    // Ease into the first stride, brake promptly and carry a little
    // momentum around corners. A hard reversal has its own braking rate.
    const oldX = p.vx,
      oldZ = p.vz
    const braking = length < 0.01 || x * oldX + z * oldZ < 0
    const response = braking ? 20 : 18 - 7 * p.sprint + 3 * p.aim
    p.vx = approach(oldX, x * speed, response, dt)
    p.vz = approach(oldZ, z * speed, response, dt)
    if (length < 0.01 && Math.hypot(p.vx, p.vz) < 0.025) p.vx = p.vz = 0
    const beforeX = p.x,
      beforeY = p.y,
      beforeZ = p.z
    if (p.dash > 0) {
      const step = 23 * Math.min(p.dash, dt)
      this.arena.slide(p, p.dx * step, p.dz * step, 0.34)
      p.dash = Math.max(0, p.dash - dt)
      this.steps.rest()
      p.run = p.bank = p.move = 0
      return
    }
    this.arena.slide(p, p.vx * dt, p.vz * dt, 0.34)
    // Discard the velocity into a wall and keep the tangential component.
    // A passing vehicle can shove the player, but can't lend them its speed.
    const mx = p.x - beforeX,
      mz = p.z - beforeZ,
      ground = Math.hypot(mx, mz)
    if (ground <= Math.hypot(p.vx, p.vz) * dt + 1e-6) {
      p.vx = mx / dt
      p.vz = mz / dt
    }
    const pace = ground / dt,
      lateral = ((p.vx - oldX) * Math.cos(p.yaw) - (p.vz - oldZ) * Math.sin(p.yaw)) / dt
    const grade = clamp((p.y - beforeY) / (ground || 1), -0.67, 0.67)
    p.grade = approach(p.grade, grade, 17, dt)
    p.bank = approach(p.bank, clamp(lateral / 46, -1, 1), 9, dt)
    p.run = approach(p.run, p.sprint * clamp((pace - 1.4) / 4.4, 0, 1), 12, dt)
    p.move = approach(p.move, Math.min(1, pace / 4.65), pace > 0.15 ? 20 : 32, dt)
    if (p.move < 0.003) p.move = 0
    const step = this.steps.advance(ground, dt, p.run, p.aim, Math.abs(grade))
    p.bob = this.steps.bob
    if (step) this.events.push(step)
  }
  private shoot(dt: number, cmd: Input) {
    const g = this.gun,
      a = this.ammo,
      p = this.player
    this.flash = Math.max(0, this.flash - dt)
    this.hit = Math.max(0, this.hit - dt)
    this.swapLeft = Math.max(0, this.swapLeft - dt)
    if (this.vehicle) return
    if (!this.challenge?.locked && !this.swing && !this.trip) {
      const strike = this.brawl.tick(
        dt * this.rate,
        !!cmd.punch || (this.unarmed && cmd.fire),
        !!cmd.kick || (this.unarmed && cmd.aim),
        this.strikeFist,
        () => {
          this.reloadLeft = this.trigger = this.burst = 0
          this.sound('swing')
        },
      )
      if (this.unarmed || strike) {
        this.cooldown = Math.max(0, this.cooldown - dt)
        return
      }
    }
    if (this.melee) return this.swingWeapon(this.melee, dt, cmd)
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
    if (!this.burst && g.id === 'swift') this.burst = 2
    a.rounds--
    this.trigger = 0
    this.flash = 0.067
    this.events.push({ type: 'shot', gun: g })
    this.attack(g)
    if (this.burst > 0) this.burst = a.rounds ? this.burst - 1 : 0
    this.cooldown +=
      ((this.burst
        ? 0.072
        : g.id === 'trident'
          ? g.interval - 0.144
          : g.id === 'swift'
            ? g.interval - 0.072
            : g.interval) *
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
    const pierce = g.id === 'needle' || g.id === 'prism' || g.id === 'volta' || g.id === 'lance'
    const finisher = g.id === 'magnum' && this.ammo.rounds === 0
    const sonic = g.id === 'echo' && this.ammo.rounds % 5 === 0
    for (let i = 0; i < pellets; i++) {
      const angle = this.rand() * TAU,
        radius =
          (pellets > 1 && i === 0 ? 0 : Math.sqrt(this.rand())) *
          g.spread *
          (1 - (pellets > 1 ? 0.28 : 0.76) * p.aim) *
          (1 + 0.26 * p.move)
      const dir =
        g.id === 'glacier'
          ? direction(p.yaw + (i - 1) * g.spread * (1 - 0.88 * p.aim), p.pitch)
          : direction(p.yaw + Math.cos(angle) * radius, p.pitch + Math.sin(angle) * radius)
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
            g.id === 'lance'
              ? 1 + Math.min(1, index * 0.5)
              : g.id === 'swift' && this.burst === 1
                ? 1.5
                : finisher || (g.id === 'trident' && this.burst === 1)
                  ? 2
                  : g.id === 'eagle' && index === 1
                    ? 0.5
                    : 1
          this.damage(
            hit.z,
            g.damage * this.power * multiplier,
            hit.head,
            at,
            dir,
            g.id === 'breach' ? 4.8 : pellets > 1 ? 1.9 : g.recoil * 2,
            true,
            g.id === 'ace' ? 3 : 2.2,
          )
          if (g.id === 'coyote' && hit.head && this.ammo.stock > 0) {
            this.ammo.rounds++
            this.ammo.stock--
            this.sound('rung')
          }
          if (g.id === 'glacier') hit.z.ice = 1.6
          if (g.id === 'halo' && hit.z.hp <= 0) p.armor = Math.min(50, p.armor + 4)
          if (g.id === 'breach') hit.z.burn = 2.7
          if (g.id === 'volta' && index === 0 && this.ammo.rounds % 4 === 0) this.arc(hit.z, at, g.color, 67, 3)
          if (electric) this.arc(hit.z, at, g.color, g.damage * 0.77, g.id === 'storm' ? 2 : 4)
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
        ['frost', 'whiteout', 'leech', 'ember', 'comet', 'breach', 'glacier', 'halo'].includes(g.id)
      this.events.push({
        type: 'ray',
        b: end,
        color: energy ? g.color : '#ffd287',
        width: energy ? 0.038 : 0.012,
        arc: electric,
      })
    }
  }
  private arc(first: Zombie, at: Vec, color: string, damage: number, jumps: number) {
    let a = at
    const seen = new Set([first])
    for (let i = 0; i < jumps; i++) {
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
      this.events.push({ type: 'ray', a, b, color, width: 0.038, arc: true })
      this.damage(found, damage * this.power, false, b, { x: 0, y: 0, z: 0 }, 0, false)
      a = b
    }
  }
  private explode(
    at: Vec,
    fx: 'pulse' | 'nova' | 'rocket' | 'void' | 'sonic' | 'ice' | 'fire',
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
      if (fx === 'fire') z.burn = 3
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
      if (orb.left <= 0) continue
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
        if (collision.normal) {
          const n = collision.normal
          const hit = 2 * (v.x * n.x + v.z * n.z)
          v.x -= hit * n.x
          v.z -= hit * n.z
        } else if (collision.axis === 0) v.x *= -1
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
    roadkill?: Car,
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
    if (show && z.hp > 0 && z.zone === 'leg' && !isBoss(z.kind) && z.kind !== 'skater') {
      z.hobble = 2.4
      z.lame = z.side
    }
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
    if (roadkill) {
      const car = roadkill
      const a = (z.tumble = launch(z, car, d))
      car.blood = 1
      z.wind = z.anim = z.rush = z.leap = 0
      this.events.push({
        type: 'roadkill',
        p: point,
        direction: d,
        speed: Math.hypot(car.speed, car.slip),
        side: a.side,
        bounce: false,
        remote: !car.occupied,
      })
    }
    this.kills++
    if (this.race) {
      this.score += this.race.award(z.kind === 'brute' ? 150 : 90, 'ROADKILL', '#ffba72')
      this.sound('crack')
      this.effect(body(z), 'down', undefined, z.y)
      return
    }
    this.challenge?.killed(this, z, crit, !!roadkill)
    if (crit) this.headshots++
    this.chain++
    this.bestChain = Math.max(this.chain, this.bestChain)
    this.streakTime = 3.1
    const value = Math.round(
      INFECTION[z.kind].points * (crit ? 1.5 : 1) * this.multiplier * this.difficulty.score,
    )
    const credits = this.challenge?.locked
      ? 0
      : killReward(z.kind, crit) + (this.world ? (roadkill ? 14 : 9) : 0)
    const bonus = this.challenge?.locked ? 0 : streakBonus(this.chain)
    if (bonus) this.notice(this.chain + ' streak   +' + bonus + ' CR', '#ffce71')
    if (!this.challenge?.locked && !this.charged && ++this.meleeCharge === killsToCharge) {
      this.notice('Melee charged   /   Heavy hit ready', '#6fffee')
      this.sound('pickup')
    }
    this.reward(credits + bonus)
    this.income(
      credits + bonus,
      roadkill ? (roadkill.occupied ? 'Roadkill' : 'Wreck kill') : crit ? 'Headshot' : 'Zombie kill',
    )
    this.score += value
    this.player.hp = Math.min(this.player.max, this.player.hp + 2 * this.count('heart'))
    this.events.push({ type: 'points', value, credits, crit, p: head(z) })
    this.sound(bonus ? 'combo' : 'dead', z)
    if (!crit && !roadkill && z.id % 3 === 0 && dist(z, this.player) < 10)
      this.events.push({ type: 'voice', key: 'choke', z })
    this.effect(body(z), 'down', undefined, z.y)
    if (this.challenge?.id === 'rally') return
    if (z.kind === 'brute' || isBoss(z.kind) || this.kills % 8 === 0 || this.rand() < 0.025)
      this.drop(z, (this.player.hp < 50 && this.rand() < 0.72) || this.rand() < 0.36 ? 'med' : 'ammo')
  }
  private hurt(damage: number, from: Pt) {
    const p = this.player
    if (p.invuln > 0 || p.hp <= 0) return
    const incoming = Math.round(
      damage * this.difficulty.damage * (this.vehicle ? 0.62 / (1 + 0.21 * this.vehicle.tune.armor) : 1),
    )
    const absorbed = Math.min(p.armor, incoming)
    p.armor -= absorbed
    p.hp = Math.max(0, p.hp - incoming + absorbed)
    p.invuln = 0.515
    p.shake += 0.75
    this.events.push({ type: 'hurt', dir: Math.atan2(from.x - p.x, p.z - from.z) })
    this.sound('hurt')
    if (!p.hp) {
      this.phase = 'lost'
      this.shop = new Shop(this.world?.career)
      this.slot = this.previous = STARTER
      this.sound('lost')
    }
  }
  private prepare(z: Zombie, action: Zombie['action'], time: number) {
    z.action = action
    z.delay = z.wind = time
    const mark = Math.atan2(this.player.x - z.x, this.player.z - z.z)
    z.dx = Math.sin(mark)
    z.dz = Math.cos(mark)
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
    else this.events.push({ type: 'voice', key: 'lunge', z })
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
  private fall(z: Zombie, dt: number) {
    if (!tumble(z, dt, this.arena)) return
    const a = z.tumble!
    const speed = Math.hypot(a.dx, a.dz)
    const f = Math.max(1, speed)
    this.events.push({
      type: 'roadkill',
      p: { x: z.x, y: z.y + 0.15, z: z.z },
      direction: { x: a.dx / f, y: 0, z: a.dz / f },
      speed,
      side: a.side,
      bounce: true,
    })
    if (a.bounces === 1 && dist(z, this.player) < 14) this.sound('hit', z)
  }
  private ai(z: Zombie, dt: number) {
    z.hit = Math.max(0, z.hit - dt)
    if (z.hp <= 0) {
      this.fall(z, dt)
      return
    }
    // An outrun enemy can rejoin the pack ahead beyond the fog. Preserve
    // its health, identity and wave credit. Never respawn a dead enemy.
    const p = this.player
    if (
      !this.world &&
      this.challenge?.id !== 'rally' &&
      this.time >= this.ambushReady &&
      dist(p, z) > 125 &&
      !z.wind &&
      !z.climb &&
      !z.leap &&
      !z.rush
    ) {
      if (mileage(p.x) > 40) {
        Object.assign(z, this.roadSpawn(), { pushX: 0, pushZ: 0 })
        this.ambushReady = this.time + 0.48
      } else if (mileage(z.x) > 94) {
        const x = WEST.edge - 78
        Object.assign(z, { x, z: lane(x), pushX: 0, pushZ: 0 })
        this.ambushReady = this.time + 0.48
      }
    }
    const r = Math.hypot(this.vehicle ? this.vehicle.distance(z) : dist(p, z), p.y - z.y),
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
    z.hobble = Math.max(0, z.hobble - dt)
    if (z.climb) {
      z.phase += dt * 6.8
      z.moving = 1
      if (advance(z, z.climb, dt)) z.climb = undefined
      return
    }
    const delta = dt * (z.ice > 0 ? (boss ? 0.74 : 0.32) : 1)
    z.anim = Math.max(0, z.anim - delta)
    z.cd = Math.max(0, z.cd - delta * (z.frenzy ? 1.4 : 1))
    z.stun = Math.max(0, z.stun - delta)
    if (z.stun > 0) {
      z.moving = approach(z.moving, 0, 10, dt)
      return
    }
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
      const moved = Math.hypot(z.x - x, z.z - y)
      const step = footPlant(z, moved, dt)
      if (step && r < 10) this.events.push(step)
      z.rush -= delta
      if (z.rush <= 0 || (contact && skate) || moved < delta * 9) {
        z.rush = 0
        z.stun = 0.86
        this.sound(skate ? 'rattle' : 'slam', z)
      }
      return
    }
    if (z.wind > 0) {
      const turn = pivot(z, Math.atan2(z.dx, z.dz), delta)
      z.gaze = approach(z.gaze, clamp(turn, -0.69, 0.69), 13, dt)
      z.wind = Math.max(0, z.wind - delta)
      z.moving = approach(z.moving, 0, 14, dt)
      if (z.wind === 0) this.strike(z, r)
      return
    }
    const lure = this.decoy?.target(this.arena, z, r, rad)
    const near = r < 1.17 * z.size + 0.24
    const sees = !lure && this.arena.clear(z, p, 0, 1.35)
    const target: Pt & { climb?: Zombie['climb'] } =
      lure ??
      (near && sees
        ? p
        : this.world && p.x < WEST.edge && z.x < WEST.edge
          ? this.vehicle && Math.abs(this.vehicle.speed) > 6
            ? p
            : this.world.navigation.target(z, p, this.arena)
          : (rad > 0.39 ? this.bigFlow : this.flow).target(z, p))
    if ('climb' in target && target.climb && dist(z, target) < 0.55) {
      z.climb = { ...target.climb, from: { x: z.x, y: z.y, z: z.z }, elapsed: 0 }
      z.pushX = z.pushZ = 0
      return
    }
    const yaw = Math.atan2(target.x - z.x, target.z - z.z)
    const turn = pivot(z, yaw, delta)
    const focus = lure ?? p
    const range = lure ? dist(z, lure) : r
    z.reaching = approach(z.reaching, sees || lure ? clamp((6.3 - range) * 0.24, 0, 1) : 0, 5, dt)
    const gaze = Math.atan2(focus.x - z.x, focus.z - z.z) - z.yaw
    z.gaze = approach(z.gaze, sees || lure ? clamp(relativeAngle(gaze), -0.69, 0.69) : 0, 8, dt)
    z.nod = approach(
      z.nod,
      lure
        ? clamp(Math.atan2(z.y + 1.56 * z.size - lure.y, range), 0, 0.76)
        : sees
          ? clamp(Math.atan2(z.y + 1.56 * z.size - p.y - eyeHeight, Math.max(1, dist(z, p))), -0.48, 0.55)
          : 0,
      6,
      dt,
    )
    if (z.cd <= 0 && sees) {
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
    }
    const stay =
      (lure && range < rad + 0.39) ||
      (near && sees && this.arena.clear(z, p, 0, 0.85)) ||
      (z.kind === 'bloater' && sees && r < 12 && r > 4)
    const velocity =
      delta * z.speed * (z.anim > 0 ? 0.23 : 1) * (boss && z.hp < z.max * 0.45 ? 1.55 : z.frenzy ? 1.56 : 1)
    const x0 = z.x,
      z0 = z.z,
      y0 = z.y
    if (!stay) {
      // Shorten the first steps of a sharp turn, especially after a
      // decoy expires, so the feet don't sprint backwards under the body.
      const travel = velocity * cadence(z) * clamp(1.52 - 0.46 * Math.abs(turn), 0.24, 1)
      this.arena.slide(z, Math.sin(yaw) * travel, Math.cos(yaw) * travel, rad)
    }
    const moved = Math.hypot(z.x - x0, z.z - z0)
    if (moved > 0.0001) z.slope = approach(z.slope, clamp((z.y - y0) / moved, -0.71, 0.71), 17, dt)
    const step = footPlant(z, moved, dt)
    if (step && r < 10) this.events.push(step)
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
      if (this.vehicle) {
        const next = { x: a.x, y: a.y, z: a.z }
        this.vehicle.separate(next, ra)
        if (next.x !== a.x || next.z !== a.z) this.arena.slide(a, next.x - a.x, next.z - a.z, ra)
        continue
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
    const run = this.strip
    if (run) {
      if (input.reload) {
        run.save()
        this.startStrip(run.career, run.id, run.index, run.route)
        return
      }
      const v = run.car,
        boosting = v.boosting,
        gear = v.gear,
        count = run.countdown,
        finish = run.finish
      run.tick(dt, input, this.events)
      this.time += dt
      this.rearView = input.aim
      Object.assign(this.player, { x: v.x, z: v.z, yaw: v.yaw })
      if (count && !run.countdown) this.sound('ignition')
      else if (Math.ceil(count) !== Math.ceil(run.countdown)) this.sound('bolt')
      if (!boosting && v.boosting) this.sound('boost')
      if (v.gear > gear) this.sound('gear')
      if (!finish && run.finish) this.sound(run.won ? 'victory' : 'loaded')
      return
    }
    if (this.countDown(dt)) return
    if (this.phase !== 'fight' && this.phase !== 'cleared') return
    const mission = this.challenge
    if (mission && !mission.started) {
      if (input.forward <= 0) return
      mission.started = true
    }
    this.time += dt
    this.waveTime += dt
    if (this.vehicle?.blood) this.vehicle.blood = Math.max(0, this.vehicle.blood - dt * 0.68)
    if (this.ramDelay.size > 45)
      for (const [id, expiry] of this.ramDelay) if (expiry < this.time) this.ramDelay.delete(id)
    if (this.race) return this.raceTick(dt, input, this.race)
    for (const door of this.panels)
      if (door.update(dt, this.player, this.enemies))
        this.sound('door', { x: door.x, y: door.bottom, z: door.z })
    const w = this.world
    const contact = (c: Car) => this.arena.contact(c, w?.colliders ?? this.cars, w?.here.plan)
    for (const car of this.cars) {
      if (car.occupied) continue
      coolRack(car, dt)
      if (car.recoil) {
        if (coast(car, dt, contact, this.secondaryImpact)) {
          this.flow.refresh()
          this.bigFlow.refresh()
          w?.navigation.reset()
        }
      } else if (car.damage.time < 1) car.damage.update(dt)
    }
    if (w) {
      const passed = w.traffic.tick(
        dt,
        w.index,
        this.player,
        this.vehicle,
        this.cars,
        contact,
        this.secondaryImpact,
        w.police.units.length ? w.police : undefined,
      )
      if (passed && w.job?.kind !== 'race') {
        this.reward(12)
        this.income(12, 'Close pass')
        this.sound('bolt')
      }
      w.refresh()
      if (w.job?.kind === 'race' && w.job.elapsed < 0) input = { ...idle(), brake: true }
    }
    const throwDecoy = !!input.horn && !input.interact && !this.vehicle
    if (input.interact && mission?.id !== 'rally') {
      const use = !this.nearbyCase && !this.terminal
      const target = use && this.extortionTarget(input.aim)
      const car = this.vehicle ?? (use ? this.nearbyCar : undefined)
      if (target && w) {
        const amount = w.here.neighbours.extort(this, target)
        this.reward(amount)
        this.income(amount, 'Extortion')
        this.sound('pickup')
        input = { ...input, interact: false, fire: false, dash: false }
      } else if (car) {
        this.useCar(car)
        input = { ...input, interact: false, fire: false, aim: false, dash: false }
      } else {
        const person = use && !this.route && this.neighbour
        if (person) this.talk(person)
        else this.search()
      }
    }
    this.distract(dt, throwDecoy)
    this.move(dt, input)
    if (w) {
      for (const car of w.colliders) if (car.recoil && dist(car, this.player) < 84) this.strikeWithCar(car)
      const payout = w.drift.tick(
        dt,
        w.job?.kind === 'race' ? undefined : this.vehicle,
        !!(input.brake || input.dash),
      )
      if (payout) {
        this.reward(payout)
        this.income(payout, 'Drift')
        this.sound('pickup')
      }
      this.travel(w)
      w.here.neighbours.tick(this, dt)
      const outcome = w.police.tick(this, dt, contact, this.secondaryImpact)
      if (outcome) {
        if (outcome.arrested) {
          this.finishJob('Arrested')
          w.income = undefined
          this.sound('empty')
          this.notice('Arrested   /   Fine  ' + outcome.fine + ' CR', '#ffb292')
        } else this.notice('Police search ended', '#79ffd1')
      }
      this.contracts(w, dt)
    }
    this.shoot(dt, input)
    this.streakTime = Math.max(0, this.streakTime - dt)
    if (!this.streakTime) this.chain = 0
    this.projectiles(dt)
    this.shockwaves(dt)
    if (!this.player.hp) return
    this.loot(dt)
    if (this.enemies.length) {
      this.flow.update(this.trip?.to ?? this.player)
      if (this.enemies.some((z) => zRadius(z) > 0.39)) this.bigFlow.update(this.trip?.to ?? this.player)
    }
    for (const z of this.enemies) {
      this.ai(z, dt)
      if (!this.player.hp) return
    }
    this.separate()
    this.enemies = this.enemies.filter((z) => z.death < lifetime(z))
    if (this.phase === 'cleared') {
      this.clearTime = Math.max(0, this.clearTime - dt)
      if (!this.clearTime && !this.onBreak) {
        this.phase = 'won'
        this.sound('victory')
      }
      return
    }
    if (mission) mission.tick(this, dt, this.challengeSpawn)
    else this.capture(dt)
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
      if (nearest && dist(nearest, this.player) < 30) {
        if (isBoss(nearest.kind)) this.sound('growl', nearest)
        else this.events.push({ type: 'voice', key: 'groan', z: nearest })
      }
      this.roar = 1.6 + this.rand() * 2.1
    }
    if (!mission && !this.world && !this.left) this.clearWave()
  }
}
