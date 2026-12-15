import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { ARENAS, Z } from '../src/arena'
import { GUNS, isBoss } from '../src/content'
import { SOUTH } from '../src/district'
import { Game, idle } from '../src/game'
import { dist } from '../src/math'
import { storey } from '../src/motel'

const dt = 1 / 90
function next(g: Game) {
  g.phase = 'cleared'
  g.finishBreak()
  g.choose(0)
}
function search(g: Game) {
  g.tick(dt, { ...idle(), interact: true })
}
for (const arena of ARENAS) {
  test(arena.name + ' has four passable shops, real walls and roofs, and a closed south perimeter', () => {
    assert.equal(arena.buildings.length, 4)
    for (const b of arena.buildings) {
      for (const [dx, dz] of [
        [b.w + 1, 0],
        [-b.w - 1, 0],
        [0, b.d + 1],
        [0, -b.d - 1],
      ]) {
        const p = { x: b.x + dx, z: b.z + dz }
        assert.ok(arena.free(p, 0.54))
        arena.slide(p, -dx, -dz, 0.535)
        assert.ok(dist(b, p) < 0.005, b.name)
      }
      const off = b.x + b.w - 0.5
      assert.ok(!arena.clear({ x: off, z: b.z - b.d - 2 }, { x: off, z: b.z - b.d + 1 }, 0, 1.56))
      assert.ok(!arena.visible({ x: b.x, y: b.h + 1, z: b.z }, { x: b.x, y: 1.56, z: b.z }))
    }
    const p = { x: -25, z: SOUTH - 6 }
    arena.slide(p, 0, 45, 0.34)
    assert.ok(Math.abs(p.z - (SOUTH - 0.34)) < 0.001)
    assert.ok(!arena.free({ x: -17, z: SOUTH + 0.1 }, 0.4))
  })
  test(arena.name + ' allows each case to be reached, opened once, and restocked after the third wave', () => {
    const g = new Game(1, undefined, 313, arena)
    g.phase = 'cleared'
    g.enemies = []
    assert.equal(g.caches.length, arena.multi ? 35 : 29)
    const original = g.caches
    for (const c of original) {
      const ground = (c.level ?? (c.y > storey ? 1 : 0)) * storey
      const spot = { x: c.x + Math.sin(c.yaw) * 1.92, z: c.z + Math.cos(c.yaw) * 1.92, y: ground }
      assert.ok(g.arena.free(spot, 0.34), c.label)
      Object.assign(g.player, spot)
      assert.equal(g.nearbyCase, c, c.label)
      const before = g.shop.credits
      search(g)
      const after = g.shop.credits
      assert.ok(after > before && c.openedAt && !g.nearbyCase)
      search(g)
      assert.equal(g.shop.credits, after)
    }
    next(g)
    next(g)
    assert.ok(g.caches.every((c) => c.openedAt))
    next(g)
    assert.equal(g.wave, 4)
    assert.ok(g.caches.every((c) => c.openedAt === undefined))
    assert.notEqual(g.caches, original)
    const fresh = new Game(1, undefined, 313, arena)
    assert.ok(fresh.caches.every((c) => c.openedAt === undefined))
    assert.equal(fresh.shop.credits, 100)
  })
  test(
    arena.name + ' cases replenish owned reserves, health and armor, with credits for spare supplies',
    () => {
      const g = new Game(1, undefined, 47, arena)
      g.shop.buy(0)
      g.weapons[0].stock = 0
      g.player.hp = 50
      g.phase = 'cleared'
      g.enemies = []
      for (const b of arena.buildings) {
        const boxes = g.caches.filter((c) => c.label === b.name)
        assert.equal(boxes.filter((c) => c.contents === 'ammo').length, 1)
      }
      for (const type of ['ammo', 'armor', 'med', 'credits', 'ammo']) {
        const box = g.caches.find((c) => c.contents === type && c.openedAt === undefined)!
        Object.assign(g.player, { x: box.x, y: 0, z: box.z + 1.92 * Math.cos(box.yaw) })
        const before = g.shop.credits
        if (type === 'ammo' && before > 0) g.weapons[0].stock = GUNS[0].stock
        search(g)
        assert.equal(g.shop.credits - before, box.credits + (type === 'ammo' && before > 0 ? 3 : 0))
        if (type === 'ammo' && !before) assert.equal(g.weapons[0].stock, Math.ceil(GUNS[0].stock / 4))
      }
      assert.equal(g.player.hp, 70)
      assert.equal(g.player.armor, 15)
      assert.equal(g.earned, g.shop.credits)
    },
  )
  test(arena.name + ' cannot search through walls or across floors', () => {
    const g = new Game(1, undefined, 73, arena)
    const box = g.caches[8]
    Object.assign(g.player, { x: box.x, z: box.z + 1.16 })
    assert.equal(g.nearbyCase, undefined)
    Object.assign(g.player, { x: box.x, z: box.z - 1.48, y: storey })
    assert.equal(g.nearbyCase, undefined)
    search(g)
    assert.equal(box.openedAt, undefined)
  })
  test(arena.name + ' introduces new threats before the old final boss', () => {
    const g = new Game(1, undefined, 907, arena)
    Object.assign(g.player, { x: -32, z: 45 })
    assert.ok(g.enemies.every((z) => !isBoss(z.kind)))
    next(g)
    for (let i = 0; i < 280; i++) g.tick(dt, idle())
    assert.ok(g.enemies.some((z) => z.kind === 'skater'))
    next(g)
    assert.equal(g.enemies[0].kind, arena.multi ? 'keeper' : 'headliner')
    assert.ok(g.enemies.some((z) => z.kind === 'medic'))
    assert.ok(g.enemies.every((z) => dist(z, g.player) < 34 && dist(z, g.player) > 7))
    next(g)
    for (let i = 0; i < 135; i++) g.tick(dt, idle())
    assert.ok(g.enemies.some((z) => z.kind === 'shell'))
    next(g)
    next(g)
    assert.equal(g.enemies[0].kind, arena.multi ? 'manager' : 'usher')
  })
}

test('Audacity master contains one distinct clip per item, with headroom and clean boundaries', () => {
  const wave = readFileSync('audio/shots.wav')
  assert.equal(wave.toString('ascii', 0, 4), 'RIFF')
  const rate = wave.readUInt32LE(24)
  assert.equal(rate, 44100)
  assert.equal(wave.readUInt16LE(22), 1)
  assert.equal(wave.readUInt16LE(34), 16)
  const pcm = wave.subarray(wave.indexOf('data') + 8)
  assert.equal(pcm.length, rate * 2 * GUNS.length)
  let service = 0,
    eagle = 0
  const attacks = new Set()
  for (const [i, gun] of GUNS.entries()) {
    const samples = pcm.subarray(i * 2 * rate, (i + 1) * 2 * rate)
    let peak = 0,
      energy = 0
    for (let j = 0; j < rate; j++) {
      const value = Math.abs(samples.readInt16LE(2 * j) / 32768)
      peak = Math.max(peak, value)
      energy += value ** 2
      if (j >= rate - 12) assert.ok(value < 0.002, gun.name)
    }
    assert.ok(peak > 0.35 && peak < 0.99, gun.name)
    attacks.add(samples.subarray(0, 1024).toString('hex'))
    if (gun.id === 'eagle') eagle = energy
    if (gun.id === 'service') service = energy
  }
  assert.equal(attacks.size, GUNS.length)
  assert.ok(eagle > service * 1.5)
})
