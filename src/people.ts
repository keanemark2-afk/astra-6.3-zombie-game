import type { Layout } from './arena'
import { skidPad, type CountyPlan } from './county'
import type { GunID } from './content'
import type { Game } from './game'
import type { Car } from './driving'
import { lane, mileage } from './highway'
import { approach, clamp, dist, rng, TAU, type Pt } from './math'
import type { Venue } from './residences'
import { WEST } from './west'

// Work clothes, first meeting and a second line on the next visit.
export const trades = {
  Medic: ['scrubs', 'Let me check that bite. Hold still.', 'The pharmacy keeps its blue case by the counter.'],
  Mechanic: [
    'coveralls',
    'Hear that rattle? It’s my toolbox. Mostly.',
    'Roll into the garage slowly to get repairs.',
  ],
  Florist: ['apron', 'The dahlias opened just before dark.', 'Take a cutting when the road is safe again.'],
  Courier: [
    'pack',
    'I still run the morning mail route.',
    'The bypass runs parallel to Route 9. Less traffic.',
  ],
  Baker: ['chef', 'Last batch of cinnamon rolls. Want one?', 'The starter survived three days without power.'],
  Ranger: [
    'ranger',
    'Keep your light low near the tree line.',
    'I marked the path with lanterns. Look for the warm ones.',
  ],
  DJ: [
    'phones',
    'I take requests. Just keep the doors open.',
    'The speakers are off. I can still feel the bass.',
  ],
  Librarian: [
    'coat',
    'We stopped charging late fees on day one.',
    'I’ve been saving an atlas for the next driver.',
  ],
  Farmer: ['ranger', 'Picked these apples before the sirens.', 'Those windmill sails never stop turning.'],
  Artist: [
    'beret',
    'Stand there. I like the light on your jacket.',
    'I’m painting every house before the colours fade.',
  ],
  Tailor: ['coat', 'I can patch that vest while you wait.', 'I sewed a map into the lining of my coat.'],
  Firefighter: ['rescue', 'Everyone out of the stairwell? Good.', 'Save a dash for when they corner you.'],
  Photographer: [
    'camera',
    'One more picture before the sun goes down.',
    'Best view in town is from the tower roofs.',
  ],
  Engineer: [
    'vest',
    'The grid is still holding. For now.',
    'Restore power in B1, then send a signal on the roof.',
  ],
  Skater: [
    'hood',
    'Smoothest concrete in town is by the circuit.',
    'Watch the corners. The infected can skate, too.',
  ],
  Barista: [
    'apron',
    'One double espresso for the road.',
    'People come for the coffee and stay for the company.',
  ],
  Sailor: ['stripe', 'The harbour light is still on tonight.', 'I miss the sound of gulls in the morning.'],
  Musician: [
    'jacket',
    'Got a minute? I’m tuning up for the night shift.',
    'I learnt my first song on a piano just like that.',
  ],
  Conductor: [
    'suit',
    'Last train went by with all the lights out.',
    'Keep clear of the tracks near the windmill.',
  ],
  Host: ['suit', 'Come on in. We can always fit one more.', 'Front and back doors stay open for a quick exit.'],
  Scout: ['pack', 'Keep this with you. It’s a long road.', 'A decoy draws them away if the path is clear.'],
  Projectionist: [
    'stripe',
    'The film’s on a loop until we get a new reel.',
    'The ticket booth is open. No charge tonight.',
  ],
  Nurse: ['scrubs', 'Sit down a second. You’ve been running.', 'We keep a kit here for travellers.'],
  Dispatcher: [
    'phones',
    'I can hear drivers all the way across the pass.',
    'Six supply cases on the route. Check your map.',
  ],
} as const
type Job = keyof typeof trades
const jobs = Object.keys(trades) as Job[]
const hosts: Record<Venue, Job> = {
  home: 'Tailor',
  cafe: 'Barista',
  flora: 'Florist',
  lodge: 'Ranger',
  loft: 'Artist',
  books: 'Librarian',
  studio: 'Musician',
  hotel: 'Host',
  farm: 'Farmer',
  beacon: 'Sailor',
  hall: 'Conductor',
  workshop: 'Mechanic',
}
const names =
  'Amara Theo Sora Hana Elias Mateo Lin Imani Aya Niko Camila Jo Priya Luis Dylan Sam Rami Esther Kenji Lucia Ruby Nia Alex Minh Zahra Ravi Jean Ben Rose Mo Noor Ren Devi Omar Ayo Ada Inez Mae Finn Kai Anika Safiya Malika Ana Yu Jae Leo Sasha Idris Ari Adaeze Milan Esme Ash'.split(
    ' ',
  )
const surnames =
  'Roy Carter Silva Zhao Santos Rossi Bello Martin Singh Kim Lee Flores Ellis Okafor Wu Lewis Park Khan Cruz Tan Sato Tran Brooks Ali Malik Scott Reyes Ortiz Rahman Jones'.split(
    ' ',
  )
export type Person = Pt & {
  id: number
  name: string
  job: Job
  seed: number
  weapon?: GunID
  home: Pt
  territory: Pt
  width: number
  depth: number
  goal: Pt
  wait: number
  speed: number
  yaw: number
  phase: number
  stride: number
  panic: number
  wave: number
  visits: number
  helped: boolean
  place: string
  attention: number
  cash: number
  surrender: number
  sidewalk?: number
  displaced?: boolean
  calling?: boolean
  fear?: Pt
  impact?: { vx: number; vz: number; elapsed: number; duration: number; fall: boolean }
}
export class Neighbours {
  readonly people: Person[] = []
  readonly active: Person[] = []
  private random: () => number
  speech?: { person: Person; line: string; reward: string; until: number }
  private resident(
    p: Pt,
    territory: Pt,
    width: number,
    depth: number,
    place: string,
    job: Job,
    weapon?: GunID,
    sidewalk?: number,
  ) {
    const r = this.random
    const seed = Math.floor(r() * 0x7fffffff)
    const person: Person = {
      ...p,
      home: p,
      territory,
      width,
      depth,
      place,
      job,
      id: this.people.length,
      weapon,
      sidewalk,
      name: names[Math.floor(r() * names.length)] + ' ' + surnames[Math.floor(r() * surnames.length)],
      seed,
      goal: p,
      wait: r() * 1.7,
      speed: 1.04 + r() * 0.71,
      yaw: r() * TAU,
      phase: r() * TAU,
      stride: 0,
      panic: 0,
      wave: 0,
      visits: 0,
      helped: false,
      attention: 0,
      cash: 6 + (seed % 23),
      surrender: 0,
    }
    this.people.push(person)
    return person
  }
  constructor(arena: Layout, plan: CountyPlan) {
    const r = (this.random = rng(arena.multi ? 8891 : 23609))
    const pick = <T>(list: T[]) => list[Math.floor(r() * list.length)]
    const group = (
      x: number,
      z: number,
      width: number,
      depth: number,
      count: number,
      place: string,
      host?: Job,
      weapon?: GunID,
      sidewalk?: number,
    ) => {
      for (let i = 0; i < count; i++) {
        for (let n = 0; n < 45; n++) {
          const p = { x: x + (r() * 2 - 1) * width, z: z + (r() * 2 - 1) * depth }
          if (sidewalk) {
            p.z += lane(p.x) - lane(x)
            if (Math.abs(p.x - skidPad.x) < skidPad.w / 2 && Math.abs(p.z - skidPad.z) < skidPad.d / 2 + 0.5)
              continue
          }
          if (
            !arena.free(p, 0.4) ||
            dist(p, { x: 0, z: 9.5 }) < 3.4 ||
            this.people.some((a) => Math.abs(a.x - p.x) < 1.16 && dist(a, p) < 1.16)
          )
            continue
          this.resident(
            p,
            { x, z },
            width,
            depth,
            place,
            !i && host ? host : pick(jobs),
            i ? undefined : weapon,
            sidewalk,
          )
          break
        }
      }
    }
    group(0, 1.3, 3.3, 4.1, 3, arena.name, 'Scout')
    for (const side of [-1, 1]) {
      // The starter car pulls straight through this courtyard. Keep walkers
      // and their roaming goals on the pedestrian side of the exit lane.
      group(12 * side, -3, 9, 9.4, 4, arena.name)
      group(-66, 10 + side * 5, 4.55, 0.68, 1, 'Pit lane', 'Mechanic')
      group(-66, 41 + side * 7, 5.8, 6, 1, 'Octane 99')
    }
    if (!arena.multi) {
      group(0, 21.73, 3.12, 1.2, 1, 'Midnight', 'Projectionist')
      group(13.68, 1.61, 0.65, 1, 1, 'Tickets', 'Host')
    }
    group(
      WEST.x,
      0,
      2.83,
      6.34,
      2,
      arena.multi ? 'Paradise Diner' : 'Starlight Arcade',
      arena.multi ? 'Baker' : 'DJ',
    )
    group(-9, 22, 29, 3.4, 5, arena.multi ? 'Palm Avenue' : 'Moonlight Row')
    for (const [i, b] of arena.buildings.entries()) {
      const crew: Job[] = arena.multi
        ? ['Tailor', 'Medic', 'DJ', 'Baker']
        : ['Mechanic', 'Barista', 'Projectionist', 'Host']
      group(b.x, b.z, 3.55, 4.45, 1, b.name, crew[i])
      const tower = arena.blocks[i]
      group(tower.x + 2.6, tower.z, 2.12, 5.73, 1, tower.name, 'Engineer')
    }
    const zoneAt = (x: number) => plan.blocks[Math.floor(mileage(x) / 96)].section.zone
    for (const s of plan.sites) {
      const team: Job[] = ['Mechanic', 'Dispatcher', 'Skater', 'Firefighter', 'Engineer', 'Courier']
      const zone = zoneAt(s.x)
      const staff = zone === 'city' ? 5 : zone === 'village' || zone === 'suburb' ? 2 : 1
      group(s.x, s.z, 9.7, 6.39, staff, s.name, team[s.id])
      if (staff > 1) group(s.x, s.z - s.side * 12, 8, 2.5, staff - 1, s.name)
    }
    for (const [i, l] of plan.rooms.entries()) {
      const { name, theme } = l.room
      const weapon: GunID | undefined =
        i === 0
          ? arena.multi
            ? 'swift'
            : 'glacier'
          : l.kind === 'clock'
            ? arena.multi
              ? 'halo'
              : 'lance'
            : undefined
      const zone = zoneAt(l.x)
      // Apartment lobbies and shops see visitors. A cabin or farm may stand empty.
      const count =
        zone === 'city'
          ? 2 + (l.seed % 3)
          : weapon
            ? 2
            : zone === 'village'
              ? Number(l.seed % 3 !== 0) + Number(l.seed % 7 === 0)
              : zone === 'suburb' || zone === 'coast'
                ? Number(l.seed % 2 === 0)
                : Number(l.seed % 4 === 0)
      group(l.x, l.z, l.w / 2 - 1.07, l.d / 2 - 0.96, count, name, weapon ? 'Scout' : hosts[theme], weapon)
    }
    // Keep walkers on actual pavement, including the curves between junctions.
    for (const tile of plan.blocks) {
      const zone = tile.section.zone
      if (zone !== 'city' && zone !== 'suburb' && zone !== 'village') continue
      for (const side of [-1, 1]) {
        const count = zone === 'city' ? 5 + Math.floor(r() * 3) : zone === 'village' ? 2 : Number(r() < 0.65)
        for (let i = 0; i < count; i++) {
          const x = tile.x0 - 16 - ((i + r()) * 64) / count
          if (x > WEST.edge - 52) continue
          group(x, lane(x) + side * 11.36, 7, 0.62, 1, 'Route 9', undefined, undefined, side)
        }
      }
    }
  }
  private flee(a: Person, from: Pt, seconds: number) {
    a.wave = a.surrender = 0
    a.attention = seconds + 3
    a.fear = { x: from.x, z: from.z }
    a.panic = seconds
    a.wait = 0
    a.goal = { x: a.x, z: a.z }
    if (this.speech?.person === a) this.speech = undefined
  }
  private alarm(g: Game, from: Pt, victim?: Person) {
    for (const a of this.active) {
      if (a === victim || a.surrender || dist(a, from) > 10 || !g.arena.clear(a, from, 0, 1.4)) continue
      this.flee(a, from, 2.6 + (a.seed % 3))
    }
  }
  displace(g: Game, car: Car) {
    // The player has a clear foothold beside the door. The driver takes that spot.
    const p = { x: g.player.x, z: g.player.z }
    g.world!.police.crime(g, 'Hijacking', p, undefined, car)
    const driver = this.resident(p, p, 3, 3, 'Roadside', 'Courier')
    driver.displaced = true
    this.flee(driver, car, 4)
    this.alarm(g, p, driver)
  }
  extort(g: Game, a: Person) {
    const amount = a.cash
    if (amount) {
      g.world!.police.crime(g, 'Extortion', a, a)
      a.cash = 0
      this.flee(a, g.player, 5)
      this.alarm(g, a, a)
    }
    return amount
  }
  hit(g: Game, a: Person, direction: Pt, force: number, vehicle = false) {
    g.world!.police.crime(g, vehicle ? 'Hit and run' : 'Assault', a, a, g.vehicle)
    const fall = vehicle || force > 4
    const impulse = vehicle ? clamp(force * 0.54, 4, 14) : clamp(force, 1.8, 4.2)
    a.impact = {
      vx: direction.x * impulse,
      vz: direction.z * impulse,
      elapsed: 0,
      duration: vehicle ? 1.55 : fall ? 0.93 : 0.4,
      fall,
    }
    a.yaw = Math.atan2(-direction.x, -direction.z)
    this.flee(a, g.player, 3)
    if (a.cash) {
      a.panic = 0
      a.surrender = a.impact.duration + 4.5
    }
    this.alarm(g, a, a)
  }
  nearest(g: Game) {
    const p = g.player
    if (g.vehicle || g.trip || p.y !== 0 || g.atShop || g.phase !== 'fight') return
    const dir = g.direction
    let best = 3.23,
      match: Person | undefined
    for (const a of this.active) {
      const d = dist(a, p)
      if (d > 2.95 || a.calling || (a.panic && a.fear)) continue
      const facing = ((a.x - p.x) * dir.x + (a.z - p.z) * dir.z) / (d || 1)
      const score = d + 1.5 * (1 - facing) - (a.surrender ? 0.65 : 0)
      if (facing < 0.37 || score > best || !g.arena.visible(g.eye, { x: a.x, z: a.z, y: 1.47 })) continue
      best = score
      match = a
    }
    return match
  }
  tick(g: Game, dt: number) {
    const p = g.player,
      arena = g.arena,
      r = this.random
    const nearby = this.active
    nearby.length = 0
    for (const a of this.people)
      if (Math.abs(a.x - p.x) < 57 && Math.abs(a.z - p.z) < 57 && dist(a, p) < 57) nearby.push(a)
    const aimed = p.aim > 0.35 && g.extortionTarget()
    if (aimed) {
      aimed.surrender = Math.max(aimed.surrender, 1.25)
      aimed.wave = 0
      this.speech = undefined
    }
    if (this.speech && (g.time > this.speech.until || g.vehicle || dist(p, this.speech.person) > 5.5))
      this.speech = undefined
    if (this.speech) {
      const speaker = this.speech.person
      const dir = g.direction
      if (
        p.y !== 0 ||
        g.flash > 0 ||
        (speaker.x - p.x) * dir.x + (speaker.z - p.z) * dir.z < 0 ||
        !arena.visible(g.eye, { x: speaker.x, z: speaker.z, y: 1.47 })
      )
        this.speech = undefined
    }
    for (const a of nearby) {
      const x = a.x,
        z = a.z,
        d = dist(a, p)
      const dx = p.x - x,
        dz = p.z - z
      const listening = this.speech?.person === a
      a.wave = Math.max(0, a.wave - dt)
      a.attention = Math.max(0, a.attention - dt)
      a.panic = Math.max(0, a.panic - dt)
      if (!a.panic && a.fear && a.displaced) {
        // Once clear, wait off the road instead of walking back to the stolen car.
        a.territory = a.home = { x, z }
        a.width = a.depth = 1.5
      }
      if (!a.panic) a.fear = undefined
      if (a.surrender) {
        a.surrender = Math.max(0, a.surrender - dt)
        if (!a.surrender) this.flee(a, p, 3.4)
      }
      if (a.impact) {
        const hit = a.impact
        hit.elapsed += dt
        const travel = dt * Math.exp(-hit.elapsed * 5.6)
        arena.slide(a, hit.vx * travel, hit.vz * travel, 0.31)
        a.stride = 0
        if (hit.elapsed >= hit.duration) a.impact = undefined
        continue
      }
      const close = !a.calling && !g.vehicle && p.y === 0 && d < 3.7 && !a.surrender && !a.panic
      if (close && !a.attention && arena.clear(a, p, 0, 1.42)) {
        if (a.weapon || a.id % 3 === 0) a.wave = 1.44
        a.attention = 8
      }
      const danger = g.enemies.find(
        (e) => e.hp > 0 && Math.abs(e.y) < 1.6 && dist(a, e) < 5.4 && arena.clear(a, e, 0, 1.24),
      )
      const car = g.vehicle && d < 6 && Math.abs(g.vehicle.speed) > 2.5 ? g.vehicle : undefined
      const threat = car ?? danger
      if (!a.surrender && (threat || a.fear || (!listening && g.flash > 0 && d < 9))) {
        if (!a.fear) a.panic = 1.67
        const away = threat ?? a.fear ?? p
        const angle = Math.atan2(x - away.x, z - away.z)
        if (a.wait >= 0 || dist(a, a.goal) < 0.8 || dist(a.goal, away) < dist(a, away)) {
          for (const turn of [0, 1, -1, 1.8, -1.8]) {
            const goal = { x: x + Math.sin(angle + turn) * 2.35, z: z + Math.cos(angle + turn) * 2.35 }
            if (dist(goal, a.home) < 13 && arena.clear(a, goal, 0.36)) {
              a.goal = goal
              a.wait = -1
              break
            }
          }
        }
      }
      const greet = listening || a.surrender > 0 || (close && a.attention > 5 && !a.panic)
      if (!greet) {
        if (dist(a, a.goal) < 0.18 && a.wait < 0) a.wait = 0.53 + r() * 2.36
        a.wait -= dt
        if (a.wait <= 0 && dist(a, a.goal) < 0.18) {
          a.wait = 0.48
          for (let i = 0; i < 6; i++) {
            const goal =
              i === 5
                ? a.home
                : { x: a.territory.x + (r() * 2 - 1) * a.width, z: a.territory.z + (r() * 2 - 1) * a.depth }
            if (a.sidewalk && goal !== a.home) goal.z += lane(goal.x) - lane(a.territory.x)
            if (dist(a, goal) < 1 || !arena.clear(a, goal, 0.37)) continue
            a.goal = goal
            a.wait = -1
            break
          }
        }
      }
      const moving = !greet && a.wait < 0
      const yaw = greet ? Math.atan2(dx, dz) : moving ? Math.atan2(a.goal.x - x, a.goal.z - z) : a.yaw
      const turn = Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw))
      a.yaw += clamp(turn, -dt * 5.1, dt * 5.1)
      const speed = moving ? (a.panic ? 3.66 : a.speed) * Math.max(0, Math.cos(turn)) : 0
      let vx = Math.sin(a.yaw) * speed,
        vz = Math.cos(a.yaw) * speed
      for (const b of nearby) {
        if (a === b || Math.abs(x - b.x) > 1 || Math.abs(z - b.z) > 1) continue
        const gap = dist(a, b)
        if (gap < 0.84) {
          const force = ((0.84 - gap) * 3.4) / (gap || 1)
          vx += (x - b.x) * force
          vz += (z - b.z) * force
        }
      }
      if (!g.vehicle && p.y === 0 && d < 0.96) {
        const push = clamp(1.01 - d, 0, 0.2) / (d || 1)
        vx -= dx * push * 21
        vz -= dz * push * 21
      }
      if (vx || vz || a.panic || a.surrender) arena.slide(a, vx * dt, vz * dt, 0.31)
      if (g.vehicle && d < 5) g.vehicle.separate(a, 0.37)
      const step = dist(a, { x, z })
      if (speed > 0.5 && step < speed * dt * 0.14) {
        a.goal = { x: a.x, z: a.z }
        a.wait = 0.24
      }
      a.phase = (a.phase + (Math.min(step, 4 * dt) * Math.PI) / (a.panic ? 1.12 : 0.74)) % TAU
      a.stride = approach(a.stride, Math.min(1, step / dt / a.speed), 12, dt)
    }
  }
}
