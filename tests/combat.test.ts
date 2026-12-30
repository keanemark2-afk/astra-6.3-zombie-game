import test from 'node:test'
import assert from 'node:assert/strict'
import { Career } from '../src/career'
import { additions, makes, newTune, premium, setups, showroom, stats } from '../src/collection'
import { Car, drive } from '../src/driving'
import { Game, body, idle } from '../src/game'
import { trackSentry } from '../src/sentry'

test('New showroom entries include an affordable starter and seven different chassis', () => {
  assert.equal(Object.keys(additions).length, 7)
  const c = new Career()
  assert.equal(new Set(Object.values(additions).map((v) => v.turn)).size, 7)
  assert.ok(c.buy(premium[0]))
  assert.equal(c.credits, 5)
  assert.ok(premium.every((id, i) => !i || showroom[id].price >= showroom[premium[i - 1]].price))
  assert.equal(c.configure('marauder', 3), false)
  assert.equal(c.configure('car', setups.length), false)
  assert.equal(c.configure('car', -1), false)
  assert.ok(c.configure('car', 3))
  assert.equal(c.tune(premium[0])!.setup, 0)
  const loaded = new Career(
    JSON.stringify({ cars: { car: { setup: 3, paint: 7 }, e30: { setup: 5 }, marauder: { armor: 2 } } }),
  )
  assert.deepEqual(loaded.tune('car'), { ...newTune(), setup: 3, paint: 7 })
  assert.deepEqual(loaded.tune('e30'), newTune())
  assert.deepEqual(loaded.tune('marauder'), { ...newTune(), armor: 2 })
})
test('All setups change real driving physics for all models', () => {
  for (const id of makes) {
    const [street, track, drift, combat] = setups.map((_, setup) => stats(id, { ...newTune(), setup }))
    assert.ok(street.speed > track.speed && track.thrust > street.thrust && track.grip > street.grip)
    assert.ok(combat.mass > street.mass && combat.speed < street.speed)
    assert.ok(drift.turn > street.turn)
    const slip = (setup: number) => {
      const c = Car.create(id).tuneUp({ ...newTune(), setup })
      c.speed = 16
      for (let i = 0; i < 30; i++) drive(c, 1 / 90, 1, 1, false, () => undefined)
      return Math.abs(c.slip)
    }
    assert.ok(slip(2) > slip(0) && slip(0) > slip(1), id)
  }
})

test('An autocannon requires its combat mount, forward sight, movement and a clear shot', () => {
  const g = new Game(),
    z = g.enemies[0]
  const car = Car.create('rx7')
  Object.assign(z, { x: 0, z: -12 })
  car.speed = 12
  const tick = (visible = true) => trackSentry(car, [z], 1 / 90, body, () => visible)
  assert.equal(tick(), undefined)
  car.tuneUp({ ...newTune(), setup: 3 })
  car.speed = 0
  assert.equal(tick(), undefined)
  car.speed = 20
  assert.equal(tick(false), undefined)
  z.z = 9
  assert.equal(tick(), undefined)
  z.z = -44
  assert.equal(tick(), undefined)
  z.z = -15
  const round = tick()
  assert.equal(round?.target, z)
  assert.ok(round!.start.z < -1)
  assert.ok(round!.end.y < round!.start.y)
  assert.equal(tick(), undefined)
  let rounds = 1
  for (let i = 0; i < 250 && !car.turret.hot; i++) if (tick()) rounds++
  assert.ok(rounds >= 12 && rounds <= 16 && car.turret.hot)
  for (let i = 0; i < 180; i++) assert.equal(tick(), undefined)
  let resumed = false
  for (let i = 0; i < 50; i++) if (tick()) resumed = true
  assert.ok(resumed)
})
test('The actual garage rig hits moving zombies, emits tracers and awards career credit', () => {
  const g = new Game(1, undefined, 312),
    c = new Career()
  c.configure('car', 3)
  g.startWorld(c)
  g.tick(1 / 90, { ...idle(), interact: true })
  const car = g.vehicle!
  assert.ok(car.armed)
  const wallet = c.credits
  g.enemies = []
  g['spawn']('sprinter', car.point(1.3, -16))
  const target = g.enemies[0]
  car.speed = 7
  const firstX = target.x
  for (let i = 0; i < 55; i++) g.tick(1 / 90, { ...idle(), forward: 1 })
  assert.notEqual(firstX, target.x)
  assert.equal(target.hp, 0)
  assert.ok(c.credits > wallet)
  assert.ok(g.events.some((e) => e.type === 'shot' && e.mounted))
  assert.ok(g.events.some((e) => e.type === 'ray' && e.a && !e.arc))
  c.configure('car', 1)
  g.updateTune('car')
  assert.equal(car.armed, false)
})

test('The turret keeps cooling when the driver steps out and never shoots while parked', () => {
  const g = new Game(1, undefined, 312),
    c = new Career()
  c.configure('car', 3)
  g.startWorld(c)
  g.tick(1 / 90, { ...idle(), interact: true })
  const car = g.vehicle!
  Object.assign(car.turret, { hot: true, heat: 1, flash: 0.066, cooldown: 0.134 })
  g.tick(1 / 90, { ...idle(), interact: true })
  assert.equal(g.vehicle, undefined)
  g['spawn']('drifter', car.point(0, -9))
  g.events.length = 0
  for (let i = 0; i < 300; i++) g.tick(1 / 90, idle())
  assert.equal(car.turret.hot, false)
  assert.equal(car.turret.heat, 0)
  assert.equal(car.turret.flash, 0)
  assert.equal(car.turret.cooldown, 0)
  assert.equal(
    g.events.some((e) => e.type === 'shot' && e.mounted),
    false,
  )
})
