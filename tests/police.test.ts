import assert from 'node:assert/strict'
import test from 'node:test'
import { ARENAS } from '../src/arena'
import { Game, idle, type Input } from '../src/game'
import { Car } from '../src/driving'
import { lane, slope } from '../src/highway'
import { opposite } from '../src/county'
import { dist } from '../src/math'
import { roadInput } from './roadInput.mjs'

function advance(g: Game, seconds: number, action: Partial<Input> = {}) {
  for (let i = 0; i < Math.round(seconds * 90); i++) {
    g.enemies = []
    g.tick(1 / 90, { ...idle(), ...action })
  }
}
function scene(index = 0, x = -148) {
  const g = new Game(1, undefined, 34, ARENAS[index])
  g.startWorld()
  g.enemies = []
  const w = g.world!,
    po = w.police,
    L = w.here.neighbours
  const z = lane(x)
  Object.assign(g.player, { x, z, yaw: 0, pitch: 0, invuln: 100 })
  const [a, b] = L.people
  for (const [i, m] of [a, b].entries()) {
    const q = { x: x + i * 3, z: z - 1.38 }
    Object.assign(m, q, { home: q, goal: q, territory: q, wait: 30 })
  }
  L.tick(g, 1 / 90)
  return { g, w, po, L, a, b }
}
test('A victim alone, distant pedestrians and witnesses behind cover cannot report a crime', () => {
  const { g, w, po, L, a, b } = scene()
  L.active.splice(0, L.active.length, a)
  L.hit(g, a, { x: 0, z: -1 }, 2)
  assert(!po.active)
  L.active.push(b)
  b.x -= 40
  L.extort(g, a)
  assert(!po.active)
  b.x += 40
  const obstacle = Car.create('van', a.x + 1.5, a.z)
  w.cars.push(obstacle)
  w.refresh()
  assert(!g.arena.clear(a, b, 0, 1.5))
  L.displace(g, Car.create('car'))
  assert(!po.active)
})
test('Drivers have to see an incident to phone it in', () => {
  const { g, w, po, L, a } = scene()
  L.active.splice(0, L.active.length, a)
  const car = Car.create('car', a.x + 10, a.z, -Math.PI / 2)
  car.driver = true
  w.traffic.nearby.push(car)
  w.refresh()
  po.crime(g, 'Assault', a, a)
  assert(!po.call)
  car.yaw = Math.PI / 2
  po.crime(g, 'Assault', a, a)
  assert.equal(po.call?.witness, car)
})
for (const index of [0, 1])
  test(
    ARENAS[index].name + ' bystander calls, police approach and a continuous arrest debits the career once',
    () => {
      const { g, w, po, b } = scene(index)
      advance(g, 1 / 90, { punch: true })
      advance(g, 0.35)
      assert(b.calling)
      assert.equal(po.level, 0)
      assert.equal(po.phase, 'Reporting')
      advance(g, 2.4)
      assert.equal(po.level, 1)
      assert.equal(po.phase, 'Dispatched')
      assert(!b.calling)
      assert.equal(po.units.length, 0)
      assert(!g.startJob(0))
      let range = 0
      for (let k = 0; k < 1600 && !po.arrest; k++) {
        advance(g, 1 / 90)
        if (!range && po.units.length) range = dist(g.player, po.units[0].car)
      }
      assert(range > 52)
      const unit = po.units[0]
      assert(unit.officer && dist(unit.officer, g.player) < 1.66)
      assert(w.colliders.includes(unit.car) && !w.traffic.nearby.includes(unit.car))
      assert.equal(po.phase, 'Arresting')
      advance(g, 0.7)
      assert.equal(w.career.credits, 100)
      advance(g, 2)
      assert.equal(w.career.credits, 75)
      assert.equal(po.level, 0)
      assert.equal(g.shop.credits, 75)
      advance(g, 1)
      assert.equal(w.career.credits, 75)
    },
  )
test('Extortion at gunpoint raises two stars. Seen offenses escalate immediately, capped at five', () => {
  const { g, a, po } = scene()
  advance(g, 0.15, { aim: true })
  const amount = a.cash
  advance(g, 1 / 90, { interact: true, aim: true })
  assert.equal(g.shop.credits, 100 + amount)
  assert.equal(po.call?.crime, 'Extortion')
  advance(g, 2.6)
  assert.equal(po.level, 2)
  for (let i = 0; i < 520 && !po.units.some((u) => u.canSee(g, g.player, 40)); i++) advance(g, 1 / 90)
  assert(po.seen)
  po.crime(g, 'Assault', g.player)
  assert.equal(po.level, 3)
  po.crime(g, 'Hijacking', g.player)
  po.crime(g, 'Hit and run', g.player)
  assert.equal(po.level, 5)
  assert(!po.call)
})
test('A witnessed takeover keeps the car in motion. Police reach a door, and fines never overdraw the wallet', () => {
  const { g, w, po, b } = scene(0, -395)
  advance(g, 1 / 90)
  const c = w.traffic.nearby.find(
    (c) => c.speed > 6 && Math.abs(c.z - lane(c.x)) < 7 && g.arena.free(c.point(c.w + 0.72, 0), 0.4),
  )!
  const p = c.point(c.w + 0.72, 0)
  Object.assign(g.player, p)
  Object.assign(b, c.point(c.w + 3.1, 0))
  w.here.neighbours.tick(g, 1 / 90)
  assert.equal(g.nearbyCar, c)
  advance(g, 1 / 90, { interact: true })
  assert(c.speed > 0 && g.vehicle === c)
  assert.equal(po.call?.crime, 'Hijacking')
  advance(g, 3, { brake: true })
  assert.equal(po.level, 2)
  w.career.credits = 7
  advance(g, 17, { brake: true })
  assert.equal(w.career.credits, 0)
  assert(!po.active)
})
test('Police pursue a moving vehicle, search the last sighting and clear when out of sight', () => {
  const { g, w, po, L, a } = scene(1, -220)
  const x = g.player.x,
    v = g.cars[0]
  Object.assign(v, { x, z: lane(x), yaw: Math.PI / 2 - Math.atan(slope(x)), speed: 19, occupied: true })
  g.vehicle = v
  L.hit(g, a, { x: -1, z: 0 }, 19, true)
  assert.equal(po.call?.crime, 'Hit and run')
  for (let i = 0; i < 810; i++)
    advance(g, 1 / 90, { forward: v.speed < 31 ? 1 : 0, strafe: roadInput(v, { lane, slope }) })
  assert(po.seen && po.units.length && po.units[0].car.speed > 8)
  assert(dist(po.units[0].car, v) < 70)
  assert(po.units[0].car.x < x - 100)
  const last = { ...po.last! }
  const credits = w.career.credits
  Object.assign(v, { x: -1250, z: lane(-1250), speed: 0, slip: 0 })
  advance(g, 1)
  assert.equal(po.phase, 'Searching')
  assert.deepEqual(po.last, last)
  advance(g, po.searchTime + 1)
  assert(!po.active)
  assert.equal(w.career.credits, credits)
})
test('The pass transforms reports, patrols and last sightings without resetting the case', () => {
  const { g, w, po, L, a } = scene()
  L.hit(g, a, { x: 0, z: -1 }, 2)
  const initial = opposite(po.call!.sight)
  w.cross()
  assert.equal(dist(po.call!.sight, initial), 0)
  w.cross()
  advance(g, 6)
  assert(po.units.length)
  const car = opposite(po.units[0].car),
    sight = opposite(po.last!)
  w.cross()
  assert.equal(po.level, 1)
  assert.equal(dist(po.last!, sight), 0)
  assert.equal(dist(po.units[0].car, car), 0)
  assert(w.colliders.includes(po.units[0].car))
})

test('Starting the car and leaving either courtyard normally never triggers an accidental call', () => {
  for (const map of ARENAS) {
    const g = new Game(1, undefined, 312, map)
    g.startWorld()
    advance(g, 1 / 90, { interact: true })
    const w = g.world!
    for (let i = 0; i < 600 && g.vehicle!.x > -115; i++) {
      advance(g, 1 / 90, { forward: 1 })
      assert(!w.police.active)
    }
    assert(g.vehicle!.x < -115)
  }
})
test('City dispatch beats the rural response, and multiple witnesses report one offense once', () => {
  const city = scene(1, -220),
    mountain = scene(0, -1190)
  for (const { g, L, a, po } of [city, mountain]) {
    L.hit(g, a, { x: 0, z: -1 }, 2)
    advance(g, 4.5)
    assert.equal(po.level, 1)
  }
  assert.equal(city.po.units.length, 1)
  assert.equal(mountain.po.units.length, 0)
  advance(mountain.g, 3)
  assert.equal(mountain.po.units.length, 1)
})
test('Breaking contact interrupts an arrest. A fresh sighting resets the search', () => {
  const { g, po } = scene()
  advance(g, 1 / 90, { punch: true })
  for (let i = 0; i < 1400 && po.arrest < 0.45; i++) advance(g, 1 / 90)
  assert(po.arrest > 0)
  const seen = { ...po.last! }
  Object.assign(g.player, { x: -334, z: lane(-334) })
  advance(g, 0.75)
  assert.equal(po.arrest, 0)
  assert(po.lost > 0.7 && !po.seen)
  assert.equal(dist(po.last!, seen), 0)
  Object.assign(g.player, { x: seen.x, z: seen.z })
  advance(g, 1 / 90)
  assert(po.seen && po.lost === 0)
  assert.equal(g.shop.credits, 100)
})
