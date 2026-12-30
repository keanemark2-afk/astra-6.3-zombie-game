import assert from 'node:assert/strict'
import test from 'node:test'
import { ARENAS } from '../src/arena'
import { Game, idle, type Input } from '../src/game'
import { dist } from '../src/math'
import { lane, mileage } from '../src/highway'
import { WEST } from '../src/west'
import { bay } from '../src/career'
import { Strip } from '../src/strip'
import { Career } from '../src/career'

function tick(g: Game, count = 1, cmd: Partial<Input> = {}) {
  for (let i = 0; i < count; i++) g.tick(1 / 90, { ...idle(), ...cmd })
}
function world(index = 0) {
  const g = new Game(1, undefined, 412, ARENAS[index])
  g.startWorld()
  g.enemies = []
  return g
}
test('Garage directions do not take the pedals or steer through a bend', () => {
  const g = world()
  const w = g.world!
  w.garagePin = true
  tick(g, 1, { interact: true })
  const car = g.vehicle!
  const start = car.z
  for (let i = 0; i < 1400 && mileage(car.x) < 185; i++) {
    tick(g, 1, { forward: 1 })
    assert.equal(car.steer, 0)
    assert.equal(car.yaw, Math.PI / 2)
    assert(!car.braking)
    assert(Math.abs(car.z - start) < 1e-8)
  }
  assert(car.x < bay.x && car.speed > 0 && Math.abs(car.z - lane(car.x)) > 9)
})
for (const index of [0, 1, 2])
  test('Straight course ' + index + ' centres the rack and retains the new heading', () => {
    const s = new Strip(new Career(), 'car', index)
    s.countdown = 0
    for (let i = 0; i < 140; i++) s.tick(1 / 90, { ...idle(), forward: 1, strafe: i >= 134 ? 0.45 : 0 })
    for (let i = 0; i < 70; i++) s.tick(1 / 90, idle())
    const v = s.car
    assert(v.yaw < -0.02 && !v.steer)
    const heading = v.yaw
    s.tick(1 / 90, idle())
    assert.equal(v.yaw, heading)
  })
test('Population follows the district and stays off remote shoulders', () => {
  const counts: Record<string, number[]> = {}
  for (const r of world().world!.regions) {
    const people = r.neighbours.people
    for (const tile of r.plan.blocks) {
      const zone = tile.section.zone
      const locals = people.filter((a) => a.x <= tile.x0 && a.x > tile.x0 - 96)
      ;(counts[zone] ??= []).push(locals.length)
      if (['wood', 'alpine', 'fall', 'farm', 'tunnel'].includes(zone)) assert(!locals.some((a) => a.sidewalk))
      for (const a of locals.filter((a) => a.sidewalk)) assert(Math.abs(a.z - lane(a.x)) > 10)
    }
    assert.equal(people.filter((a) => a.weapon).length, 2)
  }
  assert(Math.min(...counts.city) > Math.max(...counts.village))
  assert(Math.min(...counts.village) > Math.max(...counts.suburb))
  assert(Math.min(...counts.suburb) > Math.max(...counts.wood, ...counts.alpine, ...counts.fall))
  assert.equal(Math.max(...counts.tunnel), 0)
})
for (const index of [0, 1])
  test(ARENAS[index].name + ' takes over a rolling car once and leaves a fleeing driver', () => {
    const g = world(index),
      w = g.world!,
      locals = w.here.neighbours
    const x = WEST.edge - 314
    Object.assign(g.player, { x, z: lane(x) })
    tick(g)
    const c = w.traffic.nearby.find(
      (c) => c.speed > 6 && Math.abs(c.z - lane(c.x)) < 7 && g.arena.free(c.point(c.w + 0.7, 0), 0.4),
    )!
    assert(c)
    Object.assign(g.player, c.point(0, -c.l - 0.4))
    assert.notEqual(g.nearbyCar, c)
    Object.assign(g.player, c.point(c.w + 0.7, 0))
    assert.equal(g.nearbyCar, c)
    const speed = c.speed,
      paint = c.paintSeed,
      count = locals.people.length
    tick(g, 1, { interact: true })
    assert.equal(g.vehicle, c)
    assert(!c.driver && c.occupied && c.speed > speed - 1)
    assert.equal(c.paintSeed, paint)
    assert.equal(locals.people.length, count + 1)
    assert(locals.people.at(-1)!.panic > 0)
    assert(!w.traffic.nearby.includes(c) && !w.traffic.take(c))
    assert.equal(w.colliders.filter((v) => v === c).length, 1)
    tick(g, 40, { brake: true })
    tick(g, 1, { interact: true })
    assert.equal(g.vehicle, undefined)
    const point = { x: c.x, z: c.z }
    tick(g, 140)
    assert(!w.traffic.nearby.includes(c))
    assert.equal(dist(point, c), 0)
    assert.equal(g.cars.filter((v) => v === c).length, 1)
  })
function encounter() {
  const g = world(),
    locals = g.world!.here.neighbours
  const [a, witness] = locals.people
  Object.assign(g.player, { x: -148, z: 10, yaw: 0, pitch: 0 })
  for (const [i, b] of [a, witness].entries()) {
    const p = { x: -148 + i * 3, z: 8.62 }
    Object.assign(b, p, { territory: p, home: p, goal: p, wait: 10 })
  }
  locals.tick(g, 1 / 90)
  return { g, locals, a, witness }
}
test('A hit interrupts talk, opens a demand and pays only once', () => {
  const { g, locals, a, witness } = encounter()
  tick(g, 1, { interact: true })
  assert.equal(locals.speech?.person, a)
  const before = g.shop.credits,
    cash = a.cash
  tick(g, 1, { punch: true })
  tick(g, 15)
  assert(a.impact && a.surrender && witness.panic)
  assert.equal(locals.speech, undefined)
  tick(g, 39)
  assert.equal(g.extortionTarget(), a)
  assert(a.z < 8.6)
  tick(g, 1, { interact: true })
  assert.equal(g.world!.career.credits, before + cash)
  assert.equal(g.earned, cash)
  assert(a.panic && !a.cash && !a.surrender)
  tick(g, 10, { interact: true })
  assert.equal(g.shop.credits, before + cash)
  assert.equal(g.kills, 0)
})
test('Aimed demands respect sight, facing and range', () => {
  const { g, a } = encounter()
  const before = g.shop.credits,
    cash = a.cash
  assert(!g.extortionTarget())
  g.player.yaw = Math.PI
  assert(!g.extortionTarget(true))
  g.player.yaw = 0
  const visible = g.arena.visible
  g.arena.visible = () => false
  assert(!g.extortionTarget(true))
  tick(g, 22, { kick: true })
  assert(!a.impact)
  g.arena.visible = visible
  tick(g, 40)
  a.z = 4
  assert(!g.extortionTarget(true))
  a.z = 8.6
  tick(g, 10, { aim: true })
  assert.equal(g.extortionTarget(), a)
  tick(g, 1, { interact: true, aim: true })
  assert.equal(g.shop.credits, before + cash)
})
test('A high speed bumper hit knocks a resident down without a zombie reward', () => {
  const g = world()
  tick(g, 1, { interact: true })
  const car = g.vehicle!,
    locals = g.world!.here.neighbours,
    a = locals.people[0]
  Object.assign(car, { x: -150, z: 10, speed: 135 })
  Object.assign(g.player, { x: car.x, z: car.z })
  Object.assign(a, car.point(0, -car.l - 1))
  locals.tick(g, 1 / 90)
  const cash = g.shop.credits
  tick(g)
  assert(a.impact?.fall && a.impact.vx < 0 && a.surrender)
  assert.equal(g.kills, 0)
  assert.equal(g.shop.credits, cash)
  assert.equal(g.earned, 0)
})
