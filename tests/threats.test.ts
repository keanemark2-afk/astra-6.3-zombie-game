import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, idle, type Zombie } from '../src/game'
import { ARENAS, type Layout, MOTEL, CINEMA } from '../src/arena'
import { GUNS } from '../src/content'

const dt = 1 / 90
function step(g: Game, secs: number) {
  for (let i = 0; i < Math.ceil(secs / dt); i++) g.tick(dt, idle())
}
function duel(arena: Layout, type: Zombie['kind'], distance: number) {
  const g = new Game(1, 0, 1481, arena)
  const z = g.enemies[0]
  g.enemies = [z]
  Object.assign(z, {
    kind: type,
    x: 0,
    z: g.player.z - distance,
    size: 1.5,
    hp: 2400,
    max: 2400,
    speed: 2.15,
    cd: 0,
  })
  return { g, z }
}
test('Bites allow a dodge. Damage and invulnerability work at contact', () => {
  const { g, z } = duel(MOTEL, 'drifter', 1.15)
  step(g, 0.17)
  assert.equal(z.action, 'bite')
  assert.ok(z.wind > 0)
  assert.equal(g.player.hp, 100)
  step(g, 0.36)
  assert.equal(g.player.hp, 88)
  assert.ok(g.player.invuln > 0)
  step(g, 1.2)
  g.tick(dt, { ...idle(), dash: true, forward: -1 })
  step(g, 0.5)
  assert.equal(g.player.hp, 88)
})
test('The Manager gives warning, charges, connects, then recovers', () => {
  const { g, z } = duel(MOTEL, 'manager', 9)
  step(g, 0.5)
  assert.equal(z.action, 'rush')
  assert.ok(z.wind > 0)
  assert.equal(g.player.hp, 100)
  step(g, 0.59)
  assert.ok(z.rush > 0)
  step(g, 0.78)
  assert.equal(g.player.hp, 69)
  assert.ok(z.stun > 0)
})
test('A visible slam warning gives enough time to get out of range', () => {
  const { g, z } = duel(CINEMA, 'usher', 3.58)
  step(g, 0.68)
  assert.equal(z.action, 'slam')
  assert.ok(z.wind > 0)
  g.tick(dt, { ...idle(), dash: true, forward: -1 })
  step(g, 0.59)
  assert.ok(g.events.some((e) => e.type === 'burst' && e.fx === 'slam'))
  assert.equal(g.player.hp, 100)
})
test('The Usher fires a wider spread at low health and the Spitter fires one projectile', () => {
  for (const [kind, hp, n] of [
    ['usher', 2200, 5],
    ['usher', 880, 7],
    ['bloater', 500, 1],
  ] as const) {
    const { g, z } = duel(CINEMA, kind, 9)
    z.hp = hp
    step(g, 0.38)
    assert.equal(z.action, 'spit')
    assert.ok(z.wind > 0)
    step(g, 0.81)
    assert.equal(g.orbs.length, n)
    step(g, 0.94)
    assert.ok(g.player.hp < 100)
  }
})
test('Health and ammo pickups are automatic, capped, and persist when full', () => {
  const g = new Game(1, 0, 84)
  for (const d of g.drops) {
    d.x = g.player.x
    d.z = g.player.z
  }
  step(g, 0.05)
  assert.equal(g.drops.length, 2)
  g.player.hp = 58
  g.weapons.forEach((a) => {
    if (isFinite(a.stock)) a.stock -= 4
  })
  step(g, 0.02)
  assert.equal(g.player.hp, 93)
  assert.equal(g.drops.length, 0)
  for (let i = 0; i < 12; i++) assert.equal(g.weapons[i].stock, GUNS[i].stock)
})
test('A lethal hit ends combat before a simultaneous health pickup can revive the player', () => {
  const g = new Game(1, 2, 99)
  g.player.hp = 5
  g.drops[0].x = g.player.x
  g.drops[0].z = g.player.z
  g.orbs.push({
    ...g.eye,
    id: 302,
    type: 'acid',
    damage: 15,
    velocity: { x: 0, y: 0, z: 5 },
    left: 1,
    hit: new Set(),
    bounces: 0,
  })
  step(g, 0.25)
  assert.equal(g.phase, 'lost')
  assert.equal(g.player.hp, 0)
})
test('Endless perk draft always supplies three distinct valid choices', () => {
  for (const arena of ARENAS) {
    const g = new Game(1, 1, 44, arena)
    for (let i = 0; i < 60; i++) {
      g.phase = 'won'
      g.continueRun()
      assert.equal(g.choices.length, 3)
      assert.equal(new Set(g.choices.map((p) => p.id)).size, 3)
      g.choose(i % 3)
      assert.equal(g.phase, 'fight')
      if (g.wave % 6 === 0) assert.equal(g.enemies[0].kind, arena === CINEMA ? 'usher' : 'manager')
    }
  }
})
