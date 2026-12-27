import assert from 'node:assert/strict'
import test from 'node:test'
import { CINEMA, MOTEL } from '../src/arena'
import { Game, idle, head } from '../src/game'
import { dist } from '../src/math'
import { floorAt, jumpPads, ladders, roof, world } from '../src/motel'
import { WEST } from '../src/west'

const dt = 1 / 90
function steps(g: Game, n: number, input = idle()) {
  for (let i = 0; i < n; i++) g.tick(dt, input)
}
function quiet() {
  const g = new Game(1, undefined, 47)
  g.enemies = []
  g.phase = 'cleared'
  return g
}

test('All 21 guest doors shut, block shots, open from either side and reclose independently', () => {
  const g = quiet()
  const other = quiet()
  assert.equal(g.panels.length, 21)
  for (const door of g.panels) {
    const position = (v: number) => ({ ...world(door.w, door.u, v), y: door.bottom })
    const outside = position(-1.94),
      inside = position(3.3)
    const blocked = () => !g.arena.clear(outside, inside, 0, 1.5)
    assert.ok(blocked())
    Object.assign(g.player, outside, { yaw: door.w.east ? -Math.PI / 2 : 0, vx: 0, vz: 0 })
    steps(g, 70, { ...idle(), forward: 1, sprint: true })
    assert.ok(!blocked())
    assert.equal(g.panels.filter((d) => d.offset > 0).length, 1)
    assert.ok(!other.arena.clear(outside, inside, 0, 1.5))
    steps(g, 114)
    assert.ok(dist(g.player, inside) < 0.4, JSON.stringify(g.player))
    assert.ok(blocked())
    steps(g, 105, { ...idle(), forward: -1 })
    assert.ok(!blocked())
    steps(g, 105)
    assert.ok(dist(g.player, outside) < 0.4, JSON.stringify({ p: g.player, outside }))
    assert.equal(door.offset, 0)
    assert.ok(blocked())
  }
  assert.ok(g.events.some((e) => e.type === 'sound' && e.name === 'door'))
})

test('A shut panel stops actual fire, then a pursuing zombie opens it and enters', () => {
  const g = new Game(1, undefined, 29)
  const d = g.panels[0]
  const z = g.enemies[0]
  g.enemies = [z]
  Object.assign(g.player, world(d.w, d.u, 3), { yaw: Math.PI, pitch: 0 })
  Object.assign(z, world(d.w, d.u, -2), { speed: 2.9, cd: 0 })
  g.tick(dt, { ...idle(), fire: true })
  assert.equal(z.hp, z.max)
  assert.ok(!g.arena.visible(g.eye, head(z)))
  steps(g, 55)
  assert.ok(d.offset > 1 && g.arena.visible(g.eye, head(z)))
  steps(g, 95)
  assert.ok(z.z < -19 && dist(g.player, z) < 1.6)
})

test('Walking past an upstairs room keeps it shut until the player turns in', () => {
  const g = quiet()
  const door = g.panels.find((d) => d.bottom > 0 && d.x > -18)!
  Object.assign(g.player, world(door.w, door.u - 1.75, -1.25), { y: door.bottom })
  steps(g, 33, { ...idle(), strafe: 1 })
  steps(g, 24)
  assert.ok(Math.abs(g.player.x - door.x) < 0.1)
  assert.equal(door.offset, 0)
  steps(g, 14, { ...idle(), forward: 1 })
  assert.ok(door.offset > 1.5)
})

test('A ground dash cannot tunnel through a wall or the edge of either map', () => {
  for (const arena of [MOTEL, CINEMA]) {
    const p = { x: WEST.edge + 0.34, y: 0, z: -7 }
    arena.slide(p, -1.8, 0, 0.34)
    assert.ok(p.x >= WEST.edge + 0.34)
  }
  const g = quiet()
  const d = g.panels[0]
  Object.assign(g.player, world(d.w, d.u, -2))
  g.tick(1 / 60, { ...idle(), dash: true, forward: 1 })
  steps(g, 20)
  assert.ok(g.player.z < -20.5)
})

test('Both ladders carry the player between the courtyard and a walkable rooftop', () => {
  for (const { top, bottom } of ladders) {
    const g = quiet()
    Object.assign(g.player, bottom)
    for (const [action, target] of [
      ['up', top],
      ['down', bottom],
    ] as const) {
      assert.equal(g.route?.action, action)
      g.tick(dt, { ...idle(), interact: true })
      steps(g, 80, { ...idle(), dash: true, strafe: 1 })
      assert.ok(g.player.y > 2 && g.player.y < 5)
      steps(g, 90)
      assert.equal(g.trip, undefined)
      assert.equal(g.player.y, target.y)
      assert.equal(dist(g.player, target), 0)
      assert.ok(g.arena.free(g.player, 0.34))
      assert.equal(g.player.dashCD, 0)
    }
  }
})

test('Jump both ways over a real roof gap, with no reliance on dash cooldown', () => {
  const g = quiet()
  Object.assign(g.player, jumpPads[0], { dashCD: 2 })
  assert.ok(Number.isNaN(floorAt({ x: 21.75, z: -17.75 }, 2)))
  for (const target of [jumpPads[1], jumpPads[0]]) {
    assert.equal(g.route?.action, 'jump')
    g.tick(dt, { ...idle(), dash: true })
    steps(g, 36)
    assert.ok(Math.abs(g.player.z + 17.75) < 0.03 && g.player.y > roof + 1.5)
    assert.equal(g.route, undefined)
    steps(g, 40)
    assert.equal(g.player.y, roof)
    assert.equal(dist(g.player, target), 0)
    assert.ok(g.arena.free(g.player, 0.34))
  }
  const g2 = new Game(1, undefined, 47, CINEMA)
  assert.equal(g2.panels.length, 0)
  assert.equal(g2.route, undefined)
})

test('The whole crossing is reachable on foot from spawn via the north ladder', () => {
  const g = quiet()
  const p = g.player
  function walk(x: number, z: number) {
    const goal = { x, z }
    for (let i = 0; i < 700 && dist(p, goal) > 0.05; i++) {
      p.yaw = Math.atan2(p.x - x, p.z - z)
      g.tick(dt, { ...idle(), forward: Math.min(1, dist(p, goal) * 1.8) })
    }
    assert.ok(dist(p, goal) < 0.06, JSON.stringify({ p, goal }))
  }
  function take(action: 'up' | 'jump' | 'down') {
    assert.equal(g.route?.action, action)
    g.tick(dt, { ...idle(), dash: action === 'jump', interact: action !== 'jump' })
    steps(g, 168)
    assert.equal(g.trip, undefined)
  }
  walk(0, ladders[0].bottom.z)
  walk(ladders[0].bottom.x, ladders[0].bottom.z)
  take('up')
  walk(17, ladders[0].top.z)
  walk(17, jumpPads[0].z)
  walk(jumpPads[0].x, jumpPads[0].z)
  take('jump')
  walk(ladders[1].top.x, ladders[1].top.z)
  take('down')
  walk(18, ladders[1].bottom.z)
  assert.equal(p.y, 0)
})
