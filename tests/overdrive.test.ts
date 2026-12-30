import { roadInput } from './roadInput.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { ARENAS } from '../src/arena'
import { Game, idle, type Input } from '../src/game'
import { lane, slope, rail } from '../src/highway'
import { chargeLimit, type Marker } from '../src/overdrive'

const dt = 1 / 90
function run(g: Game, ticks: number, input: Partial<Input> = {}) {
  for (let j = 0; j < ticks; j++) g.tick(dt, { ...idle(), ...input })
}
function race() {
  const g = new Game()
  g.startOverdrive()
  return g
}
function hit(g: Game, kind: Marker['kind'], boost = false) {
  const r = g.race!,
    c = g.vehicle!
  r.markers.unshift({ x: c.x - c.l, z: c.z, kind, index: r.target })
  run(g, 1, { boost })
}

for (const map of ARENAS)
  test(map.name + ' starts in the car, clears the ramp, completes and stops', () => {
    const g = new Game(1, undefined, 312, map)
    g.startOverdrive(29500)
    const r = g.race!,
      car = g.vehicle!
    assert.equal(g.raceBest, 29500)
    const initial = g.shop.credits
    run(g, 330, { interact: true })
    assert.equal(g.vehicle, car)
    assert.ok(car.air > 2 && r.jumps === 1 && r.bolts === 3)
    assert.equal(car.steer, 0)
    const heading = car.yaw
    for (let j = 0; j < 90; j++) run(g, 1, { strafe: roadInput(car, { lane, slope }, 2) })
    assert.equal(car.air, 0)
    assert.equal(r.chain, 5)
    assert.notEqual(car.yaw, heading)
    for (let i = 0; i < 8000 && g.phase === 'fight'; i++) {
      const next = r.markers.find((m) => !m.passed && m.kind !== 'wall')
      const enemy = g.enemies.find((z) => z.hp && z.x < car.x && (!next || z.x > next.x))
      const offset = enemy ? enemy.z - lane(enemy.x) : next ? 6 - next.index * 4 : 0
      run(g, 1, { strafe: roadInput(car, { lane, slope }, offset), boost: true })
      assert.ok(!rail(car))
      assert.ok(g.enemies.length < 20 && r.markers.length < 30)
    }
    assert.equal(g.phase, 'won')
    assert.equal(r.seconds, 0)
    assert.equal(g.shop.credits, initial)
    assert.ok(g.score > 1000 && g.kills > 0)
    assert.equal(g.wave, 1)
    const x = car.x
    run(g, 10)
    assert.equal(car.x, x)
  })
test('Barrier collisions break chains and cost time, boosting smashes them, clocks add time', () => {
  const g = race(),
    r = g.race!
  hit(g, 'bolt')
  hit(g, 'clock')
  assert.ok(r.seconds > 62.9 && r.chain === 2)
  hit(g, 'wall')
  assert.equal(r.chain, 0)
  assert.ok(Math.abs(r.seconds - 61 + 3 * dt) < 0.001)
  hit(g, 'wall', true)
  assert.equal(r.wrecks, 1)
  assert.equal(r.chain, 1)
  assert.ok(r.seconds > 60.9)
  run(g, 316, { brake: true })
  assert.ok(g.vehicle!.braking)
})
test('Charging Overdrive starts double points and free boost, then expires', () => {
  const g = race(),
    r = g.race!
  for (let i = 0; i < chargeLimit; i++) hit(g, 'bolt')
  assert.equal(r.multiplier, 6)
  assert.ok(r.fever > 4.9)
  g.vehicle!.boost = 0
  run(g, 1)
  assert.ok(g.vehicle!.boosting && g.vehicle!.boost > 0.99)
  run(g, 451)
  assert.equal(r.fever, 0)
  assert.ok(!g.vehicle!.boosting)
})
test('Sonic horn respects solid cover and cooldown while granting normal kill rewards', () => {
  const g = new Game(1, undefined, 312)
  run(g, 1, { interact: true })
  const car = g.vehicle!,
    [close, blocked, far, heavy] = g.enemies
  for (const z of g.enemies) z.speed = 0
  Object.assign(close, car.point(0, -4))
  Object.assign(blocked, { x: car.x - 5, z: car.z - 8 })
  Object.assign(far, car.point(0, -14))
  Object.assign(heavy, car.point(0, 4), { hp: 500, max: 500 })
  g.meleeCharge = 4
  run(g, 1, { horn: true })
  assert.equal(close.hp, 0)
  assert.equal(blocked.hp, blocked.max)
  assert.equal(far.hp, far.max)
  assert.ok(heavy.stun > 1 && heavy.hp < heavy.max)
  assert.ok(g.charged && g.earned > 0 && g.kills === 1)
  const left = heavy.hp
  run(g, 70, { horn: true })
  assert.equal(heavy.hp, left)
  run(g, 750)
  run(g, 1, { horn: true })
  assert.ok(heavy.hp < left)
})
for (const axe of [false, true])
  test((axe ? 'Firestorm' : 'Chain lightning') + ' waits for a heavy hit then reaches a second target', () => {
    const g = new Game(1, undefined, 312)
    g.cycleMelee()
    if (axe) g.cycleMelee()
    g.meleeCharge = 5
    Object.assign(g.player, { x: -142, z: 10, yaw: Math.PI / 2 })
    g.nextSpawn = 99
    run(g, 30)
    run(g, 1, { aim: true })
    run(g, 115)
    assert.ok(g.charged)
    const [z, other] = g.enemies
    Object.assign(z, { x: -143.6, z: 10, speed: 0, hp: 500, max: 500 })
    Object.assign(other, { x: -147.5, z: 10, speed: 0, hp: 500, max: 500 })
    run(g, 1, { fire: true })
    run(g, 79)
    assert.ok(g.charged && z.hp < 500 && other.hp === 500)
    Object.assign(z, { x: -143.6, z: 10 })
    run(g, 1, { aim: true })
    run(g, 55)
    assert.equal(g.meleeCharge, 0)
    assert.ok(other.hp < 500)
    if (axe) assert.ok(other.burn > 0)
    else assert.ok(g.events.some((e) => e.type === 'ray' && e.arc))
  })
