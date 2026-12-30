import { GUNS, INFECTION, type Kind, type GunID } from './content'
import { newTune, type Make, type Tune } from './collection'
import type { Game, Zombie } from './game'
import { clamp, dist, type Pt } from './math'
import { lane, mileage } from './highway'
import { venueName, WEST } from './west'
import { streetName } from './district'

export const rallyGoal = 36,
  gateGoal = 4,
  rallyLength = 2160,
  gridOffset = 5
export const missions = [
  {
    id: 'arsenal',
    name: 'Arsenal Rush',
    icon: 'burst',
    seconds: 75,
    prize: 165,
    color: '#ffbe65',
    objective: 'Get two kills with each of 12 weapons. Headshots add 2 seconds.',
    tip: 'Your gun switches automatically. Reload as often as you need.',
    victory: 'Arsenal cleared',
  },
  {
    id: 'signal',
    name: 'Last Signal',
    icon: 'pulse',
    seconds: 140,
    prize: 195,
    color: '#66f9e4',
    objective: 'Broadcast from three marked zones. Reach the helicopter before time runs out.',
    tip: 'Stay inside each ring on foot. Cars can get you between signals.',
    victory: 'Extracted',
  },
  {
    id: 'boss',
    name: 'Boss Rush',
    icon: 'skull',
    seconds: 110,
    prize: 215,
    color: '#ff7056',
    objective: 'Hunt all three local bosses. Each takedown restores health and ammunition.',
    tip: 'Start with a rifle, a shotgun and a launcher. Use your dash to dodge attacks.',
    victory: 'Bosses defeated',
  },
  {
    id: 'rally',
    name: 'Roadkill Rally',
    icon: 'car',
    seconds: 90,
    prize: 180,
    color: '#91cfff',
    objective: 'Get ' + rallyGoal + ' kills and pass ' + gateGoal + ' green gates before the 2.16 km finish.',
    tip: 'Each green gate repairs the car, refills boost and adds 3 seconds.',
    victory: 'Road cleared',
  },
] as const
export type Mission = (typeof missions)[number]
export type MissionId = Mission['id']
export const missionKey = (id: MissionId, cinema: boolean) => id + (cinema ? '-cinema' : '-motel')
export type Ride = { make: Make; tune: Tune }
export const trialCar = (): Ride => ({ make: 'marauder', tune: { ...newTune(), setup: 3 } })
const weapon = (id: GunID) => GUNS.findIndex((g) => g.id === id)
export const ladder = (
  [
    'service',
    'buzz',
    'pump',
    'rattler',
    'twin',
    'frost',
    'arc',
    'eagle',
    'gale',
    'prism',
    'rocket',
    'volta',
  ] satisfies GunID[]
).map(weapon)
export const signalRadius = 2.7
const flightSeconds = 5.54
// Approach over the low south fence, clear of the grandstands and the
// high-rises to the west. Sound and the airframe share this path.
export function helicopter(t: number, approach: number) {
  const f = (1 - approach) ** 2
  return {
    x: -1.94 - 9 * f + 0.24 * Math.cos(t * 0.75),
    y: 4.77 + 13.5 * f + 0.149 * Math.sin(t * 2.53),
    z: -0.74 + 65 * f + Math.sin(t * 1.42) * 0.227,
  }
}
export const rallyMeters = (p: Pt) => Math.max(0, mileage(p.x) - gridOffset)
export const rallyPoint = (meters: number, offset = 0) => {
  const x = WEST.edge - gridOffset - meters
  return { x, z: lane(x) + offset }
}
export function route(cinema: boolean) {
  return [
    { x: 0, z: -9, name: cinema ? 'Drive-in lot' : 'Motel lot', hold: 5 },
    { x: WEST.x, z: 0, name: venueName(cinema), hold: 6 },
    { x: -16, z: 46, name: streetName(cinema), hold: 7 },
    { x: -78, z: 62, name: 'Extraction', hold: 3 },
  ]
}
type Spawn = (kind: Kind, at?: Pt) => Zombie
const news = (g: Game, message: string, color = '#94ffec') => g.events.push({ type: 'notice', message, color })
const refill = (g: Game, hp: number) => {
  g.player.hp = Math.min(g.player.max, g.player.hp + hp)
  g.weapons.forEach((w, i) => {
    w.rounds = GUNS[i].capacity
    w.stock = GUNS[i].stock
  })
  g.reloadLeft = 0
}
const pack: Kind[] = [
  'drifter',
  'sprinter',
  'drifter',
  'drifter',
  'bloater',
  'drifter',
  'sprinter',
  'leaper',
  'drifter',
  'skater',
  'drifter',
  'sprinter',
  'drifter',
  'siren',
]
const bosses: Kind[][] = [
  ['keeper', 'warden', 'manager'],
  ['headliner', 'conductor', 'usher'],
]

export class Challenge {
  readonly spec: Mission
  readonly stops: ReturnType<typeof route>
  readonly chiefs: Kind[]
  readonly gates: { x: number; z: number; collected: boolean }[] = []
  seconds: number
  stage = 0
  progress = 0
  inside = false
  started = true
  intermission = 0
  inbound = 0
  boss?: Zombie
  gateCount = 0
  rams = 0
  extra = 0
  reason = ''
  best = 0
  bonus = 0
  settled = false
  private delay = 0.5
  private group = 0
  private row = 0
  private nextPack = 43
  private comboKills = 0
  constructor(
    readonly id: MissionId,
    readonly cinema: boolean,
    readonly ride = trialCar(),
  ) {
    this.spec = missions.find((m) => m.id === id)!
    this.seconds = this.spec.seconds
    this.stops = route(cinema)
    this.chiefs = bosses[Number(cinema)]
    if (id === 'rally') {
      this.started = false
      for (let i = 1; i <= 9; i++) {
        const side = (i + Number(cinema)) % 2 === 1 ? -1 : 1
        this.gates.push({ ...rallyPoint(i * 224, i % 3 ? side * 3.8 : 0), collected: false })
      }
    }
  }
  get key() {
    return missionKey(this.id, this.cinema)
  }
  get signal() {
    return this.id === 'signal' ? this.stops[Math.min(this.stage, 3)] : undefined
  }
  arrivalLeft(time: number) {
    return Math.max(0, this.inbound + flightSeconds - time)
  }
  arrival(time: number) {
    return clamp(1 - this.arrivalLeft(time) / flightSeconds, 0, 1)
  }
  get locked() {
    return this.id === 'arsenal' || this.id === 'rally'
  }
  get weapon() {
    return ladder[Math.min(this.stage, ladder.length - 1)]
  }
  get finish() {
    return rallyPoint(rallyLength)
  }
  get description() {
    switch (this.id) {
      case 'arsenal':
        return 'Weapon ' + Math.min(this.stage + 1, ladder.length) + ' / ' + ladder.length
      case 'boss':
        return this.stage + ' / 3 bosses'
      case 'signal':
        return Math.min(3, this.stage) + ' / 3 signals'
      case 'rally':
        return this.rams + ' rams · ' + this.gateCount + ' gates'
    }
  }
  private grant(g: Game, slot: number) {
    g.shop.grant(slot)
    g.equip(slot)
  }
  private sendBoss(g: Game, spawn: Spawn) {
    const kind = this.chiefs[this.stage]
    this.boss = spawn(kind, this.stage === 0 ? { x: 0, z: -9 } : undefined)
    for (let i = 0; i <= this.stage; i++) spawn(i === 0 ? 'sprinter' : i === 1 ? 'leaper' : 'shell')
    g.events.push({ type: 'sound', name: 'boss' })
    news(g, INFECTION[kind].name, '#ff936c')
  }
  begin(g: Game, spawn: Spawn) {
    if (this.id === 'rally') {
      this.populateRoad(g, spawn)
      return
    }
    if (this.id === 'boss') {
      g.player.armor = 40
      g.perks.push('reload', 'dash')
      g.shop.grant(weapon('rocket'))
      g.shop.grant(weapon('riot'))
      this.grant(g, weapon('rattler'))
      this.sendBoss(g, spawn)
      this.delay = 3
    } else {
      if (this.id === 'arsenal') {
        g.perks.push('reload')
        this.grant(g, this.weapon)
        g.caches = []
      } else {
        g.shop.grant(weapon('pump'))
        this.grant(g, weapon('buzz'))
        g.player.armor = 25
      }
      for (const [x, z] of [
        [0, -1.8],
        [4.4, -5.8],
        [-4.25, -2.9],
        [1.68, -11.3],
      ])
        spawn('drifter', { x, z })
      g.events.push({ type: 'sound', name: 'wave' })
    }
  }
  killed(g: Game, z: Zombie, headshot: boolean, ram: boolean) {
    if (this.id === 'arsenal') {
      if (headshot) {
        this.seconds += 2
        this.extra += 2
      }
      // Resolve a complete shotgun blast or chain attack before switching.
      // Excess kills still pay points, but cannot skip a weapon.
      this.comboKills = Math.min(2, this.comboKills + 1)
      this.progress = this.comboKills / 2
    } else if (this.id === 'boss' && z === this.boss) {
      this.stage++
      this.boss = undefined
      this.intermission = 2.65
      // A rocket can kill the boss while projectiles are being iterated.
      // Invalidate incoming attacks immediately, including the Headliner's flares.
      for (const orb of g.orbs) if (orb.type === 'acid' || orb.type === 'flare') orb.left = 0
      g.beats = []
      if (this.stage < 3) {
        refill(g, 45)
        g.perks.push(this.stage === 1 ? 'power' : 'haste')
        g.player.invuln = 1.25
        news(g, this.stage === 1 ? 'Resupplied  /  Damage up' : 'Resupplied  /  Fire rate up')
        g.events.push({ type: 'sound', name: 'mend' })
      }
    } else if (this.id === 'rally' && ram) {
      this.rams++
      g.score += 150
      if (this.rams % 5 === 0) {
        g.vehicle!.boost = clamp(g.vehicle!.boost + 0.25, 0, 1)
        news(g, '5 rams   /   +25% boost', '#ffce74')
      }
    }
  }
  private populateRoad(g: Game, spawn: Spawn) {
    const meters = rallyMeters(g.player)
    while (this.nextPack < meters + 144 && this.nextPack < rallyLength - 6) {
      const row = this.row++
      const center = [0, -3, 2, -1, 4, 0, -4, 1, 3][row % 9] * (this.cinema ? -1 : 1)
      for (let j = -1; j <= 1 + (row % 3 === 2 ? 1 : 0); j++) {
        const offset = clamp(center + j * 1.89, -7.25, 7.25)
        const z = spawn(
          j === 0 && row % 6 === 4 ? 'brute' : (row + j) % 3 ? 'drifter' : 'sprinter',
          rallyPoint(this.nextPack + Math.abs(j) * 2.45, offset),
        )
        z.cd = 0.45
      }
      this.nextPack += 47 + (row % 3) * 4
    }
  }
  private road(g: Game, dt: number, spawn: Spawn) {
    const car = g.vehicle!
    for (const gate of this.gates) {
      if (gate.collected || car.distance(gate) > 1.45) continue
      gate.collected = true
      this.gateCount++
      this.seconds += 3
      this.extra += 3
      car.damage.reset()
      car.boost = 1
      for (const gun of car.barrels) {
        gun.hot = false
        gun.heat = 0
      }
      g.score += 500
      g.events.push(
        { type: 'sound', name: 'bolt' },
        { type: 'burst', p: { ...gate, y: 0.5 }, fx: 'mend', radius: 2.7 },
      )
      news(g, 'Repaired   /   Full boost   /   +3 sec')
    }
    this.progress = clamp(rallyMeters(car) / rallyLength, 0, 1)
    g.enemies = g.enemies.filter((z) => z.x < car.x + 32 && z.x > car.x - 176)
    this.populateRoad(g, spawn)
    if (this.progress >= 1)
      this.finishRun(
        g,
        g.kills < rallyGoal ? 'Missed kill quota' : this.gateCount < gateGoal ? 'Missed gate quota' : '',
      )
    if (car.x > WEST.edge + 6) this.finishRun(g, 'Left the course')
    this.roadWarning(g, dt)
  }
  private roadWarning(g: Game, dt: number) {
    if (g.kills >= rallyGoal && this.gateCount >= gateGoal && this.stage === 0) {
      this.stage = 1
      news(g, 'Quota met   /   Reach the finish')
      g.events.push({ type: 'sound', name: 'combo' })
    }
    this.delay -= dt
    if (this.delay <= 0 && Math.sin(g.vehicle!.yaw) < -0.15) {
      news(g, 'Wrong way   /   Stop and turn around', '#ffb65a')
      this.delay = 2
    }
  }
  private broadcast(g: Game, dt: number) {
    const p = g.player,
      site = this.signal!
    this.inside = !g.vehicle && !g.trip && Math.abs(p.y) < 0.1 && dist(p, site) <= signalRadius
    // Partial transmissions are checkpointed. It is safe to duck out of
    // the ring to dodge an attack or regroup on the other side of the radio.
    if (!this.inside || (this.stage === 3 && this.arrivalLeft(g.time))) return
    this.progress = clamp(this.progress + dt / site.hold, 0, 1)
    if (this.progress < 1 - 1e-8) return
    this.stage++
    if (this.stage === 3) this.inbound = g.time
    if (this.stage === 4) return this.finishRun(g)
    this.progress = 0
    this.inside = false
    g.score += 750
    refill(g, 25)
    g.events.push(
      { type: 'sound', name: 'mend' },
      { type: 'burst', p: { ...site, y: 0.28 }, fx: 'sonic', radius: 4 },
    )
    news(g, this.stage === 3 ? 'Helicopter inbound' : 'Signal sent   /   Resupplied')
  }
  private reinforce(g: Game, dt: number, spawn: Spawn) {
    const hunt = this.id === 'boss',
      arsenal = this.id === 'arsenal'
    const cap = hunt ? 3 + this.stage * 2 : arsenal ? 7 + Math.floor(this.stage / 2) : 7 + this.stage * 3
    this.delay -= dt
    if (this.delay > 0 || this.intermission || g.left >= cap || g.enemies.length >= 25) return
    const id = this.group++
    const kind = pack[id % pack.length]
    spawn(hunt && id % 3 === 2 ? 'sprinter' : kind)
    this.delay = hunt ? 2.75 : arsenal ? 0.84 : this.inside ? 0.52 : 1.18
  }
  private finishRun(g: Game, reason = '') {
    if (g.phase !== 'fight') return
    this.reason = reason
    g.phase = reason ? 'lost' : 'won'
    if (!reason) g.score += 2000 + Math.floor(this.seconds) * 30
    g.events.push({ type: 'sound', name: reason ? 'lost' : 'victory' })
  }
  tick(g: Game, dt: number, spawn: Spawn) {
    const before = Math.ceil(this.seconds)
    this.seconds = Math.max(0, this.seconds - dt)
    if (before <= 6 && Math.ceil(this.seconds) < before && this.seconds)
      g.events.push({ type: 'sound', name: 'beat' })
    if (this.id === 'arsenal') {
      g.ammo.stock = g.gun.stock
      if (this.comboKills >= 2) {
        this.stage++
        if (this.stage === ladder.length) return this.finishRun(g)
        this.progress = this.comboKills = 0
        // Spent rockets may still be in the air. Their damage belongs
        // to the previous weapon, so only enemy projectiles carry over.
        g.orbs = g.orbs.filter((o) => o.type === 'acid' || o.type === 'flare')
        this.grant(g, this.weapon)
        g.player.hp = Math.min(g.player.max, g.player.hp + 6)
        news(g, GUNS[this.weapon].name + '   /   ' + (this.stage + 1) + ' of ' + ladder.length, '#ffdf8e')
      }
    } else if (this.id === 'signal') this.broadcast(g, dt)
    else if (this.id === 'boss') {
      if (this.stage >= 3) return this.finishRun(g)
      if (this.intermission) {
        this.intermission = Math.max(0, this.intermission - dt)
        if (!this.intermission) this.sendBoss(g, spawn)
      }
    } else this.road(g, dt, spawn)
    if (!this.seconds) return this.finishRun(g, 'Time expired')
    if (g.phase === 'fight' && this.id !== 'rally') this.reinforce(g, dt, spawn)
  }
}
