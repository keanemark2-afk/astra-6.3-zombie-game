import assert from 'node:assert/strict'
import test from 'node:test'
import { Flow, MOTEL } from '../src/arena'
import { Game, head, idle } from '../src/game'
import { dist, type Vec } from '../src/math'
import { wings, world, rooms, storey, lane } from '../src/motel'

for (const wing of wings) {
  const name = wing.east ? 'East' : 'North'
  const point = (u: number, v: number, y = 0) => ({ ...world(wing, u, v), y })
  const a = wing.stair
  const landing = point(a, 6.2, storey)
  const terrace = point(a + lane, -1.2, storey * 2)
  const court = point(a - lane, -1.2)
  function walk(p: Vec, goal: Vec) {
    const n = Math.ceil(dist(p, goal) / 0.09)
    const dx = (goal.x - p.x) / n,
      dz = (goal.z - p.z) / n
    for (let i = 0; i < n; i++) MOTEL.slide(p, dx, dz, 0.34)
    assert.ok(dist(p, goal) < 0.01 && Math.abs(p.y - goal.y) < 0.01, JSON.stringify({ p, goal }))
  }
  test(name + ' wing. Walk both flights, return to the courtyard and enter every room', () => {
    const p = { ...court }
    walk(p, point(a - lane, 6.2, storey))
    walk(p, landing)
    walk(p, point(a + lane, 6.2, storey))
    walk(p, terrace)
    walk(p, point(a + lane, 6.2, storey))
    walk(p, landing)
    walk(p, point(a, -1.2, storey))
    for (const level of [1, 0]) {
      const y = level * storey
      for (const { door } of rooms(wing)) {
        walk(p, point(door, -1.2, y))
        walk(p, point(door, 3.5, y))
        walk(p, point(door, -1.2, y))
      }
      if (level) {
        walk(p, point(a, -1.2, y))
        walk(p, landing)
        walk(p, point(a - lane, 6.2, y))
        walk(p, court)
      }
    }
  })
  test(name + ' wing. Hordes can follow players through rooms and onto the roof, then descend', () => {
    for (const [radius, margin] of [
      [0.335, 0.405],
      [0.528, 0.57],
    ]) {
      const flow = new Flow(margin, MOTEL)
      const p = { x: 1, y: 0, z: 8 }
      const follow = (b: Vec) => {
        flow.update(b)
        for (let i = 0; i < 1700 && Math.hypot(dist(p, b), p.y - b.y) > 1.05; i++) {
          const t = flow.target(p, b)
          const k = 0.075 / (dist(t, p) || 1)
          MOTEL.slide(p, (t.x - p.x) * k, (t.z - p.z) * k, radius)
        }
        assert.ok(Math.hypot(dist(p, b), p.y - b.y) < 1.1, JSON.stringify({ radius, p, b }))
      }
      for (const { door } of rooms(wing)) {
        follow(point(door, 4, storey))
        follow(point(door, 2, 2 * storey))
        follow(point(door, 4))
      }
      follow(terrace)
      follow(court)
    }
  })
  test(name + ' wing. Walls, ceilings and parapets stop movement and attacks on the wrong floor', () => {
    const room = rooms(wing)[0],
      g = new Game(1, 1, 101)
    const downstairs = point(room.door, 3)
    const upstairs = point(room.door, 3, storey)
    assert.equal(MOTEL.clear(downstairs, upstairs, 0, 1.35), false)
    assert.equal(MOTEL.clear(point(room.x + 1, -1), point(room.x + 1, 1), 0, 1.35), false)
    const z = g.enemies[0]
    Object.assign(z, downstairs, { speed: 0, cd: 0 })
    g.enemies = [z]
    Object.assign(g.player, upstairs)
    Object.assign(g.drops[0], downstairs)
    g.player.hp = 42
    for (let i = 0; i < 80; i++) g.tick(1 / 90, idle())
    assert.equal(g.player.hp, 42)
    assert.equal(g.drops.length, 2)
    assert.ok(!MOTEL.visible(g.eye, head(z)))
    Object.assign(z, point(room.door, 6, storey))
    assert.ok(MOTEL.visible(g.eye, head(z)))
    g.player.yaw = wing.east ? -Math.PI / 2 : 0
    g.tick(1 / 90, { ...idle(), fire: true })
    assert.ok(z.hp < z.max)
    const roof = { ...terrace },
      outside = point(a + lane, -3)
    for (let i = 0; i < 30; i++)
      MOTEL.slide(roof, (outside.x - terrace.x) * 0.1, (outside.z - terrace.z) * 0.1, 0.34)
    assert.ok(roof.y === storey * 2 && dist(roof, outside) > 0.75)
  })
}
