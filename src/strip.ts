import { TrackRoute } from './routes'
import { DeathRace, deathCourse } from './deathRace'
import type { GameEvent } from './game'
import type { Career } from './career'
import type { Make } from './collection'
import { Car, drive, overlap } from './driving'
import type { Input } from './game'

export const courses = [
  { name: 'Quarter mile', label: '402 m', distance: 402.336, reward: 80 },
  { name: 'One mile', label: '1,609 m', distance: 1609.344, reward: 160 },
  { name: 'Speed highway', label: 'Endless', distance: 0, reward: 0 },
  { name: 'Death Race', label: '3 km', distance: 3000, reward: 300 },
] as const
const clear = () => undefined
const baseX = -300
export class Strip {
  readonly course
  readonly car: Car
  rival?: Car
  death?: DeathRace
  armed = false
  countdown = 0
  elapsed = 0
  peak = 0
  hundred = 0
  twoHundred = 0
  quarter = 0
  finish = 0
  rivalTime = 0
  trap = 0
  record = false
  reward = 0
  get distance() {
    return Math.max(0, -this.car.z)
  }
  get won() {
    if (this.death) return this.death.result === 'victory'
    return this.finish > 0 && (!this.rivalTime || this.finish < this.rivalTime)
  }
  constructor(
    readonly career: Career,
    readonly id: Make,
    readonly index: number,
    readonly route = new TrackRoute(index),
  ) {
    this.course = courses[index]
    this.car = Car.create(id, baseX - (this.course.distance ? 2.75 : 0)).tuneUp(career.tune(id)!)
    this.car.occupied = true
    this.car.paintSeed = 0
    if (index === deathCourse) {
      this.death = new DeathRace(this.car)
      this.countdown = 3
    } else if (this.course.distance) {
      // Match the player’s gearing and give the rival a slight launch and boost delay.
      const r = (this.rival = Car.create(id === 'rally' ? 'gtr' : 'rally', baseX + 2.75))
      r.paintSeed = 6
      r.spec = { ...this.car.spec, thrust: this.car.spec.thrust * 0.98 }
      r.tune.jet = this.car.tune.jet
      this.countdown = 2.5
    }
  }
  save() {
    if (this.index === 2 && this.career.saveBest(this.id, 2, this.peak)) this.record = true
    this.career.save()
  }
  tick(dt: number, cmd: Input, events: GameEvent[] = []) {
    const c = this.car,
      r = this.rival,
      length = this.course.distance
    if (!this.armed) {
      if (cmd.forward <= 0) return
      this.armed = true
    }
    if (this.countdown > 0) {
      this.countdown = Math.max(0, this.countdown - dt)
      return
    }
    if (this.finish) return
    const start = this.distance,
      speed = c.speed,
      kmh = speed * 3.6
    const rivalStart = r ? -r.z : 0
    if (r && !this.rivalTime && this.elapsed >= 0.12) drive(r, dt, 1, 0, false, clear, this.elapsed > 0.95)
    const throttle = cmd.forward < 0 && c.speed <= 0 ? 0 : cmd.forward
    const impact = drive(
      c,
      dt,
      throttle,
      cmd.strafe,
      !!cmd.brake,
      (v) => {
        // Contact depends on the rotated body, even on the straight test track.
        const extent = Math.abs(Math.cos(v.yaw)) * v.w + Math.abs(Math.sin(v.yaw)) * v.l
        const depth = Math.abs(v.x - baseX) + extent - 9
        if (depth > 0) return { depth, nx: Math.sign(baseX - v.x), nz: 0 }
        if (v.z > 40) return { depth: v.z - 40, nx: 0, nz: -1 }
      },
      !!cmd.boost,
    )
    if (impact) events.push({ type: 'crash', hit: impact })
    if (r) {
      // A drag opponent stays on its racing line. Resolve contact in its moving frame.
      const hit = overlap(c, r, r.w, r.l, r.yaw)
      if (hit) {
        c.x += hit.nx * (hit.depth + 0.001)
        c.z += hit.nz * (hit.depth + 0.001)
        const sin = Math.sin(c.yaw),
          cos = Math.cos(c.yaw)
        const forward = -hit.nx * sin - hit.nz * cos,
          lateral = hit.nx * cos - hit.nz * sin
        const closing = -(c.speed * forward + c.slip * lateral + r.speed * hit.nz)
        if (closing > 0) {
          c.speed += 1.12 * closing * forward
          c.slip += 1.12 * closing * lateral
          if (closing > 3) events.push({ type: 'sound', name: 'slam' })
        }
      }
    }
    if (this.death) {
      const race = this.death
      const before = race.rivals.map((r) => -r.car.z)
      race.tick(dt, cmd, events)
      const finishAt = (a: number, b: number) =>
        b >= length ? Math.max(0, (length - a) / Math.max(0.00001, b - a)) : Infinity
      const me = finishAt(start, this.distance)
      const other = Math.min(...race.rivals.map((r, i) => (r.hp ? finishAt(before[i], -r.car.z) : Infinity)))
      this.elapsed += dt * Math.min(1, me, other)
      if (me <= 1 && me <= other) c.z = -length
      if (!race.player.hp || Math.min(me, other) <= 1) {
        race.result = !race.player.hp ? 'wrecked' : me < other ? 'victory' : 'beaten'
        this.finish = this.elapsed
        c.boosting = false
        c.load = 0
        if (this.won) {
          this.reward = this.course.reward
          this.career.credits += this.reward
          this.record = this.career.saveBest(this.id, 5, this.finish)
        }
        this.save()
      }
      return
    }
    const end = this.distance,
      next = c.speed * 3.6
    this.peak = Math.max(this.peak, next)
    for (const [goal, key, i] of [
      [100, 'hundred', 3],
      [200, 'twoHundred', 4],
    ] as const) {
      if (!this[key] && kmh < goal && next >= goal) {
        this[key] = this.elapsed + (dt * (goal - kmh)) / (next - kmh)
        this.career.saveBest(this.id, i, this[key])
      }
    }
    const cross = (line: number) => this.elapsed + (dt * (line - start)) / (end - start)
    if (!this.quarter && end >= courses[0].distance) this.quarter = cross(courses[0].distance)
    if (r && !this.rivalTime && -r.z >= length)
      this.rivalTime = this.elapsed + (dt * (length - rivalStart)) / (-r.z - rivalStart)
    this.elapsed += dt
    if (r && end >= length) {
      this.elapsed = this.finish = this.elapsed - dt + (dt * (length - start)) / (end - start)
      this.trap = kmh + ((next - kmh) * (length - start)) / (end - start)
      c.z = -length
      if (this.won) {
        this.reward = this.course.reward
        this.career.credits += this.reward
      }
      this.record = this.career.saveBest(this.id, this.index, this.finish)
      c.boosting = false
      c.load = 0
      this.save()
    }
    if (!r && Math.floor((this.elapsed - dt) * 2) !== Math.floor(this.elapsed * 2)) this.save()
  }
}
