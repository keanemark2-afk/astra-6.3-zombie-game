import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, idle, head, type Zombie } from '../src/game'
import { GUNS } from '../src/content'
import { direction, dist } from '../src/math'
import { MOTEL, Flow, ARENAS } from '../src/arena'
const { free, clear, slide, doors, trace } = MOTEL

const dt = 1 / 90
function ticks(g: Game, seconds: number, fire = false) {
  for (let i = 0; i < Math.round(seconds / dt); i++) g.tick(dt, { ...idle(), fire })
}
function aim(g: Game, z: Zombie) {
  const o = g.eye,
    b = head(z)
  g.player.yaw = Math.atan2(o.x - b.x, o.z - b.z)
  g.player.pitch = Math.atan2(b.y - o.y, dist(o, b))
}
function lane(slot: number) {
  const g = new Game(1, slot, 101)
  const z = g.enemies[0]
  z.x = 0
  z.z = 4.5
  z.hp = z.max = 5000
  z.speed = 0
  g.enemies = [z]
  aim(g, z)
  return { g, z }
}
for (const [slot, weapon] of GUNS.entries()) {
  test(weapon.name + ' fires, connects, spends ammo, reloads', () => {
    const { g, z } = lane(slot)
    ticks(g, 0.15, true)
    ticks(g, 0.3)
    assert.ok(z.hp < z.max, 'should damage a zombie')
    assert.ok(g.ammo.rounds < g.gun.capacity)
    const used = g.gun.capacity - g.ammo.rounds
    g.reload()
    ticks(g, weapon.reload + 0.1)
    assert.equal(g.ammo.rounds, g.gun.capacity)
    assert.equal(g.ammo.stock, weapon.stock - used)
  })
}
test('sidearm remains usable, slots have independent ammo and swapping cancels reload', () => {
  const { g } = lane(1)
  ticks(g, 0.1, true)
  g.reload()
  assert.ok(g.reloadLeft > 0)
  g.equip(2)
  assert.equal(g.reloadLeft, 0)
  assert.equal(g.ammo.rounds, 7)
  g.equip(1)
  assert.equal(g.ammo.rounds, 7)
  g.reload()
  ticks(g, 1.2)
  assert.equal(g.ammo.stock, Infinity)
})
test('piercing, chain, burst and elemental effects', () => {
  for (const slot of [5, 7]) {
    const { g, z } = lane(slot)
    const z2 = { ...z, id: 200, z: 3 }
    g.enemies.push(z2)
    ticks(g, 0.1, true)
    assert.ok(z.hp < 5000 && z2.hp < 5000)
  }
  const { g } = lane(4)
  g.tick(dt, { ...idle(), fire: true })
  ticks(g, 0.3)
  assert.equal(g.ammo.rounds, 24)
  const frost = lane(8)
  ticks(frost.g, 0.1, true)
  assert.ok(frost.z.ice > 2)
  const fire = lane(9)
  ticks(fire.g, 0.1, true)
  const hp = fire.z.hp
  ticks(fire.g, 0.5)
  assert.ok(fire.z.hp < hp)
  const saw = lane(11)
  ticks(saw.g, 0.08, true)
  ticks(saw.g, 0.96)
  assert.equal(saw.g.orbs[0].bounces, 1)
})
test('Ricochet keeps its own headshot multiplier after a quick weapon change', () => {
  const damage = (swap: boolean) => {
    const { g, z } = lane(11)
    g.tick(dt, { ...idle(), fire: true })
    assert.equal(z.hp, z.max)
    if (swap) g.equip(1)
    ticks(g, 0.22)
    return z.max - z.hp
  }
  assert.ok(Math.abs(damage(false) - GUNS[11].damage * 2.2) < 0.001)
  assert.equal(damage(true), damage(false))
})
test('Trident reserves the final bonus for a complete three-round burst', () => {
  for (const rounds of [1, 2, 3]) {
    const { g, z } = lane(4)
    g.ammo.rounds = rounds
    g.tick(dt, { ...idle(), fire: true })
    ticks(g, 0.21)
    const total = GUNS[4].damage * 2.2 * (rounds === 3 ? 4 : rounds)
    assert.ok(Math.abs(z.max - z.hp - total) < 0.001)
    ticks(g, 2)
    assert.equal(g.ammo.rounds, g.gun.capacity)
  }
})
test('solid surfaces block shots, sliding does not tunnel, all spawn points are free', () => {
  for (const d of doors) assert.ok(free(d, 0.53), JSON.stringify(d))
  const g = new Game(1, 5)
  const p = g.player,
    z = g.enemies[0]
  Object.assign(p, { x: 5.3, z: -9.1 })
  Object.assign(z, { x: 5.3, z: -16 })
  aim(g, z)
  assert.ok(!clear(p, z, 0, 1.5))
  assert.ok(trace(g.eye, g.direction, 50).t < 5)
  ticks(g, 0.05, true)
  assert.equal(z.hp, z.max)
  for (let i = 0; i < 70; i++) slide(p, 0, -0.19, 0.35)
  assert.ok(p.z > -12)
  assert.deepEqual(direction(0, 0), { x: -0, y: 0, z: -1 })
})
test('flow reaches players on the far side of obstacles from every entrance', () => {
  const flow = new Flow(0.405)
  for (const b of [
    { x: 0, z: 9 },
    { x: -15, z: 14 },
    { x: 13, z: -14 },
    { x: 0, z: -17 },
  ]) {
    flow.update(b)
    for (const start of doors) {
      const a = { ...start }
      for (let i = 0; i < 1100 && dist(a, b) > 0.8; i++) {
        const t = flow.target(a, b)
        const scale = 0.08 / (dist(a, t) || 1)
        slide(a, (t.x - a.x) * scale, (t.z - a.z) * scale, 0.33)
      }
      assert.ok(dist(a, b) < 1, JSON.stringify({ start, a, b }))
    }
  }
})
test('standing still loses, dash has a cooldown', () => {
  const g = new Game(1, 0, 4242)
  g.tick(dt, { ...idle(), dash: true })
  ticks(g, 0.3)
  assert.ok(g.player.dashCD > 1.9 && g.player.z < 6.5)
  ticks(g, 36)
  assert.equal(g.phase, 'lost')
  assert.equal(g.player.hp, 0)
})
for (const arena of ARENAS)
  test(arena.name + '. A run can be cleared through combat, then continued in endless mode', () => {
    const g = new Game(1, 5, 312, arena)
    for (let i = 0; i < 90 * 360 && g.phase !== 'won' && g.phase !== 'lost'; i++) {
      if (g.phase === 'draft') {
        const perk = g.choices.findIndex((p) => p.id === 'power' || p.id === 'heart' || p.id === 'haste')
        g.choose(Math.max(0, perk))
      }
      const p = g.player
      const z = g.enemies
        .filter((z) => z.hp > 0 && arena.clear(p, z, 0, 1.58))
        .sort((a, b) => dist(a, p) - dist(b, p))[0]
      if (z) aim(g, z)
      if ((g.ammo.rounds === 0 || (!z && g.ammo.rounds < 4)) && !g.swapLeft) {
        if (g.slot === 5 && g.weapons[0].rounds) g.equip(0)
        else if (g.slot === 0 && g.weapons[1].rounds) g.equip(1)
        else if (g.slot === 1 && g.weapons[5].rounds) g.equip(5)
        else g.reload()
      }
      g.tick(dt, { ...idle(), fire: !!z, aim: true, strafe: z ? 0 : 0.35 })
      g.events = []
    }
    assert.equal(
      g.phase,
      'won',
      'stalled on wave ' + g.wave + ' with ' + g.left + ' left and ' + g.player.hp + ' HP',
    )
    assert.equal(g.wave, 6)
    assert.equal(g.kills, 135)
    assert.ok(g.headshots > 45)
    assert.ok(g.score > 1e4)
    g.continueRun()
    assert.equal(g.phase, 'draft')
    g.choose(0)
    assert.ok(g.endless && g.wave === 7 && g.left > 0)
  })
