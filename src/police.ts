import type { Game } from './game'
import type { Person } from './people'
import { Car, drive } from './driving'
import { coast, type ContactTest, type Crash } from './crash'
import { bypass, crossStreets, divide, turnAround } from './county'
import { countySection } from './routes'
import { lane, exitZ, mileage, slope } from './highway'
import { clamp, dist, type Pt } from './math'
import { WEST } from './west'

type Crime = 'Assault' | 'Hit and run' | 'Hijacking' | 'Extortion'
type Sighting = Pt & { vx: number; vz: number; driving: boolean }
type Call = {
  witness: Person | Car
  region: number
  sight: Sighting
  crime: Crime
  delay: number
  severity: number
}
export type Officer = Pt & {
  id: number
  seed: number
  phase: number
  stride: number
  yaw: number
  officer: true
}
const sighting = (p: Pt, car?: Car): Sighting => ({
  x: p.x,
  z: p.z,
  y: p.y ?? 0,
  vx: car ? -Math.sin(car.yaw) * car.speed : 0,
  vz: car ? -Math.cos(car.yaw) * car.speed : 0,
  driving: !!car,
})
function sees(g: Game, observer: Person | Officer | Car, point: Pt, range: number) {
  if (dist(observer, point) > range) return false
  const car = observer instanceof Car ? observer : undefined
  return g.arena.visible(
    { x: observer.x, z: observer.z, y: car ? Math.min(car.h - 0.14, 1.68) : 1.57 },
    { x: point.x, z: point.z, y: (point.y ?? 0) + 1.37 },
    car,
  )
}
function witness(g: Game, at: Pt, victim: Person | undefined, quiet: boolean) {
  const w = g.world!
  let nearest: Person | Car | undefined
  let best = quiet ? 15 : 25
  for (const a of w.here.neighbours.active) {
    if (a === victim || a.impact || a.surrender) continue
    const r = dist(a, at)
    if (r >= best) continue
    const facing = (at.x - a.x) * Math.sin(a.yaw) + (at.z - a.z) * Math.cos(a.yaw)
    if (r > (quiet ? 4 : 10) && facing < -0.2 * r) continue
    if (!sees(g, a, at, best)) continue
    nearest = a
    best = r
  }
  if (nearest) return nearest
  best = quiet ? 10 : 30
  for (const c of w.traffic.nearby) {
    if (c.recoil || c === g.vehicle || dist(at, c) > best || c.local(at).z > 2) continue
    if (!sees(g, c, at, best)) continue
    nearest = c
    best = dist(c, at)
  }
  return nearest
}
function flip(q: Sighting) {
  turnAround(q)
  q.vx *= -1
  q.vz *= -1
}
export class Police {
  readonly units: Patrol[] = []
  level = 0
  call?: Call
  last?: Sighting
  crimeName?: Crime
  seen = false
  lost = 0
  arrest = 0
  private response = 0
  private backup = 0
  private sustained = 0
  private serial = 0
  get active() {
    return !!this.call || this.level > 0
  }
  get searchTime() {
    return 14 + 5 * this.level
  }
  get phase() {
    if (this.arrest) return 'Arresting'
    if (this.seen) return 'Pursuit'
    if (this.level) return this.units.length ? 'Searching' : 'Dispatched'
    return this.call ? 'Reporting' : 'Clear'
  }
  cross() {
    if (this.call) flip(this.call.sight)
    if (this.last) flip(this.last)
    for (const u of this.units) {
      turnAround(u.car)
      if (u.car.recoil) {
        u.car.recoil.x *= -1
        u.car.recoil.z *= -1
      }
      if (u.officer) turnAround(u.officer)
      u.resetPath()
    }
  }
  crime(g: Game, crime: Crime, at: Pt, victim?: Person, car?: Car) {
    const severity = crime === 'Assault' ? 1 : 2
    const sight = sighting(car ?? g.player, car)
    // Direct observation goes on the radio immediately. Bystanders need time to call.
    if (this.units.some((u) => u.canSee(g, at, 55))) {
      this.report(g, sight, crime, severity)
      return
    }
    const caller = witness(g, at, victim, crime === 'Extortion')
    if (!caller) return
    if (this.call) {
      // A second bystander can give dispatch a fresher description.
      if (!(this.call.witness instanceof Car)) this.call.witness.calling = false
      this.call.witness = caller
      if (!(caller instanceof Car)) caller.calling = true
      this.call.region = g.world!.index
      this.call.severity = Math.min(5, this.call.severity + severity)
      this.call.sight = sight
      this.call.crime = crime
      return
    }
    if (!(caller instanceof Car)) caller.calling = true
    this.call = { witness: caller, region: g.world!.index, sight, crime, delay: 2.4, severity }
  }
  private report(g: Game, sight: Sighting, crime: Crime, severity: number) {
    // A new call after a getaway can be kilometres from the previous search.
    // Release distant units so dispatch can send a local response.
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i]
      if (
        dist(u.car, sight) > 285 &&
        dist(u.car, g.player) > 150 &&
        (!u.officer || dist(u.officer, g.player) > 85)
      ) {
        this.units.splice(i, 1)
        g.world!.refresh()
      }
    }
    if (!this.level || !this.units.length) {
      const d = mileage(sight.x)
      const area = countySection(Math.floor(d / 96), !!g.world!.index).zone
      this.response = !d || area === 'city' ? 1.3 : ['suburb', 'village'].includes(area) ? 2.3 : 4.6
    }
    this.level = Math.min(5, this.level + severity)
    this.crimeName = crime
    this.last = sight
    this.lost = 0
    this.backup = Math.min(this.backup, 2.5)
  }
  private addUnit(g: Game) {
    const w = g.world!,
      q = this.last!
    // Approach the reported road, never the hidden player's current coordinates.
    const parallel = q.x < WEST.edge - 60 && q.x >= divide && Math.abs(q.z - exitZ) > 48
    const direction = Math.sign(q.vx) || 1
    const lead = Math.abs(q.vx) > 9
    const first = this.units.length === 0
    for (const side of [1, -1]) {
      const sign = (first ? 1 : -1) * direction * side
      const start = lead ? q.x + q.vx * Math.min(4, this.lost + 1.2) : q.x
      for (let range = 83; range <= 159; range += 12) {
        // Keep a projected interception inside the local road network.
        const x = clamp(start, divide, WEST.edge + 48) - sign * range
        if (x > WEST.edge - 5 || x < divide - 60) continue
        if (parallel && (mileage(x) < 100 || mileage(x) > 1435)) continue
        const center = parallel ? exitZ + Math.sign(q.z - exitZ) * bypass : lane(x)
        const yaw = (-sign * Math.PI) / 2 - (parallel ? 0 : Math.atan(slope(x)))
        const c = Car.create('patrol', x, center + sign * 2.1, yaw)
        if (dist(c, g.player) < 58 || g.arena.contact(c, w.colliders, w.here.plan)) continue
        c.driver = true
        c.speed = 20
        this.units.push(new Patrol(c, ++this.serial))
        w.refresh()
        return true
      }
    }
    return false
  }
  tick(g: Game, dt: number, contact: ContactTest, emit: (hit: Crash) => void) {
    const call = this.call
    if (call) {
      const a = call.witness
      if (
        call.region === g.world!.index &&
        (!(a instanceof Car) ? !a.impact : g.world!.traffic.nearby.includes(a)) &&
        sees(g, a, g.player, 34)
      )
        call.sight = sighting(g.player, g.vehicle)
      call.delay -= dt
      if (call.delay <= 0) {
        if (!(a instanceof Car)) a.calling = false
        this.report(g, call.sight, call.crime, call.severity)
        this.call = undefined
      }
    }
    if (!this.level) {
      // Stand down in place. Keep the units solid while officers walk back to
      // their doors, then let them leave the area without their emergency lights.
      for (let i = this.units.length - 1; i >= 0; i--) {
        const u = this.units[i]
        if (dist(g.player, u.car) > 82 && (!u.officer || dist(g.player, u.officer) > 52)) {
          this.units.splice(i, 1)
          g.world!.refresh()
        } else u.standDown(g, this, dt, contact, emit)
      }
      return
    }
    this.response -= dt
    this.backup -= dt
    if (this.response <= 0 && this.backup <= 0 && this.units.length < Math.min(3, this.level)) {
      this.backup = this.addUnit(g) ? 5 : 0.8
    }
    this.seen = this.units.some((u) => u.canSee(g, g.player, g.vehicle ? 116 : 67))
    if (this.seen) {
      this.last = sighting(g.player, g.vehicle)
      this.lost = 0
      this.sustained += dt
      if (this.sustained > 32) {
        this.sustained = 0
        this.level = Math.min(5, this.level + 1)
      }
    } else this.lost += dt
    let close = false
    for (const unit of this.units) {
      if (!this.seen && this.lost > 3 && dist(g.player, unit.officer ?? unit.car) > 210) continue
      if (unit.tick(g, this, dt, contact, emit)) close = true
    }
    this.arrest = close ? this.arrest + dt / 1.85 : 0
    if (this.arrest < 1 && (this.lost < this.searchTime || this.call)) return
    const arrested = this.arrest >= 1,
      w = g.world!
    const fine = arrested ? Math.min(w.career.credits, 25 * this.level) : 0
    if (fine) w.career.credits -= fine
    if (this.call && !(this.call.witness instanceof Car)) this.call.witness.calling = false
    this.call = this.last = this.crimeName = undefined
    this.arrest = this.lost = this.level = this.sustained = this.backup = 0
    this.seen = false
    w.policePaths.reset()
    return { arrested, fine }
  }
}

// Cars follow the road to the nearest approach. Officers cover the last stretch
// on foot, using the same walls, entrances and parked vehicles as the player.
class Patrol {
  officer?: Officer
  private stopped = 0
  private blocked = 0
  private reversing = 0
  private sweep = 0
  private waypoint?: Pt
  private replan = 0
  constructor(
    readonly car: Car,
    readonly id: number,
  ) {}
  resetPath() {
    this.waypoint = undefined
  }
  canSee(g: Game, p: Pt, range: number) {
    return !this.car.recoil?.flight && sees(g, this.officer ?? this.car, p, range)
  }
  private leave(g: Game) {
    const c = this.car
    for (const side of [-1, 1]) {
      const q = c.point(side * (c.w + 0.66), 0)
      if (!g.arena.free(q, 0.38) || dist(q, g.player) < 0.65) continue
      this.officer = {
        ...q,
        id: this.id,
        seed: 75578 + 965 * this.id,
        yaw: c.yaw + Math.PI,
        phase: 0,
        stride: 0,
        officer: true,
      }
      c.park()
      c.driver = true
      g.world!.policePaths.reset()
      break
    }
  }
  standDown(g: Game, police: Police, dt: number, contact: ContactTest, emit: (hit: Crash) => void) {
    const c = this.car
    if (c.recoil) coast(c, dt, contact, emit)
    else if (this.officer) this.run(g, police, dt)
    else {
      const ahead = c.point(0, -c.l - 4)
      const stop =
        c.speed > 12 ||
        dist(ahead, g.player) < 4 ||
        !g.arena.visible({ x: c.x, z: c.z, y: 0.85 }, { ...ahead, y: 0.85 }, c)
      drive(c, dt, stop ? 0 : 0.45, 0, stop, contact)
    }
  }
  private run(g: Game, police: Police, dt: number) {
    const a = this.officer!,
      c = this.car,
      w = g.world!,
      q = police.last ?? sighting(c)
    const speed = Math.hypot(q.vx, q.vz)
    const returnToCar = !police.level || (q.driving && police.lost < 2 && (speed > 5 || dist(a, q) > 19))
    let aim: Pt = q
    if (returnToCar) {
      if (c.distance(a) < 1.35 && !c.recoil) {
        this.officer = undefined
        this.stopped = 0
        return false
      }
      aim = c.point((c.local(a).x < 0 ? -1 : 1) * (c.w + 0.65), 0)
    } else if (police.seen && g.vehicle) {
      // Approach a door around the bumper rather than running at the engine.
      const v = g.vehicle,
        local = v.local(a)
      const side = local.x < 0 ? -1 : 1
      const behind = Math.abs(local.x) < v.w + 0.47 && Math.abs(local.z) > v.l
      aim = v.point(side * (v.w + 0.78), behind ? Math.sign(local.z) * (v.l + 0.5) : 0)
    } else if (!police.seen && (this.sweep || dist(a, q) < 2)) {
      this.sweep += dt
      const angle = Math.floor(this.sweep / 3) * 1.94 + this.id * 2.7
      const probe = { x: q.x + Math.cos(angle) * 8, z: q.z + Math.sin(angle) * 8 }
      if (g.arena.free(probe, 0.37)) aim = probe
    } else if (police.seen) this.sweep = 0
    const x = a.x,
      z = a.z
    let steer = aim
    if (!g.arena.clear(a, aim, 0.36)) {
      if (!this.waypoint || g.time >= this.replan) {
        this.waypoint = w.policePaths.target(a, aim, g.arena)
        this.replan = g.time + 0.42
      }
      steer = this.waypoint
    } else this.waypoint = undefined
    const turn = Math.atan2(steer.x - x, steer.z - z) - a.yaw
    a.yaw += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -dt * 6.8, dt * 6.8)
    const stride =
      Math.max(0, Math.cos(turn)) *
      clamp((dist(a, aim) - (aim === q ? 0.8 : 0.1)) * 3, 0, police.seen ? 6.1 : 4.5)
    for (const other of police.units) {
      const b = other.officer
      if (!b || b === a) continue
      const r = dist(a, b)
      if (r < 0.85) g.arena.slide(a, (a.x - b.x) * dt * 4, (a.z - b.z) * dt * 4, 0.35)
    }
    g.arena.slide(a, Math.sin(a.yaw) * stride * dt, Math.cos(a.yaw) * stride * dt, 0.35)
    g.vehicle?.separate(a, 0.37)
    const step = dist(a, { x, z })
    a.phase += (Math.min(step, dt * 6.5) * Math.PI) / 1.4
    a.stride = clamp(step / (dt * 4.2 || 1), 0, 1)
    if (!police.seen || returnToCar || g.player.y !== 0 || g.trip || !this.canSee(g, g.player, 4)) return false
    const v = g.vehicle
    return v
      ? Math.hypot(v.speed, v.slip) < 1.4 && v.distance(a) < 1.2 && Math.abs(v.local(a).z) < v.l - 0.18
      : dist(a, g.player) < 1.65
  }
  tick(g: Game, police: Police, dt: number, contact: ContactTest, emit: (hit: Crash) => void) {
    const c = this.car,
      q = police.last!
    if (c.recoil) coast(c, dt, contact, emit)
    if (this.officer) return this.run(g, police, dt)
    if (c.recoil) return false
    const d = dist(c, q)
    const speed = Math.hypot(q.vx, q.vz)
    const follow = q.driving && police.lost < 3 && speed > 2.5
    const aim = this.approach(q, police.lost < 3 ? police.lost : 0)
    const gap = dist(c, aim)
    const angle = Math.atan2(c.x - aim.x, c.z - aim.z)
    const delta = Math.atan2(Math.sin(c.yaw - angle), Math.cos(c.yaw - angle))
    const across = Math.abs(c.z - q.z)
    const turn = Math.abs(delta)
    const pullOver = !follow && (d < 12 || (Math.abs(q.x - c.x) < 9 && across < 55) || gap < 5)
    // Meet an oncoming suspect in a separate lane, then turn and follow.
    const oncoming = follow && q.vx * Math.sin(c.yaw) + q.vz * Math.cos(c.yaw) > 4
    const pace = c.x > WEST.edge || (oncoming && d < 44) ? 15 : 39 + police.level * 4
    let target = pullOver
      ? 0
      : Math.min(pace, Math.sqrt(Math.max(0, d - 7) * 29 + speed * speed), turn > 1 ? 7 : 6 + 11 / (turn + 0.1))
    if (follow && d < 12 && c.local(q).z < 0) target = Math.min(target, Math.max(0, speed + (d - 9) * 1.8))
    if (!follow && this.blocked > 0.8 && d < 60) target = 0
    this.blocked = Math.abs(c.speed) < 0.9 && !pullOver && !this.reversing ? this.blocked + dt : 0
    if (this.blocked > 1.05 && target > 0) this.reversing = 1.08
    this.reversing = Math.max(0, this.reversing - dt)
    const steer = clamp(delta * (2.35 + Math.abs(c.speed) * 0.054), -1, 1)
    const throttle = target > c.speed + 0.5 ? 1 : 0
    const hit = drive(
      c,
      dt,
      this.reversing ? -1 : throttle,
      this.reversing ? -steer : steer,
      !this.reversing && (target === 0 || c.speed > target + 1.4),
      contact,
    )
    if (hit) emit({ ...hit, remote: true })
    this.stopped = !follow && target === 0 && Math.abs(c.speed) < 0.65 ? this.stopped + dt : 0
    if (this.stopped > 0.34) this.leave(g)
    return false
  }
  private approach(q: Sighting, lost: number) {
    const c = this.car
    const tx = q.x + q.vx * Math.min(lost, 1.5)
    const tz = q.z + q.vz * Math.min(lost, 1.5)
    const road = (p: Pt) => (p.x < WEST.edge - 55 && Math.abs(p.z - exitZ) > 48 ? Math.sign(p.z - exitZ) : 0)
    const side = road(c),
      goal = road({ x: tx, z: tz })
    const look = clamp(Math.abs(c.speed) * 0.48 + 5, 7, 26)
    let x = tx
    if (side !== goal) {
      const nearest = crossStreets.reduce((a, b) =>
        Math.abs(WEST.edge - a - c.x) < Math.abs(WEST.edge - b - c.x) ? a : b,
      )
      x = WEST.edge - nearest
      if (Math.abs(x - c.x) < 7) return { x, z: goal && !side ? exitZ + goal * bypass : lane(x) }
    }
    const dx = clamp(x - c.x, -look, look)
    const ahead = c.x + dx
    const center = side ? exitZ + side * bypass : lane(ahead)
    const sign = Math.sign(dx) || 1
    if (sign * q.vx < -4 && side === goal && Math.abs(tx - c.x) < 45) {
      const line = tz - (side ? center : lane(tx))
      const offset = Math.abs(line) < 2.9 ? (line > 0 ? -3.25 : 3.25) : 0
      return { x: ahead, z: center + offset }
    }
    const lateral =
      q.driving && Math.abs(tx - c.x) < 36 && side === goal ? clamp(tz - center, -5.2, 5.2) : sign * 2
    return { x: ahead, z: center + lateral }
  }
}
