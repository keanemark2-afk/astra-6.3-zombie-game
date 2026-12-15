import test from 'node:test'
import assert from 'node:assert/strict'
import { collapse, flinch, leapTarget } from '../src/reactions'
import { world } from '../src/motel'
import { dist } from '../src/math'
import { Game, idle, head, type Zombie } from '../src/game'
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

test('Leapers crouch, commit to the marked spot and land once. A dodge avoids damage', () => {
  for (const dodge of [true, false]) {
    const { g, z } = duel(MOTEL, 'leaper', 6)
    z.size = 0.98
    const start = head(z)
    step(g, 0.47)
    assert.equal(z.action, 'leap')
    assert.ok(z.wind > 0 && head(z).y < start.y - 0.1)
    const target = leapTarget(z)
    if (dodge) g.tick(dt, { ...idle(), dash: true, strafe: 1 })
    step(g, 0.46)
    assert.ok(z.leap > 0 && head(z).y > start.y + 0.8)
    assert.equal(g.player.hp, 100)
    step(g, 0.3)
    assert.ok(dist(z, target) < 0.7 && z.stun > 0 && z.leap === 0)
    assert.equal(g.player.hp, dodge ? 100 : 78)
    assert.equal(g.events.filter((e) => e.type === 'burst' && e.fx === 'pounce').length, 1)
  }
})

test('Siren howl rallies visible allies, but cannot cross a shut guest door', () => {
  const { g, z } = duel(MOTEL, 'siren', 4)
  const d = g.panels[0]
  Object.assign(z, world(d.w, d.u, -2), { size: 1.09 })
  Object.assign(g.player, world(d.w, d.u, -6))
  const friend = { ...z, id: 83, kind: 'drifter' as const, cd: 10, speed: 0, x: z.x + 1.5 }
  const behind = { ...friend, id: 84, ...world(d.w, d.u, 2.2) }
  g.enemies.push(friend, behind)
  step(g, 0.7)
  assert.equal(z.action, 'howl')
  assert.equal(g.player.hp, 100)
  assert.equal(friend.frenzy, 0)
  step(g, 0.4)
  assert.ok(friend.frenzy > 4)
  assert.equal(behind.frenzy, 0)
  assert.equal(g.player.hp, 84)
  assert.ok(g.events.some((e) => e.type === 'sound' && e.name === 'howl'))
})

test('A nonlethal headshot interrupts a Siren or Leaper during the windup', () => {
  for (const kind of ['siren', 'leaper'] as const) {
    const { g, z } = duel(MOTEL, kind, 5)
    z.size = 1
    step(g, 0.27)
    assert.ok(z.wind > 0)
    const cue = kind === 'leaper' ? 'snarl' : 'inhale'
    assert.ok(g.events.some((e) => e.type === 'sound' && e.name === cue && e.p === z))
    const h = head(z)
    g.player.pitch = Math.atan2(h.y - g.eye.y, dist(g.player, h))
    g.tick(dt, { ...idle(), fire: true })
    assert.equal(z.wind, 0)
    assert.ok(z.stun > 0 && z.hp > 0)
    assert.equal(z.zone, 'head')
    step(g, 0.88)
    assert.equal(g.player.hp, 100)
    assert.equal(z.leap, 0)
  }
})

test('The Bouncer warns before its smaller slam', () => {
  const { g, z } = duel(CINEMA, 'brute', 2.5)
  step(g, 0.5)
  assert.equal(z.action, 'slam')
  assert.ok(z.wind > 0)
  step(g, 0.34)
  assert.equal(g.player.hp, 76)
  assert.ok(g.events.some((e) => e.type === 'burst' && e.fx === 'slam' && e.radius === 3.3))
})

test('Hits use the contact height and side. Hit reactions recover and finishes differ', () => {
  for (const [zone, height] of [
    ['head', 1.64],
    ['chest', 1.22],
    ['gut', 0.82],
    ['leg', 0.31],
  ] as const) {
    const { g, z } = duel(CINEMA, 'drifter', 5)
    Object.assign(z, { size: 1, speed: 0, cd: 3 })
    g.player.yaw = -0.02
    g.player.pitch = Math.atan2(height - g.eye.y, 5)
    g.tick(dt, { ...idle(), fire: true })
    assert.equal(z.zone, zone)
    assert.equal(z.side, 1)
    assert.ok(g.events.some((e) => e.type === 'burst' && e.fx === (zone === 'head' ? 'head' : 'blood')))
    step(g, 0.05)
    assert.ok(flinch(z) > 0.5)
    step(g, 0.36)
    assert.equal(flinch(z), 0)
    z.hp = 1
    g.player.yaw = 0.02
    g.tick(dt, { ...idle(), fire: true })
    assert.equal(z.hp, 0)
    assert.equal(z.side, -1)
    assert.equal(z.lastCrit, zone === 'head')
    step(g, 0.24)
    const pose = collapse(z)
    assert.ok(pose.fall > 0 && pose.fall < 1)
    if (zone === 'head') assert.equal(pose.direction, -1)
    if (zone === 'leg' || zone === 'gut') assert.ok(pose.buckle > 0.55)
    step(g, 0.49)
    assert.equal(collapse(z).fall, 1)
  }
})

test('Skaters commit to a short line, then recover after one hit or a miss', () => {
  for (const dodge of [true, false]) {
    const { g, z } = duel(MOTEL, 'skater', 6)
    step(g, 0.5)
    assert.equal(z.action, 'rush')
    assert.ok(z.wind > 0 && !z.rush)
    if (dodge) g.tick(dt, { ...idle(), dash: true, strafe: 1 })
    step(g, 0.92)
    assert.ok(z.stun > 0 && z.rush === 0)
    assert.equal(g.player.hp, dodge ? 100 : 87)
  }
})

test('The Medic restores visible injured allies but cannot heal a boss, corpse or another floor', () => {
  const { g, z } = duel(MOTEL, 'medic', 5)
  const d = g.panels[0]
  Object.assign(z, world(d.w, d.u, -2))
  Object.assign(g.player, world(d.w, d.u, -6))
  const ally = { ...z, id: 87, kind: 'drifter' as const, speed: 0, cd: 10, x: z.x + 1.5, hp: 36, max: 94 }
  const boss = { ...ally, id: 88, x: z.x - 1.5, kind: 'keeper' as const }
  const behind = { ...ally, id: 89, ...world(d.w, d.u, 2.2) }
  const dead = { ...ally, id: 90, hp: 0 }
  g.enemies.push(ally, boss, behind, dead)
  step(g, 0.45)
  assert.equal(z.action, 'mend')
  assert.equal(ally.hp, 36)
  step(g, 0.64)
  assert.equal(ally.hp, 88)
  assert.equal(boss.hp, 36)
  assert.equal(behind.hp, 36)
  assert.equal(dead.hp, 0)
})

test('Bulwark plating reduces hits only above half health', () => {
  for (const hp of [236, 110]) {
    const { g, z } = duel(MOTEL, 'shell', 4)
    Object.assign(z, { size: 1.18, hp, max: 236, cd: 3, speed: 0 })
    g.player.pitch = -0.11
    g.tick(dt, { ...idle(), fire: true })
    assert.ok(Math.abs(hp - z.hp - g.gun.damage * (hp === 236 ? 0.42 : 1)) < 0.001)
  }
})

test('Groundskeeper marks a fixed spot. Moving away before the eruption avoids damage', () => {
  for (const dodge of [true, false]) {
    const { g, z } = duel(MOTEL, 'keeper', 8)
    step(g, 0.5)
    assert.equal(z.action, 'roots')
    assert.ok(z.mark && dist(z.mark, g.player) === 0)
    if (dodge) g.tick(dt, { ...idle(), dash: true, strafe: 1 })
    step(g, 0.83)
    assert.equal(g.player.hp, dodge ? 100 : 78)
    assert.equal(z.mark, undefined)
    assert.equal(g.events.filter((e) => e.type === 'burst' && e.fx === 'roots').length, 1)
  }
})

test('Headliner shockwaves take time to travel, hit once, and can be dashed through', () => {
  for (const dodge of [true, false]) {
    const { g, z } = duel(CINEMA, 'headliner', 8)
    step(g, 1.74)
    assert.equal(z.action, 'beat')
    assert.ok(g.beats.length === 1 && g.beats[0].radius > 4)
    assert.equal(g.player.hp, 100)
    if (dodge) g.tick(dt, { ...idle(), dash: true, forward: 1 })
    step(g, 1.33)
    assert.equal(g.player.hp, dodge ? 100 : 80)
    assert.equal(g.beats.length, 0)
  }
})

test('Shade shows its blink destination and Cinder burns out after its warning', () => {
  const { g, z } = duel(MOTEL, 'shade', 7)
  step(g, 0.15)
  assert.equal(z.action, 'blink')
  assert.ok(z.mark)
  step(g, 0.72)
  assert.ok(dist(z, g.player) < 2)
  const fire = duel(CINEMA, 'cinder', 2.5)
  step(fire.g, 0.16)
  assert.equal(fire.z.action, 'flare')
  fire.g.player.x = 5
  step(fire.g, 1)
  assert.equal(fire.g.player.hp, 100)
  assert.equal(fire.z.hp, 0)
  assert.equal(fire.g.earned, 0)
})
test('Siphon must keep a clear connection to heal', () => {
  for (const dodge of [true, false]) {
    const { g, z } = duel(MOTEL, 'siphon', 4)
    z.hp = 100
    step(g, 0.12)
    assert.equal(z.action, 'drain')
    if (dodge) g.player.x = 6
    step(g, 0.9)
    assert.equal(g.player.hp, dodge ? 100 : 87)
    assert.equal(z.hp, dodge ? 100 : 138)
  }
})
test('Fifth wave bosses appear on their own maps and have separate attacks', () => {
  for (const arena of ARENAS) {
    const g = new Game(1, undefined, 88, arena)
    g.wave = 4
    g.phase = 'cleared'
    g.finishBreak()
    g.choose(0)
    assert.equal(g.enemies[0].kind, arena.multi ? 'warden' : 'conductor')
  }
  const w = duel(MOTEL, 'warden', 7)
  step(w.g, 1.26)
  assert.equal(w.g.beats.length, 2)
  assert.ok(w.g.beats[1].radius < 0)
  const c = duel(CINEMA, 'conductor', 7)
  step(c.g, 1.38)
  assert.equal(c.z.calls, 1)
  assert.ok(c.g.enemies.some((z) => z.kind === 'cinder'))
  assert.ok(c.g.enemies.some((z) => z.kind === 'shade'))
})
