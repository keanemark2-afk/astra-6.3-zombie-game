import assert from 'node:assert/strict'
import test from 'node:test'
import { ARENAS, CINEMA, MOTEL } from '../src/arena'
import { Game, idle } from '../src/game'
import { GUNS, STARTER } from '../src/content'
import { killReward, streakBonus, waveBonus, prices, STORE, startingCredits } from '../src/shop'

for (const arena of ARENAS)
  test(arena.name + ' shop accepts purchases only inside its doors, including mid-wave', () => {
    const g = new Game(1, 10, 312, arena)
    const shop = g.shop
    assert.equal(g.slot, STARTER)
    assert.equal(g.gun.id, 'service')
    assert.equal(shop.credits, 100)
    assert.ok(!g.purchase(0) && !g.purchase(2))
    g.equip(2)
    g.cycle(1)
    assert.equal(g.slot, STARTER)
    for (let i = 0; i < 88; i++) arena.slide(g.player, 0, 0.1, 0.35)
    assert.ok(g.player.z < STORE.counter && g.atShop)
    assert.ok(!g.purchase(STARTER) && !g.purchase(-1) && !g.purchase(10))
    assert.ok(g.purchase(2))
    assert.equal(shop.credits, 0)
    shop.credits = 120
    assert.ok(!g.purchase(2))
    assert.equal(shop.credits, 120)
    g.cycle(-1)
    assert.equal(g.slot, 2)
    g.equip(g.previous)
    assert.equal(g.slot, STARTER)
    const next = new Game(1, undefined, 312, CINEMA)
    assert.equal(next.slot, STARTER)
    next.equip(2)
    assert.equal(next.slot, STARTER)
    assert.equal(next.shop.credits, startingCredits)
    assert.deepEqual(
      GUNS.filter((_, i) => next.shop.owns(i)),
      [GUNS[STARTER]],
    )
    assert.equal(g.shop.credits, 120)
    assert.ok(g.shop.owns(2))
  })
test('Death retires the loadout and credits while retaining the result for the summary', () => {
  const g = new Game()
  g.player.z = 15
  assert.ok(g.purchase(0))
  g.equip(0)
  g.earned = 135
  g.shop.credits = 135
  g.player.hp = 1
  Object.assign(g.enemies[0], { x: 0, z: 14, cd: 0 })
  for (let i = 0; i < 180; i++) g.tick(1 / 90, idle())
  assert.equal(g.phase, 'lost')
  assert.equal(g.earned, 135)
  assert.equal(g.shop.credits, startingCredits)
  assert.equal(g.slot, STARTER)
  assert.equal(g.previous, STARTER)
  assert.ok(!g.shop.owns(0))
  assert.ok(!g.purchase(0))
})
test('The counter buys back each gun once, protects Service and clears previous weapon shortcuts', () => {
  const g = new Game()
  g.player.z = 15
  const slot = GUNS.findIndex((w) => w.id === 'eagle')
  g.shop.credits = prices.eagle
  assert.ok(g.purchase(slot))
  g.equip(slot)
  g.ammo.rounds = 1
  g.player.z = 10
  assert.ok(!g.sell(slot))
  g.player.z = 15
  assert.ok(!g.sell(STARTER) && !g.sell(-1) && !g.sell(GUNS.length))
  assert.ok(g.sell(slot))
  assert.equal(g.shop.credits, Math.floor(prices.eagle / 2))
  assert.equal(g.previous, STARTER)
  g.cycle(1)
  assert.equal(g.slot, STARTER)
  assert.ok(!g.sell(slot) && !g.purchase(slot))
  assert.equal(g.earned, 0)
  g.shop.credits = prices.eagle
  assert.ok(g.purchase(slot))
  assert.equal(g.weapons[slot].rounds, GUNS[slot].capacity)
})
test('Early milestones reward saving and bounties reward risk', () => {
  const firstWave = 9 * killReward('drifter', false) + waveBonus(1)
  assert.ok(firstWave < prices.pump && firstWave + startingCredits >= prices.eagle)
  assert.ok(firstWave + startingCredits < prices.magnum)
  assert.equal(killReward('drifter', true) + streakBonus(4), 10)
  assert.equal(killReward('siren', false), 9)
  assert.equal(killReward('brute', false), 13)
  assert.equal(killReward('manager', false), 55)
  assert.equal(waveBonus(2), 34)
  assert.equal(waveBonus(99), 50)
})
test('Supplies apply immediately and cannot be wasted on a full stat', () => {
  const g = new Game()
  const i = GUNS.length
  g.shop.credits = 500
  assert.ok(!g.purchase(i + 2))
  g.player.z = 15
  assert.ok(!g.purchase(i) && !g.purchase(i + 1))
  g.player.hp = 30
  g.ammo.rounds = 0
  assert.ok(!g.purchase(i + 1))
  assert.ok(g.purchase(0))
  g.weapons[0].stock -= 10
  assert.ok(g.purchase(i) && g.purchase(i + 1) && g.purchase(i + 2))
  assert.equal(g.player.hp, 80)
  assert.equal(g.player.armor, 50)
  assert.equal(g.ammo.rounds, g.gun.capacity)
  assert.ok(!g.purchase(i + 2))
  assert.equal(g.shop.credits, 200)
  assert.ok(g.purchase(i))
  assert.equal(g.player.hp, 100)
  assert.ok(!g.purchase(i))
})
test('Armor absorbs damage before health', () => {
  const g = new Game(1, STARTER, 101)
  g.player.z = 15
  assert.ok(g.purchase(GUNS.length + 2))
  Object.assign(g.enemies[0], { x: 0, z: 14, cd: 0 })
  for (let i = 0; i < 180 && g.player.armor === 50; i++) g.tick(1 / 90, idle())
  assert.ok(g.player.armor < 50)
  assert.equal(g.player.hp, 100)
})
test('Every catalog gun is obtainable at the counter with a unique ID and price', () => {
  const g = new Game()
  g.player.z = 15
  g.shop.credits = 20000
  for (const [i, gun] of GUNS.entries()) {
    if (i === STARTER) continue
    assert.ok(prices[gun.id] > 0)
    const before = g.shop.credits
    assert.ok(g.purchase(i))
    g.equip(i)
    assert.equal(g.gun, gun)
    assert.equal(g.shop.credits, before - prices[gun.id])
  }
})
test('A kill, headshot and wave each pay once and early perk choice starts the next wave', () => {
  const g = new Game(1, STARTER, 101, MOTEL)
  const first = g.enemies[0]
  Object.assign(first, { x: 0, z: 6, hp: 1, phase: 0, speed: 0 })
  g.player.pitch = 0.02
  g.finishBreak()
  g.tick(1 / 90, { ...idle(), fire: true })
  assert.equal(g.kills, 1)
  assert.equal(g.headshots, 1)
  assert.equal(g.shop.credits, 106)
  assert.equal(g.earned, 6)
  for (let i = 0; i < 90 * 40 && !g.onBreak; i++) {
    for (const z of g.enemies) if (z.hp > 0) Object.assign(z, { x: 0, z: 6, hp: 1, speed: 0 })
    g.tick(1 / 90, { ...idle(), fire: true })
  }
  assert.ok(g.onBreak)
  for (let i = 0; i < 90 * 14; i++) g.tick(1 / 90, idle())
  assert.equal(g.phase, 'cleared')
  assert.equal(g.kills, 9)
  assert.equal(g.bestChain, 9)
  assert.equal(g.earned, 36 + 2 * g.headshots + 8 + waveBonus(1))
  const score = g.score
  g.player.z = 15
  assert.ok(g.purchase(2))
  assert.equal(g.score, score)
  assert.equal(g.shop.credits, g.earned)
  g.finishBreak()
  assert.equal(g.phase, 'draft')
  const perks = g.choices.map((p) => p.id)
  g.returnToBreak()
  assert.ok(g.atShop)
  g.finishBreak()
  assert.deepEqual(
    g.choices.map((p) => p.id),
    perks,
  )
  g.choose(0)
  assert.equal(g.wave, 2)
  assert.ok(g.shop.owns(2))
  assert.equal(g.shop.credits, g.earned)
})
