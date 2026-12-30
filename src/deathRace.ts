import { mounts, newTune, slotBit } from './collection'
import { Car, drive } from './driving'
import { GUNS } from './content'
import { coolRack } from './sentry'
import type { GameEvent, Input } from './game'
import { clamp, dist, type Vec } from './math'

export const deathCourse = 3
const laneX = -300
const clear = () => undefined
const roster = [
  { name: 'ASH', make: 'pickup', slot: 2, x: -6.4, hp: 115 },
  { name: 'RIOT', make: 'patrol', slot: 3, x: 2.3, hp: 125 },
  { name: 'VIPER', make: 'rally', slot: 1, x: 6.45, hp: 102 },
] as const
export class Racer {
  hp: number
  fireIn = 0
  burn = 0
  impact = 0
  ram = 0
  destroyedAt = -1
  constructor(
    readonly car: Car,
    readonly name: string,
    readonly max: number,
    readonly lane: number,
  ) {
    this.hp = max
  }
  get pos() {
    const c = this.car
    return { x: c.x, y: c.mountHeight, z: c.z }
  }
}
type Flight = {
  from: Racer
  target: Racer
  weapon: number
  age: number
  time: number
  damage: number
  start: Vec
  aim: Vec
  speed: number
  resolved: boolean
}
type Burst = { p: Vec; age: number; large: boolean }
export function shotPoint(f: Flight, t: number) {
  return {
    x: f.start.x + (f.aim.x - f.start.x) * t,
    y: f.start.y + (f.aim.y - f.start.y) * t + (f.weapon === 1 ? Math.sin(Math.PI * t) * 1.5 : 0),
    z: f.start.z + (f.aim.z - f.start.z) * t - f.speed * f.age,
  }
}
const turn = (r: Racer, target: Racer, dt: number) => {
  const c = r.car,
    t = c.turret
  const local = c.local(target.car),
    angle = Math.atan2(-local.x, -local.z) - t.yaw
  const delta = Math.atan2(Math.sin(angle), Math.cos(angle))
  t.yaw += clamp(delta, -10 * dt, 10 * dt)
  t.pitch = Math.atan2(target.car.mountHeight - c.mountHeight, Math.max(1, dist(c, target.car)))
  return Math.abs(delta) < 0.16
}
export class DeathRace {
  readonly player: Racer
  readonly rivals: Racer[]
  readonly loan: boolean
  target?: Racer
  flights: Flight[] = []
  bursts: Burst[] = []
  time = 0
  result = ''
  message = ''
  messageUntil = 0
  get rank() {
    return 1 + this.rivals.filter((r) => r.hp && r.car.z < this.player.car.z).length
  }
  kills = 0
  repairs = 0
  private checkpoint(events: GameEvent[]) {
    const c = this.player.car
    if (!this.player.hp || this.repairs >= 2 || -c.z < (this.repairs + 1) * 1000) return
    this.repairs++
    this.player.hp = this.player.max
    this.player.burn = 0
    c.boost = 1
    c.damage.reset()
    for (const t of c.barrels) {
      t.hot = false
      t.heat = t.cooldown = 0
    }
    for (const [i, r] of this.rivals.entries()) {
      if (r.hp) continue
      const a = r.car
      r.hp = r.max
      r.destroyedAt = -1
      r.ram = 0
      r.fireIn = 1.6 + 0.64 * i
      a.driver = true
      a.x = r.lane
      a.z = c.z - 6 - 4 * i
      a.speed = c.speed * 0.9
      a.yaw = a.slip = a.steer = 0
      a.boost = 1
      a.damage.reset()
      // Rotate the rival weapon assignments on each re-entry.
      const slot = ((roster[i].slot - 1 + this.repairs) % 3) + 1
      a.tune = {
        ...newTune(),
        paint: a.tune.paint,
        jet: c.tune.jet,
        mount: slot,
        fitted: slotBit(slot),
        [mounts[slot - 1].id]: 1,
      }
      Object.assign(a.turret, { hot: false, heat: 0, cooldown: 0, flash: 0 })
    }
    this.flights = []
    this.target = undefined
    this.message = 'PIT GATE   /   REPAIRED + REARMED'
    this.messageUntil = this.time + 1.5
    events.push({ type: 'sound', name: 'pickup' })
  }
  constructor(car: Car) {
    this.loan = !car.tune.mount
    if (this.loan) car.tuneUp({ ...car.tune, mount: 1, fitted: 7, pod: 1, torch: 1, scatter: 1 })
    car.x = laneX - 2.15
    this.player = new Racer(car, 'YOU', Math.round(135 + car.tune.armor * 12), car.x)
    this.rivals = roster.map((m, i) => {
      const x = laneX + m.x
      const c = Car.create(m.make, x, -(i + 1) * 2.2)
      c.tuneUp({
        ...newTune(),
        [mounts[m.slot - 1].id]: 1,
        mount: m.slot,
        fitted: slotBit(m.slot),
        paint: [2, 7, 5][i],
      })
      c.spec = { ...car.spec, thrust: car.spec.thrust * (0.95 + i * 0.036) }
      c.tune.jet = car.tune.jet
      c.paintSeed = i + 21
      c.driver = true
      const r = new Racer(c, m.name, m.hp, x)
      r.fireIn = 1.5 + i * 0.74
      return r
    })
  }
  private impact(r: Racer, damage: number, events: GameEvent[]) {
    if (!r.hp) return
    r.hp = Math.max(0, r.hp - damage)
    const c = r.car
    r.impact = 0.24
    c.damage.wear = 1 - r.hp / r.max
    c.damage.time = 0
    c.damage.shock = r.hp ? 0.24 : 1
    if (!r.hp) {
      r.destroyedAt = this.time
      c.boosting = false
      c.speed *= 0.38
      c.driver = false
      r.burn = 0
      this.bursts.push({ p: r.pos, age: 0, large: true })
      events.push({ type: 'sound', name: 'boom' })
      if (r !== this.player && this.player.hp) {
        this.kills++
        const repair = Math.min(16, this.player.max - this.player.hp)
        this.player.hp += repair
        this.player.car.damage.wear = 1 - this.player.hp / this.player.max
        this.message = r.name + ' DOWN' + (repair >= 1 ? '   /   +' + Math.round(repair) + ' HULL' : '')
        this.messageUntil = this.time + 1.48
      }
    }
  }
  private shoot(r: Racer, to: Racer, events: GameEvent[]) {
    const c = r.car,
      slot = c.tune.mount,
      t = c.turret,
      w = mounts[slot - 1],
      level = c.tune[w.id] - 1
    if (t.hot || t.cooldown || !to.hp) return
    const enemy = r !== this.player
    const range = dist(c, to.car)
    if (range > w.range) return
    t.flash = 0.096
    t.cooldown = w.delay
    t.heat = Math.min(1, t.heat + w.heat / (1 + 0.12 * level))
    t.hot = t.heat >= 1
    // Predict longitudinal travel once at launch. Lane changes can dodge a rocket.
    const time = slot === 1 ? (enemy ? 0.82 : 0.18 + range / 165) : slot === 2 ? 0.11 : 0.072
    const start = r.pos,
      aim = to.pos
    aim.y -= 0.42
    this.flights.push({
      from: r,
      target: to,
      weapon: slot,
      age: 0,
      time,
      start,
      aim,
      speed: to.car.speed,
      damage: (enemy ? [0, 21, 3.3, 14] : [0, 54, 7, 34])[slot] * (1 + 0.23 * level),
      resolved: false,
    })
    events.push({ type: 'shot', gun: GUNS.find((g) => g.id === w.gun)!, mounted: true })
    if (t.hot && !enemy) events.push({ type: 'sound', name: 'empty' })
  }
  private animate(dt: number, events: GameEvent[]) {
    this.bursts = this.bursts.filter((b) => (b.age += dt) < (b.large ? 1.15 : 0.46))
    for (const f of this.flights) {
      f.age += dt
      if (f.age < f.time || f.resolved) continue
      f.resolved = true
      const hit = shotPoint(f, 1),
        r = f.target
      const enemy = f.from !== this.player
      const miss = Math.hypot(hit.x - r.car.x, (hit.z - r.car.z) * 0.32)
      if (f.weapon === 1) {
        this.bursts.push({ p: hit, age: 0, large: false })
        events.push({ type: 'sound', name: 'boom', p: hit })
        if (!enemy)
          for (const other of this.rivals)
            if (other !== r && dist(other.car, hit) < 6) this.impact(other, f.damage * 0.47, events)
      }
      const radius = f.weapon === 1 ? 3.15 : 2.6
      if (!r.hp || miss > radius) continue
      if (f.weapon === 2) r.burn = 0.68
      this.impact(r, f.damage * (1 - (0.38 * miss) / radius), events)
      if (enemy && f.weapon !== 2) events.push({ type: 'sound', name: 'hit' })
    }
    this.flights = this.flights.filter((f) => f.age < f.time + (f.weapon === 1 ? 0 : 0.063))
  }
  private ai(r: Racer, i: number, dt: number, events: GameEvent[]) {
    const c = r.car,
      p = this.player.car
    if (!r.hp) {
      c.speed *= Math.exp(-3 * dt)
      c.z -= c.speed * dt
      c.yaw += dt * 4 * Math.max(0, 1 - this.time + r.destroyedAt)
      return
    }
    const lead = p.z - c.z
    const desired = [0, 19, 6, 11][c.tune.mount] + Math.sin(this.time * 0.85 + i) * 4
    const pace = lead > desired && p.speed > 4 ? 0.14 : 1
    drive(c, dt, pace, 0, false, clear, lead < -4 || (this.time > 1.45 + i * 0.35 && lead < desired - 3))
    // Approach combat range, then match the pack while lining up a shot.
    if (lead > desired && c.speed > Math.max(18, p.speed)) c.speed = Math.max(p.speed, c.speed - dt * 20)
    c.x = r.lane + Math.sin(this.time * (0.78 + 0.11 * i) + i) * 0.66
    const aligned = turn(r, this.player, dt)
    r.fireIn = Math.max(0, r.fireIn - dt)
    if (!r.fireIn && aligned && dist(c, p) < mounts[c.tune.mount - 1].range) {
      this.shoot(r, this.player, events)
      r.fireIn = [0, 3.38, 0.56, 1.87][c.tune.mount]
    }
  }
  tick(dt: number, input: Input, events: GameEvent[]) {
    this.time += dt
    this.checkpoint(events)
    const p = this.player,
      c = p.car
    for (const r of [p, ...this.rivals]) {
      coolRack(r.car, dt)
      r.impact = Math.max(0, r.impact - dt)
      r.ram = Math.max(0, r.ram - dt)
      if (r.burn > 0) {
        r.burn -= dt
        const burn = (r === p ? 3 : 8) * dt
        if (r.hp <= burn) this.impact(r, burn, events)
        else r.hp -= burn
      }
    }
    for (const [i, r] of this.rivals.entries()) {
      this.ai(r, i, dt, events)
      if (!r.hp) continue
      const dx = c.x - r.car.x,
        dz = c.z - r.car.z
      const width = c.w + r.car.w
      if (Math.abs(dx) < width && Math.abs(dz) < c.l + r.car.l - 0.26) {
        c.x = clamp(r.car.x + Math.sign(dx || 1) * (width + 0.08), laneX - 7.9, laneX + 7.9)
        c.slip = 0
        if (!r.ram) {
          r.ram = 1.2
          const force = clamp(Math.abs(c.speed - r.car.speed) + Math.abs(input.strafe) * 8, 4, 25)
          this.impact(r, force * (1 + 0.22 * c.tune.armor), events)
          this.impact(p, force * 0.48, events)
          c.speed *= 0.94
          events.push({ type: 'sound', name: 'slam' })
        }
      }
    }
    let best = Infinity
    this.target = undefined
    for (const r of this.rivals) {
      if (!r.hp) continue
      const d = dist(c, r.car)
      if (d > mounts[c.tune.mount - 1].range) continue
      const score = d + (input.aim && c.z > r.car.z ? 100 : 0) - (r.impact > 0 ? 2 : 0)
      if (score < best) {
        best = score
        this.target = r
      }
    }
    if (this.target && turn(p, this.target, dt) && input.fire && p.hp) this.shoot(p, this.target, events)
    this.animate(dt, events)
  }
}
