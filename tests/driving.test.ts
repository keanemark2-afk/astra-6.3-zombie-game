import { roadInput } from './roadInput.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { ARENAS, MOTEL, type Layout } from '../src/arena'
import { Game, idle, type Input } from '../src/game'
import { gateReward, models } from '../src/driving'
import { dist } from '../src/math'
import { WEST } from '../src/west'
import { lane, slope, shoulder } from '../src/highway'

function run(g: Game, n: number, input: Partial<Input> = {}) {
  for (let j = 0; j < n; j++) g.tick(1 / 90, { ...idle(), ...input })
}
function empty(layout: Layout = MOTEL) {
  const g = new Game(1, undefined, 312, layout)
  g.phase = 'cleared'
  g.enemies = []
  return g
}
const interact = (g: Game) => run(g, 1, { interact: true })
for (const arena of ARENAS) {
  test(arena.name + ' allows boarding, pulling out and exiting every vehicle', () => {
    const g = empty(arena)
    assert.deepEqual(new Set(g.cars.map((c) => c.kind)), new Set(Object.keys(models)))
    for (const car of g.cars) {
      assert.ok(!arena.contact(car, g.cars))
      for (let i = 0; i < 16; i++) {
        const angle = (i * Math.PI) / 8
        const point = car.point((car.w + 0.6) * Math.cos(angle), (car.l + 0.6) * Math.sin(angle))
        if (!g.arena.free(point, 0.34)) continue
        Object.assign(g.player, point)
        if (g.nearbyCar === car) break
      }
      interact(g)
      assert.equal(g.vehicle, car)
      const parked = { ...car }
      let free = false
      for (const [forward, strafe] of [
        [1, 0],
        [-1, 0],
        [1, -1],
        [1, 1],
        [-1, -1],
        [-1, 1],
      ]) {
        Object.assign(car, parked)
        run(g, 140, { forward, strafe })
        if (dist(car, parked) > 4.8) {
          free = true
          break
        }
      }
      assert.ok(free, car.model.name + ' trapped at ' + parked.x + ', ' + parked.z)
      Object.assign(car, parked)
      run(g, 1)
      interact(g)
      assert.equal(g.vehicle, undefined)
      assert.ok(g.arena.free(g.player, 0.34))
    }
  })
  test(arena.name + ' connects the garage to Route 9 and keeps the guardrails solid', () => {
    const g = empty(arena)
    interact(g)
    const car = g.vehicle!
    const rounds = g.ammo.rounds
    run(g, 390, { forward: 1, fire: true })
    assert.equal(g.ammo.rounds, rounds)
    assert.ok(car.x < -74 && car.speed > 18)
    assert.equal(g.player.x, car.x)
    assert.equal(g.player.z, car.z)
    run(g, 180, { forward: 1 })
    assert.ok(car.x < WEST.edge - 15)
    Object.assign(car, { yaw: 0, speed: 22 })
    run(g, 50, { forward: 1 })
    assert.ok(car.z >= lane(car.x) - shoulder + car.l - 0.001)
    assert.ok(g.events.some((e) => e.type === 'sound' && e.name === 'crash'))
    run(g, 65, { forward: -1 })
    assert.ok(car.speed < -5 && car.gear === -1)
    const yaw = car.yaw
    run(g, 32, { forward: -1, strafe: 1 })
    assert.ok(car.yaw > yaw)
    run(g, 80, { brake: true })
    assert.ok(Math.abs(car.speed) < 0.001)
    assert.ok(!arena.contact(car, g.cars))
  })
  test(arena.name + ' supports driving for kilometres, parking on the shoulder and returning to town', () => {
    const g = empty(arena)
    interact(g)
    const car = g.vehicle!
    run(g, 270, { forward: 1, boost: true, horn: true })
    assert.ok(car.boost < 0.5 && car.boosting)
    const cruise = () => run(g, 1, { forward: 1, boost: true, strafe: roadInput(car, { lane, slope }) })
    for (let i = 0; i < 6000; i++) cruise()
    assert.ok(car.x < -3000 && car.gear === 6)
    assert.ok(!g.events.some((e) => e.type === 'sound' && e.name === 'crash'))
    run(g, 300, { brake: true })
    assert.ok(Math.abs(car.speed) < 0.01)
    interact(g)
    assert.ok(!g.vehicle && g.arena.free(g.player, 0.34))
    interact(g)
    assert.equal(g.vehicle, car)
    car.yaw = -Math.PI / 2
    for (let i = 0; i < 8200 && car.x < WEST.edge + 10; i++) cruise()
    assert.ok(car.x >= WEST.edge + 10)
    assert.ok(!g.arena.contact(car, g.cars))
  })
  test(arena.name + ' moves cover and leaves the original layout and next game intact', () => {
    const g = empty(arena)
    const origin = { x: -4.1, z: 10.05 }
    assert.ok(!g.arena.free(origin, 0.3))
    interact(g)
    const car = g.vehicle!
    run(g, 153, { forward: 1 })
    run(g, 42, { forward: 1, strafe: -1 })
    assert.ok(Math.abs(car.yaw - Math.PI / 2) > 0.1)
    interact(g)
    assert.ok(!g.vehicle)
    assert.ok(g.arena.free(origin, 0.34))
    assert.ok(!g.arena.free(car, 0.34))
    assert.ok(!g.arena.clear(car.point(-2, 0), car.point(2, 0), 0, 0.73))
    const side = g.arena.trace(
      { ...car.point(-2, 0), y: 0.73 },
      { x: Math.cos(car.yaw), y: 0, z: -Math.sin(car.yaw) },
      4,
    )
    assert.ok(side.normal)
    assert.ok(Math.abs(side.t - (2 - car.w)) < 1e-6)
    assert.ok(Math.abs(side.normal.x - Math.cos(car.yaw)) < 1e-6)
    assert.ok(Math.abs(side.normal.z + Math.sin(car.yaw)) < 1e-6)
    assert.ok(g.arena.free(g.player, 0.34))
    assert.ok(!arena.free(origin, 0.34))
    assert.ok(!empty(arena).arena.free(origin, 0.34))
    assert.equal(car.speed, 0)
  })
  test(arena.name + ' supports a full lap from spawn and awards the circuit once per wave', () => {
    const g = new Game(1, undefined, 139, arena)
    interact(g)
    const car = g.vehicle!
    const before = g.shop.credits
    // Follow the loop with the same throttle and steering inputs as a player.
    g.enemies = []
    Object.assign(g, { nextSpawn: 120 })
    for (const [x, z] of [
      [-38, 10],
      [-45, 12],
      [-49, 20],
      [-49, 37],
      [-49, 51],
      [-53, 61],
      [-61, 65],
      [-71, 65],
      [-79, 61],
      [-83, 53],
      [-83, 27],
      [-83, 1],
      [-79, -7],
      [-71, -11],
      [-61, -11],
      [-53, -7],
      [-49, 1],
      [-49, 31],
    ]) {
      for (let i = 0; i < 350 && dist(car, { x, z }) > 2.4; i++) {
        const error = Math.atan2(car.x - x, car.z - z) - car.yaw
        const strafe = -Math.atan2(Math.sin(error), Math.cos(error)) * 2.45
        run(g, 1, { forward: car.speed < 12 ? 1 : 0, strafe })
      }
      assert.ok(dist(car, { x, z }) <= 2.4)
    }
    assert.ok(!g.events.some((e) => e.type === 'sound' && e.name === 'crash'))
    assert.equal(g.gates.size, 4)
    assert.equal(g.shop.credits, before + gateReward)
    g.phase = 'cleared'
    g.finishBreak()
    g.choose(0)
    assert.equal(g.gates.size, 0)
    assert.equal(g.vehicle, car)
    assert.ok(g.enemies.every((z) => dist(z, car) > 7 && dist(z, car) < 34))
  })
}
test('Ram hits earn the regular kill credit, stationary cars cannot farm kills or give immunity', () => {
  const g = new Game(1, undefined, 123)
  interact(g)
  const car = g.vehicle!
  const z = g.enemies[0]
  Object.assign(z, { x: -13, z: car.z, speed: 0 })
  run(g, 115, { forward: 1 })
  assert.equal(z.hp, 0)
  assert.ok(g.kills === 1 && g.earned === 4 && g.score > 0)
  run(g, 90, { brake: true })
  const other = g.enemies[1]
  Object.assign(other, car.point(1.5, 0), { cd: 0 })
  run(g, 75)
  assert.equal(other.hp, other.max)
  assert.ok(g.player.hp < 100)
})
test('A blocked exit leaves the player in control and a free side can be used later', () => {
  const g = empty()
  interact(g)
  const car = g.vehicle!
  const original = g.arena.free
  g.arena.free = () => false
  interact(g)
  assert.equal(g.vehicle, car)
  g.arena.free = (p) => car.local(p).x > 0 && original(p, 0.38)
  interact(g)
  assert.equal(g.vehicle, undefined)
  assert.ok(car.local(g.player).x > car.w)
})
test('Rear view follows the car in reverse without turning the wheels or persisting on foot', () => {
  const g = empty()
  interact(g)
  const car = g.vehicle!
  run(g, 45, { forward: -1, aim: true })
  assert.equal(car.gear, -1)
  assert.equal(car.steer, 0)
  assert.equal(g.cameraYaw, car.yaw + Math.PI)
  run(g, 1)
  assert.equal(g.cameraYaw, car.yaw)
  run(g, 1, { aim: true })
  interact(g)
  assert.ok(!g.rearView)
  assert.equal(g.cameraYaw, car.yaw)
})
test('A camera ray sees the circuit gantry but a driver passes underneath', () => {
  const g = empty()
  const ray = { x: 0, y: 0, z: 5 }
  assert.equal(g.arena.trace({ x: -49, y: 4.72, z: 25 }, ray, 1).axis, 2)
  assert.equal(g.arena.trace({ x: -49, y: 2.3, z: 25 }, ray, 1).axis, -1)
})
test('Melee remembers a single quick tap through equip and recovery, and cancels on swap', () => {
  const g = empty()
  g.cycleMelee()
  run(g, 1, { aim: true })
  run(g, 24)
  assert.ok(g.swing && g.heavy)
  while (g.swing && g.swing < 0.88) run(g, 1)
  run(g, 1, { fire: true })
  run(g, 12)
  assert.ok(g.swing && !g.heavy)
  run(g, 100)
  assert.equal(g.swing, 0)
  g.cycleMelee()
  run(g, 1, { aim: true })
  g.cycleMelee()
  g.cycleMelee()
  run(g, 30)
  assert.equal(g.swing, 0)
  assert.equal(g.events.filter((e) => e.type === 'sound' && e.name === 'swing').length, 2)
})
test('A bat sweeps multiple targets once per swing, respects range and leaves ammo untouched', () => {
  const g = new Game()
  const [a, b, c, d] = g.enemies
  for (const [z, x, r] of [
    [a, -1, 1.6],
    [b, 1, 1.6],
    [c, 0, -1.2],
    [d, 0, 3.2],
  ] as const)
    Object.assign(z, { x, z: g.player.z - r, speed: 0 })
  g.cycleMelee()
  run(g, 25)
  run(g, 10, { fire: true })
  assert.equal(a.hits, 0)
  run(g, 27)
  for (const z of [a, b]) {
    assert.equal(z.hits, 1)
    assert.ok(z.hp > 0 && z.hp < z.max && z.z < g.player.z - 1.75)
  }
  for (const z of [c, d]) assert.equal(z.hp, z.max)
  assert.equal(g.ammo.rounds, 12)
  assert.ok(!g.events.some((e) => e.type === 'shot'))
})
test('The fire axe has a slower heavy attack, cannot hit through cover and switches back to the carried gun', () => {
  const g = new Game()
  g.cycleMelee()
  g.cycleMelee()
  assert.equal(g.melee?.kind, 'axe')
  const [victim, blocked] = g.enemies
  Object.assign(g.player, { x: 4.36, z: 15.6, yaw: 1.31 })
  Object.assign(victim, { x: 3.46, z: 15.08, speed: 0, hp: 255, max: 255 })
  Object.assign(blocked, { x: 2.29, z: 15.4, speed: 0 })
  run(g, 25)
  run(g, 34, { aim: true })
  assert.equal(victim.hits, 0)
  run(g, 78)
  assert.equal(victim.hp, 0)
  assert.equal(blocked.hp, blocked.max)
  assert.equal(g.player.aim, 0)
  g.cycleMelee()
  assert.equal(g.melee, undefined)
  run(g, 32, { fire: true })
  assert.ok(g.ammo.rounds < 12)
})
