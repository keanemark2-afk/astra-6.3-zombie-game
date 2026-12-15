import test from 'node:test'
import assert from 'node:assert/strict'
import { ARENAS, Flow } from '../src/arena'
import { Game, idle } from '../src/game'
import { dist } from '../src/math'
import { payout, top, tunnelZ, skyRoute } from '../src/heights'
import { storey } from '../src/motel'
const dt = 1 / 90
const tick = (g: Game, n: number) => {
  for (let i = 0; i < n; i++) g.tick(dt, idle())
}
for (const arena of ARENAS) {
  test(arena.name + ' stairs run from the service tunnel to all floors and back', () => {
    for (const b of arena.blocks) {
      const p = { x: b.x - 1.75, z: b.z + 4.75, y: -storey }
      for (let i = 0; i < 8; i++) {
        const l = i < 4 ? i : 7 - i
        arena.slide(p, b.x - (l % 2 ? 4.25 : 1.75) - p.x, 0, 0.34)
        arena.slide(p, 0, (i % 2 ? 1 : -1) * 9.5, 0.34)
        assert.ok(Math.abs(p.y - (i < 4 ? i : 6 - i) * storey) < 0.001, JSON.stringify({ b: b.name, p, i }))
      }
      for (let level = -1; level < 3; level++) {
        const a = { x: b.x + 2, z: b.z, y: level * storey + 1.5 }
        assert.equal(arena.visible(a, { ...a, y: a.y + storey }), false)
      }
    }
    const p = { x: -33, z: tunnelZ, y: -storey }
    arena.slide(p, 48, 0, 0.34)
    assert.ok(Math.abs(p.x - 15) < 0.001 && p.y === -storey)
  })
  test(arena.name + ' each B1 switch unlocks its own roof signal and pays once per run', () => {
    const g = new Game(1, undefined, 81, arena)
    for (const b of arena.blocks) {
      const use = (y: number) => {
        Object.assign(g.player, { x: b.station.x, z: b.station.z - 1.68, y })
        g.tick(dt, { ...idle(), interact: true })
      }
      const before = g.shop.credits
      use(top)
      assert.equal(g.relays[b.i], 0)
      use(-storey)
      assert.equal(g.relays[b.i], 1)
      assert.equal(g.shop.credits, before)
      use(top)
      use(top)
      use(-storey)
      assert.equal(g.relays[b.i], 2)
      assert.equal(g.shop.credits, before + payout)
    }
    assert.equal(g.earned, payout * 4)
    assert.ok(new Game(1, undefined, 81, arena).relays.every((s) => s === 0))
  })
  test(arena.name + ' every pad and ladder is bidirectional with clear landings', () => {
    const g = new Game(1, undefined, 81, arena)
    g.phase = 'cleared'
    g.enemies = []
    const routes = arena.sky.pads.map(({ from, to }) => ({ from, to }))
    for (const { base, landing } of arena.sky.decks)
      routes.push({ from: base, to: landing }, { from: landing, to: base })
    for (const { from, to } of routes) {
      assert.ok(g.arena.free(from, 0.34), JSON.stringify(from))
      assert.deepEqual(skyRoute(arena.sky, from)?.to, to)
      Object.assign(g.player, from)
      g.tick(dt, { ...idle(), dash: true })
      assert.ok(g.trip)
      tick(g, 240)
      assert.equal(g.trip, undefined)
      assert.ok(
        dist(g.player, to) < 0.01 && Math.abs(g.player.y - to.y) < 0.01,
        JSON.stringify({ from, to, p: g.player }),
      )
    }
  })
  test(arena.name + ' horde can follow players through basement, roof stairs and ladders', () => {
    const b = arena.blocks[1]
    const goals = [
      { x: b.x + 3, y: -storey, z: b.z },
      { x: b.x + 3, y: top, z: b.z },
      ...arena.sky.decks.map((d) => d.landing),
    ]
    const flow = new Flow(0.57, arena)
    for (const goal of goals) {
      const p = { x: 0, z: 10, y: 0 }
      flow.update(goal)
      for (let i = 0; i < 2400 && Math.hypot(dist(p, goal), p.y - goal.y) > 1; i++) {
        const aim = flow.target(p, goal),
          v = 0.08 / (dist(p, aim) || 1)
        if (aim.climb) {
          Object.assign(p, aim.climb.to)
          continue
        }
        arena.slide(p, (aim.x - p.x) * v, (aim.z - p.z) * v, 0.528)
      }
      assert.ok(Math.hypot(dist(p, goal), p.y - goal.y) < 1.05, JSON.stringify({ p, goal }))
    }
  })
  test(arena.name + ' timed breaks grant one perk at 15 s with or without a draft', () => {
    for (const draft of [false, true]) {
      const g = new Game(1, undefined, 77, arena)
      Object.assign(g, { enemies: [], queue: [] })
      tick(g, 1)
      assert.equal(g.breakLeft, 15)
      tick(g, 450)
      if (draft) g.finishBreak()
      const expected = g.choices[0]?.id
      tick(g, 899)
      assert.equal(g.wave, 1)
      assert.equal(g.perks.length, 0)
      tick(g, 1)
      assert.equal(g.wave, 2)
      assert.equal(g.perks.length, 1)
      if (draft) assert.equal(g.perks[0], expected)
      assert.equal(g.breakLeft, 0)
    }
    const g = new Game()
    Object.assign(g, { wave: 6, enemies: [], queue: [] })
    tick(g, 1500)
    assert.equal(g.phase, 'won')
    assert.equal(g.wave, 6)
  })
}
