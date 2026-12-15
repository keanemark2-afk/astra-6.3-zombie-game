import test from 'node:test'
import assert from 'node:assert/strict'
import { ARENAS } from '../src/arena'
import { Game, idle } from '../src/game'
import { dist } from '../src/math'
import { startingCredits } from '../src/shop'
import { VAULT, WEST } from '../src/west'

for (const arena of ARENAS) {
  test(
    arena.name + ' west building can be crossed from all four sides and blocks shots through its walls',
    () => {
      for (const [dx, dz] of [
        [8, 0],
        [-8, 0],
        [0, 10],
        [0, -10],
      ]) {
        const p = { x: VAULT.x + dx, z: VAULT.z + dz }
        assert.ok(arena.free(p, 0.54))
        arena.slide(p, -dx, -dz, 0.34)
        assert.ok(dist(p, VAULT) < 0.001)
      }
      assert.ok(!arena.clear({ x: WEST.entry, z: 5 }, { x: WEST.x, z: 5 }, 0, 1.56))
      assert.ok(!arena.visible({ x: WEST.x, z: 0, y: 6 }, { x: WEST.x, z: 0, y: 1.56 }))
      assert.ok(arena.clear({ x: WEST.entry, z: 0 }, VAULT, 0, 1.56))
      for (const d of arena.doors) assert.ok(arena.free(d, 0.53))
    },
  )

  test(arena.name + ' vault requires a continuous hold in combat and pays once per wave', () => {
    const g = new Game(1, undefined, 101, arena)
    const advance = (n: number) => {
      for (let i = 0; i < n; i++) g.tick(1 / 90, idle())
    }
    g.player.x = VAULT.x
    g.player.z = VAULT.z
    advance(120)
    assert.ok(g.vaultTime > 1 && g.earned === 0)
    g.player.z = VAULT.radius + 0.1
    advance(1)
    assert.equal(g.vaultTime, 0)
    g.player.z = VAULT.z
    advance(VAULT.seconds * 90 - 1)
    assert.equal(g.earned, 0)
    advance(1)
    assert.equal(g.earned, VAULT.credits)
    assert.equal(g.shop.credits, startingCredits + VAULT.credits)
    advance(400)
    assert.equal(g.earned, VAULT.credits)
    assert.ok(!g.vaultActive)
    g.phase = 'cleared'
    g.finishBreak()
    g.choose(0)
    assert.equal(g.vaultTime, 0)
    assert.ok(g.vaultActive)
    assert.ok(g.enemies.every((z) => dist(z, g.player) > 7 && dist(z, g.player) < 34))
    g.phase = 'cleared'
    g.enemies = []
    advance(400)
    assert.equal(g.earned, VAULT.credits)
  })
}
