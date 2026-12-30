import { roadInput } from './roadInput.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { ARENAS, MOTEL, type Layout } from '../src/arena'
import { Game, idle, type Input } from '../src/game'
import { fleetModels } from '../src/driving'
import { bypass, crossStreets, divide, halfRoute, prize } from '../src/county'
import { lane, slope, exitZ } from '../src/highway'
import { WEST } from '../src/west'
import { dist } from '../src/math'

const step = (g: Game, cmd: Partial<Input> = {}) => {
  g.tick(1 / 90, { ...idle(), ...cmd })
  g.events.length = 0
}
const roam = (map: Layout = MOTEL) => {
  const g = new Game(1, undefined, 312, map)
  g.startWorld()
  return g
}
for (const map of ARENAS) {
  test(map.name + ' can reach the other courtyard with manual steering, turn and drive back', () => {
    const g = roam(map)
    const w = g.world!,
      original = g.caches
    const vehicle = g.nearbyCar!
    assert.ok(vehicle)
    step(g, { interact: true })
    g.weapons[g.slot].rounds = 7
    g.relays[2] = 1
    g.caches[0].openedAt = 1
    for (let round = 0; round < 2; round++) {
      const start = g.layout
      let crossed = false
      let km = 0
      for (let j = 0; j < 9600; j++) {
        const old = g.layout
        step(g, { forward: 1, boost: round === 1, strafe: roadInput(vehicle, { lane, slope }) })
        if (old !== g.layout) {
          assert.ok(!crossed)
          crossed = true
          assert.ok(Math.abs(vehicle.x - divide) < 1 && vehicle.speed > 32)
          assert.equal(g.vehicle, vehicle)
          assert.equal(g.ammo.rounds, 7)
          assert.equal(g.relays[2], round ? 1 : 0)
          assert.ok(Math.abs(w.distance(g.player) - halfRoute) < 1)
        }
        assert.equal(g.phase, 'fight')
        assert.ok(dist(vehicle, g.player) < 0.01)
        if (vehicle.x < WEST.edge) assert.ok(Math.abs(vehicle.z - lane(vehicle.x)) < 4)
        km += Math.abs(vehicle.speed) / 90
        if (start !== g.layout && vehicle.x >= (round ? -20 : -36)) break
      }
      assert.notEqual(g.layout, start)
      assert.ok(km > 3000)
      if (round === 0) {
        assert.notEqual(g.caches, original)
        step(g, { reload: true, brake: true })
        assert.ok(Math.sin(vehicle.yaw) < 0, 'U-turn blocked while moving')
        for (let j = 0; j < 170; j++) step(g, { brake: true })
        const parked = { ...vehicle }
        step(g, { reload: true })
        assert.ok(Math.sin(vehicle.yaw) > 0 && dist(vehicle, parked) < 0.01)
      }
      assert.ok(vehicle.x >= -20)
    }
    assert.equal(g.caches, original)
    assert.ok(w.visited.has(w.there.layout.name))
    assert.equal(g.caches[0].openedAt, 1)
  })
  test(map.name + ' side roads and all highway intersections have clear lanes', () => {
    const g = roam(map)
    for (const d of crossStreets)
      for (let z = -bypass; z <= bypass; z++) assert.ok(g.arena.free({ x: WEST.edge - d, z: exitZ + z }, 1.25))
    for (const side of [-1, 1])
      for (let d = crossStreets[0]; d <= crossStreets.at(-1)!; d++)
        assert.ok(g.arena.free({ x: WEST.edge - d, z: exitZ + side * bypass }, 1.25))
  })
  test(map.name + ' all supply stops have working doorways, loot and driveable vehicles', () => {
    const g = roam(map)
    const w = g.world!
    assert.equal(w.destinations().length, 6)
    const parked = g.cars.filter((c) => c.x < divide + halfRoute && c.x > divide)
    assert.equal(parked.length, 12)
    assert.deepEqual(new Set(g.cars.map((c) => c.kind)), new Set(Object.keys(fleetModels)))
    for (const car of parked) {
      assert.ok(!g.arena.contact(car, g.cars, w.here.plan))
      Object.assign(g.player, car.point(car.w + 0.55, 0))
      assert.equal(g.nearbyCar, car)
      step(g, { interact: true })
      assert.equal(g.vehicle, car)
      const start = { ...car }
      for (let i = 0; i < 96; i++) step(g, { forward: 1 })
      assert.ok(dist(car, start) > 4)
      step(g, { interact: true })
      assert.ok(!g.vehicle)
    }
    for (const s of w.here.plan.sites) {
      const table = prize(s)
      const p = { x: s.x, z: s.z - 12 * s.side }
      g.arena.slide(p, 0, 23 * s.side, 0.34)
      assert.ok(Math.abs(p.z - s.z - 11 * s.side) < 0.01)
      Object.assign(g.player, { x: table.x - 1.4, z: table.z, y: 0 })
      assert.ok(g.arena.free(g.player, 0.34))
      assert.equal(g.nearbyCase?.weapon, s.weapon)
      const balance = g.shop.credits
      step(g, { interact: true })
      assert.equal(g.gun.id, s.weapon)
      assert.ok(g.shop.owns(g.slot))
      assert.ok(g.shop.credits >= balance + 35)
      assert.equal(g.nearbyCase, undefined)
    }
    assert.equal(w.looted.size, 3)
  })
}
test('Supply pins survive the pass and the sixth pickup pays out just once', () => {
  const g = roam(),
    w = g.world!
  for (const site of w.destinations()) {
    w.pin = site.id
    if (!w.here.plan.sites.some((s) => s.id === site.id)) {
      const pin = w.waypoint!
      Object.assign(g.player, { x: divide + 0.05, z: exitZ, yaw: Math.PI / 2 })
      for (let i = 0; i < 12; i++) step(g, { forward: 1 })
      assert.ok(Math.abs(dist(g.player, w.waypoint!) - dist({ x: divide, z: exitZ }, pin)) < 1)
    }
    const target = w.waypoint!
    Object.assign(g.player, { x: target.x - 1.4, z: target.z, vx: 0, vz: 0 })
    const previous = g.shop.credits
    step(g, { interact: true })
    assert.equal(w.pin, undefined)
    assert.ok(w.looted.has(site.id))
    assert.equal(g.shop.credits - previous, w.looted.size === 6 ? 385 : 35)
    const paid = g.shop.credits
    step(g, { interact: true })
    assert.equal(g.shop.credits, paid)
  }
  assert.equal(w.looted.size, 6)
  assert.equal(g.player.armor, 50)
  assert.equal(g.phase, 'fight')
})
test('Either side of Summit Pass can be crossed on foot and a parked car stays where it was left', () => {
  const g = roam()
  const car = g.nearbyCar!
  Object.assign(g.player, { x: divide + 1, z: exitZ, yaw: Math.PI / 2 })
  for (let i = 0; i < 50; i++) step(g, { forward: 1 })
  assert.equal(g.layout, ARENAS[1])
  assert.ok(car.x < divide)
  for (let i = 0; i < 70; i++) step(g, { forward: -1 })
  assert.equal(g.layout, ARENAS[0])
  assert.ok(Math.abs(car.x + 4.1) < 0.001)
})
