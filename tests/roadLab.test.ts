import test from 'node:test'
import assert from 'node:assert/strict'
import { Career } from '../src/career'
import { Game, idle, type Input } from '../src/game'
import { Strip, courses } from '../src/strip'
import { adjusters, mounts, newTune, stats } from '../src/collection'

const dt = 1 / 90
const gas = { ...idle(), forward: 1 }
const times = (g: Game, n: number, inputs: Partial<Input> = {}) => {
  for (let i = 0; i < n; i++) g.tick(dt, { ...idle(), ...inputs })
}
test('Five independent settings save per car, change physics, stop at the dial ends and reset for free', () => {
  const c = new Career()
  c.claim('cab')
  const s = stats('car', newTune())
  for (const [i, d] of adjusters.entries()) {
    assert(c.adjust('car', i, 10))
    assert(!c.adjust('car', i, 1))
    assert.equal(c.tune('car')![d.id], 20)
    assert.equal(c.tune('cab')![d.id], 10)
  }
  const tuned = stats('car', c.tune('car')!)
  assert(
    tuned.speed > s.speed &&
      tuned.thrust < s.thrust &&
      tuned.turn > s.turn &&
      tuned.braking > s.braking &&
      tuned.duration < s.duration,
  )
  assert(c.adjust('car', -1, 0))
  assert.deepEqual(c.tune('car'), newTune())
  assert.equal(c.credits, 100)
})
test('Weapon inventory has paid upgrades, free swaps, no borrowing from another car, and safe save recovery', () => {
  const c = new Career()
  c.credits = 1000
  for (let i = 1; i <= 3; i++) {
    assert(c.mount('car', i))
    assert(c.mount('car', i, true))
  }
  assert.equal(c.credits, 1000 - 3 * 220)
  c.credits = 0
  c.claim('cab')
  assert(c.mount('car', 0))
  assert(c.mount('car', 1))
  assert(!c.mount('cab', 1))
  assert(!c.mount('car', 1, true))
  const saved = new Career(
    JSON.stringify({ cars: { car: c.tune('car'), cab: { mount: 2, torch: -2, jet: 21 } } }),
  )
  assert.equal(saved.tune('car')!.mount, 1)
  assert.equal(saved.tune('car')!.pod, 2)
  assert.deepEqual(saved.tune('cab'), newTune())
})
for (const [i, race] of courses.slice(0, 2).entries()) {
  test(race.name + ' is timed at the line, pays once per win and tracks best times by model', () => {
    const c = new Career(),
      g = new Game()
    g.startStrip(c, 'car', i)
    const s = g.strip!
    times(g, 90)
    assert(!s.armed)
    times(g, 185, gas)
    assert(s.armed && s.countdown > 0)
    assert.equal(s.distance, 0)
    times(g, 3200, { ...gas, boost: true })
    assert(s.won && s.record && s.trap > 200)
    assert.equal(s.distance, race.distance)
    assert(s.hundred > 0 && s.hundred < s.twoHundred && s.twoHundred < s.finish)
    assert.equal(c.credits, 100 + race.reward)
    assert.equal(c.personalBest('car', i), s.finish)
    assert.equal(c.personalBest('cab', i), 0)
    times(g, 1, { reload: true })
    assert.equal(g.strip!.elapsed, 0)
    times(g, 235, gas)
    times(g, 2700)
    times(g, 4000, gas)
    assert(g.strip!.finish && !g.strip!.won)
    assert.equal(c.credits, 100 + race.reward)
    assert.equal(c.personalBest('car', i), s.finish)
  })
}
test('Speed highway runs beyond 20 km with no forced finish and records upgraded splits', () => {
  const c = new Career(),
    a = new Strip(c, 'car', 2)
  c.credits = 50000
  for (let i = 0; i < 10; i++) for (const j of [0, 4, 5]) assert(c.upgrade('car', j))
  const b = new Strip(c, 'car', 2)
  for (let i = 0; i < 11200; i++) {
    a.tick(dt, gas)
    b.tick(dt, gas)
  }
  assert(b.distance > 20000 && !b.finish)
  assert(b.peak > 500 && b.peak > a.peak * 2)
  assert(a.hundred > b.hundred && a.twoHundred > b.twoHundred)
  b.save()
  assert.equal(c.personalBest('car', 3), b.hundred)
  assert.equal(c.personalBest('car', 2), b.peak)
  const high = b.peak
  for (let i = 0; i < 900; i++) b.tick(dt, { ...gas, strafe: 1 })
  assert(Math.abs(b.car.x + 300) <= 8 && b.peak >= high)
})
for (const [i, w] of mounts.entries())
  test(w.name + ' fires only on command and deals real damage from a stationary vehicle', () => {
    const g = new Game(1, undefined, 312),
      c = new Career()
    assert(c.mount('car', i + 1))
    g.startWorld(c)
    times(g, 1, { interact: true })
    const car = g.vehicle!
    g.enemies = []
    const z = g['spawn']('brute', car.point(0, -9))
    const hp = (z.hp = 1000)
    times(g, 10)
    assert.equal(z.hp, hp)
    times(g, 1, { fire: true })
    assert(g.events.some((e) => e.type === 'shot' && e.mounted && e.gun.id === w.gun))
    assert(car.turret.heat > 0)
    if (i === 0) assert.equal(g.orbs.length, 1)
    if (i === 1) assert(z.burn > 0)
    times(g, 14)
    assert(z.hp < hp)
    car.turret.hot = true
    car.turret.heat = 1
    g.events.length = 0
    times(g, 50, { fire: true })
    assert(!g.events.some((e) => e.type === 'shot'))
  })
for (const [keys, move] of [
  ['PPK', 'roundhouse'],
  ['KPP', 'uppercut'],
  ['PPP', 'hook'],
] as const) {
  test(keys + ' does damage, finishes with a ' + move + ' and expires without consuming ammo', () => {
    const g = new Game(1, undefined, 312)
    g.enemies = []
    const p = g.player
    const z = g['spawn']('brute', { x: p.x, z: p.z - 1.2 })
    z.stun = 10
    z.hp = 2000
    const ammo = g.ammo.rounds
    for (const key of keys) {
      const hp = z.hp
      times(g, 1, { punch: key === 'P', kick: key === 'K' })
      for (let i = 0; g.brawl.phase && i < 80; i++) times(g, 1)
      assert(z.hp < hp)
    }
    assert.equal(g.brawl.move, move)
    assert.equal(g.brawl.hits, 3)
    assert.equal(g.ammo.rounds, ammo)
    times(g, 100)
    assert.equal(g.brawl.hits, 0)
  })
}
test('Unarmed fire and aim support a buffered follow-up and switching back to the original gun', () => {
  const g = new Game()
  g.toggleFists()
  times(g, 1, { fire: true })
  assert.equal(g.brawl.move, 'jab')
  times(g, 5, { aim: true })
  assert.equal(g.brawl.queued, 'K')
  times(g, 25)
  assert.equal(g.brawl.move, 'kick')
  assert(!g.brawl.hits)
  g.equip(g.slot)
  assert(!g.fighting)
})
