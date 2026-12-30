import test from 'node:test'
import assert from 'node:assert/strict'
import { Career } from '../src/career'
import { Game, idle, type GameEvent } from '../src/game'
import { fittedSlots, mounts, newTune } from '../src/collection'
import { Strip } from '../src/strip'
import { deathCourse } from '../src/deathRace'
import { coolRack } from '../src/sentry'

const dt = 1 / 90
const gas = { ...idle(), forward: 1 }
const fight = { ...gas, boost: true, fire: true }
test('Legacy single weapons stay selected and invalid slots never give away unpaid weapons', () => {
  const c = new Career(
    JSON.stringify({ cars: { car: { mount: 2, torch: 2, pod: 1 }, cab: { fitted: 7, scatter: 1, mount: 1 } } }),
  )
  assert.deepEqual(fittedSlots(c.tune('car')!), [2])
  assert.equal(c.tune('car')!.mount, 2)
  assert.equal(c.tune('cab')!.mount, 3)
  assert.deepEqual(fittedSlots(c.tune('cab')!), [3])
  assert(c.mount('car', 1))
  assert.equal(c.credits, 100)
  assert.deepEqual(fittedSlots(c.tune('car')!), [1, 2])
})
test('Individual mounts can be removed and refitted at no cost without changing the other two', () => {
  const c = new Career()
  c.credits = 220
  for (const slot of [1, 2, 3]) assert(c.mount('car', slot))
  const t = c.tune('car')!
  assert.deepEqual(fittedSlots(t), [1, 2, 3])
  assert.equal(t.mount, 3)
  assert.equal(c.credits, 0)
  assert(c.detach('car', 2))
  assert.equal(t.mount, 3)
  assert(!c.detach('car', 2))
  assert(c.detach('car', 3))
  assert.equal(t.mount, 1)
  assert(c.mount('car', 3))
  assert.deepEqual(fittedSlots(t), [1, 3])
  const s = new Strip(c, 'car', deathCourse)
  assert.equal(s.death!.loan, false)
  assert(!s.car.selectWeapon(2))
  assert(s.car.selectWeapon(0))
  assert.equal(s.car.tune.mount, 1)
  assert.equal(t.mount, 3)
})
test('Switching keeps the heat of each weapon and stowed guns cool in the background', () => {
  const g = new Game()
  g.startStrip(new Career(), 'car', deathCourse)
  const c = g.vehicle!
  const rocket = c.turret
  Object.assign(rocket, { heat: 1, hot: true, cooldown: 0.8 })
  assert(g.switchMount())
  assert.equal(c.tune.mount, 2)
  assert(!c.turret.hot)
  coolRack(c, 0.25)
  assert(rocket.hot && rocket.heat < 1 && rocket.cooldown > 0)
  assert(g.switchMount(-1))
  assert.equal(c.turret, rocket)
  assert(c.turret.hot)
  assert(g.switchMount(3))
  coolRack(c, 10)
  assert(!rocket.hot && !rocket.cooldown && !rocket.heat)
})
test('All three armed rivals attack, can wreck the player, and a restart clears the damage', () => {
  const g = new Game(),
    c = new Career()
  g.startStrip(c, 'car', deathCourse)
  const s = g.strip!,
    d = s.death!
  const attackers = new Set<string>()
  for (let i = 0; i < 500; i++) g.tick(dt, idle())
  assert.equal(d.time, 0)
  for (let i = 0; i < 2600 && !s.finish; i++) {
    g.tick(dt, gas)
    for (const f of d.flights) if (f.target === d.player) attackers.add(f.from.name)
  }
  assert.equal(attackers.size, 3)
  assert.equal(d.result, 'wrecked')
  assert.equal(d.player.hp, 0)
  assert(!s.won && !s.reward)
  assert.equal(c.credits, 100)
  assert.equal(c.personalBest('car', 5), 0)
  g.tick(dt, { ...idle(), reload: true })
  const next = g.strip!.death!
  assert.equal(next.player.hp, next.player.max)
  assert(!next.time && !next.flights.length && !next.result)
})
test('The three-stage race restores the pack at each gate, pays once and keeps loan weapons off the saved car', () => {
  const c = new Career(),
    s = new Strip(c, 'car', deathCourse),
    d = s.death!
  assert(d.loan)
  const events: GameEvent[] = []
  let gates = 0
  for (let i = 0; i < 10000 && !s.finish; i++) {
    events.length = 0
    s.tick(dt, fight, events)
    if (d.repairs > gates) {
      gates++
      assert.equal(d.player.hp, d.player.max)
      assert(d.rivals.every((r) => r.hp > 0))
    }
  }
  assert.equal(gates, 2)
  assert(d.kills >= 3 && s.won && s.record)
  assert.equal(d.result, 'victory')
  assert.equal(c.personalBest('car', 5), s.finish)
  assert.equal(c.personalBest('car', 0), 0)
  for (let i = 0; i < 500; i++) s.tick(dt, fight)
  assert.equal(c.credits, 400)
  assert.deepEqual(c.tune('car'), newTune())
})
test('Firing stays live across all three weapon changes while driving an owned car', () => {
  const g = new Game(1, undefined, 312),
    c = new Career()
  c.credits = 220
  for (const slot of [1, 2, 3]) assert(c.mount('car', slot))
  g.startWorld(c)
  g.tick(dt, { ...idle(), interact: true })
  for (let i = 0; i < 60; i++) g.tick(dt, gas)
  const car = g.vehicle!
  assert(car.speed > 0)
  for (const [i, w] of mounts.entries()) {
    const speed = car.speed
    g.events.length = 0
    assert(g.switchMount())
    assert.equal(c.tune('car')!.mount, i + 1)
    g.tick(dt, { ...gas, fire: true })
    assert(car.speed > speed)
    assert(g.events.some((e) => e.type === 'shot' && e.mounted && e.gun.id === w.gun))
  }
  assert(car.barrels.slice(1).every((t) => t.heat > 0))
  assert.equal(c.credits, 0)
})
test('A missile locks on at launch and can be dodged with the steering controls', () => {
  for (const steer of [0, 1]) {
    const s = new Strip(new Career(), 'car', deathCourse),
      d = s.death!
    for (const r of d.rivals) if (r.car.tune.mount !== 1) r.fireIn = 100
    for (let i = 0; i < 900 && !d.flights.length; i++) s.tick(dt, gas)
    assert.equal(d.flights[0]?.weapon, 1)
    for (let i = 0; i < 80; i++) s.tick(dt, { ...gas, strafe: steer })
    if (steer) assert.equal(d.player.hp, d.player.max)
    else assert(d.player.hp < d.player.max)
  }
})
test('A surviving rival can win at the finish line without wrecking the player', () => {
  const c = new Career(),
    s = new Strip(c, 'car', deathCourse),
    d = s.death!
  s.countdown = 0
  d.rivals[1].car.z = -2999.98
  d.rivals[1].car.speed = 60
  s.tick(dt, gas)
  assert.equal(d.result, 'beaten')
  assert(d.player.hp > 0 && s.finish > 0 && !s.won)
  assert.equal(c.credits, 100)
})
