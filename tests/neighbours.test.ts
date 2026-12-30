import assert from 'node:assert/strict'
import test from 'node:test'
import { ARENAS, type Layout } from '../src/arena'
import { Game, idle } from '../src/game'
import { dist, TAU } from '../src/math'
import { localPoint, within } from '../src/residences'
import { runningFoot, surfaceAt } from '../src/steps'
import { GUNS, type GunID } from '../src/content'
import { trades, type Person } from '../src/people'
import { Car } from '../src/driving'
import { lane } from '../src/highway'

function roam(layout: Layout) {
  const g = new Game(1, undefined, 52, layout)
  g.startWorld()
  g.enemies = []
  return g
}
function face(g: Game, a: Person) {
  for (let i = 0; i < 24; i++) {
    const yaw = (TAU * i) / 24
    const p = { x: a.x + 1.48 * Math.sin(yaw), z: a.z + 1.48 * Math.cos(yaw) }
    if (!g.arena.free(p, 0.4)) continue
    Object.assign(g.player, p, { yaw, y: 0 })
    if (g.neighbour === a && !g.nearbyCase && !g.nearbyCar && !g.route) return true
  }
  return false
}
for (const map of ARENAS) {
  test(map.name + ' every residence has two walkable portals, indoor acoustics and cover', () => {
    const g = roam(map)
    const plan = g.world!.here.plan
    assert.ok(plan.rooms.length >= 70)
    for (const l of plan.rooms) {
      const p = { ...localPoint(l, 0, -l.d / 2 - 0.85), y: 0 }
      assert.ok(g.arena.free(p, 0.34), l.room.name)
      g.arena.slide(p, 0, l.side * (l.d / 2 + 0.85), 0.34)
      assert.ok(dist(l, p) < 0.001, l.room.name)
      assert.ok(within(l, p))
      assert.equal(surfaceAt(g, p), 'lobby')
      const car = Car.create('car', l.x, l.z, 0)
      assert.ok(g.arena.contact(car, [], plan))
      const at = { ...p, y: 1.5 }
      assert.ok(g.arena.visible(at, { ...localPoint(l, 0, l.d / 2 + 0.46), y: 1.5 }))
      assert.ok(!g.arena.visible(at, { ...localPoint(l, l.w, 0), y: 1.5 }))
      for (const item of l.room.pieces) {
        assert.ok(item.kind)
        if (!item.bottom) assert.ok(!g.arena.free(localPoint(l, item.x, item.z), 0.28))
      }
      g.arena.slide(p, 0, l.side * (l.d / 2 + 0.85), 0.34)
      assert.ok(dist(localPoint(l, 0, l.d / 2 + 0.85), p) < 0.001, l.room.name)
    }
    for (const z of [5, 15]) {
      const p = { x: -66, z: 10 }
      g.arena.slide(p, 0, z - 10, 0.34)
      assert.ok(Math.abs(p.z - z) < 0.001)
    }
    if (!map.multi)
      for (const [x, z] of [
        [0, 21.73],
        [13.68, 1.61],
      ]) {
        const p = { x, z: z + 3 }
        g.arena.slide(p, 0, -3, 0.34)
        assert.ok(Math.abs(p.z - z) < 0.001)
      }
  })
  test(map.name + ' local residents wander, avoid solid walls and exchange supplies only once', () => {
    const g = roam(map),
      n = g.world!.here.neighbours
    assert.ok(n.people.length > 75 && n.people.length < 200)
    assert.equal(new Set(n.people.map((a) => a.job)).size, Object.keys(trades).length)
    assert.ok(n.people.every((a) => g.arena.free(a, 0.31)))
    for (let i = 0; i < 420; i++) n.tick(g, 1 / 90)
    assert.ok(n.active.filter((a) => dist(a, a.home) > 1).length > n.active.length * 0.25)
    assert.ok(n.active.every((a) => g.arena.free(a, 0.235)))
    const giver = n.active.find(
      (a) => ['vest', 'coat', 'coveralls', 'rescue'].includes(trades[a.job][0]) && face(g, a),
    )
    assert.ok(giver)
    g.tick(1 / 90, { ...idle(), interact: true })
    const first = n.speech
    assert.equal(first?.person, giver)
    assert.equal(g.player.armor, 12)
    g.tick(1 / 90, { ...idle(), interact: true })
    assert.notEqual(n.speech?.line, first?.line)
    assert.equal(g.player.armor, 12)
    for (const a of n.people.filter((a) => a.weapon)) {
      Object.assign(g.player, a.home)
      n.tick(g, 1 / 90)
      assert.ok(face(g, a))
      g.tick(1 / 90, { ...idle(), interact: true })
      assert.equal(g.gun.id, a.weapon)
      assert.ok(a.helped)
      assert.ok(g.shop.owns(g.slot))
    }
    const l = g.world!.here.plan.rooms[0]
    const a = n.people.find((a) => a.weapon)!
    Object.assign(a, localPoint(l, 2.26, -l.d / 2 + 0.8))
    Object.assign(g.player, localPoint(l, 2.26, -l.d / 2 - 0.8), { yaw: l.side === 1 ? Math.PI : 0 })
    n.tick(g, 1 / 90)
    assert.notEqual(g.neighbour, a)
  })
}
test('a sprint builds speed, plants alternate feet, leans into a turn and brakes without skating', () => {
  const g = roam(ARENAS[0])
  Object.assign(g.player, { x: -144, z: lane(-144), yaw: Math.PI / 2 })
  const p = g.player,
    cmd = { ...idle(), forward: 1, sprint: true }
  g.tick(1 / 90, cmd)
  assert.ok(-p.vx < 1.4)
  for (let i = 0; i < 90; i++) g.tick(1 / 90, cmd)
  assert.ok(-p.vx > 7 && p.run > 0.95)
  const foot = (time: number, side: number) => runningFoot((time - 0.5) * Math.PI, side, 1, 1, 0)
  assert.ok(foot(0, 1).forward > 0.31)
  assert.ok(foot(0.4, 1).forward < -0.4)
  assert.ok(foot(0.15, 1).height < 0.15 && foot(0.15, -1).height > 0.41)
  for (let i = 0; i < 15; i++) g.tick(1 / 90, { ...cmd, strafe: 1 })
  assert.ok(p.bank > 0.17 && p.vx < 0 && p.vz < 0)
  const at = { ...p }
  for (let i = 0; i < 60; i++) g.tick(1 / 90, idle())
  assert.ok(dist(p, at) < 0.41 && p.move === 0 && p.run < 0.01)
})
test('new firearms have distinct bursts, pellets, shield recovery and multi-target damage', () => {
  const g = new Game(1, undefined, 387)
  const shoot = (id: GunID) => {
    const slot = GUNS.findIndex((gun) => gun.id === id)
    g.shop.grant(slot)
    g.equip(slot)
    g.swapLeft = 0
    g.events = []
    g.tick(1 / 90, { ...idle(), fire: true })
  }
  g.queue = []
  const z = g.enemies[0],
    other = g.enemies[1]
  g.enemies = [z, other]
  Object.assign(g.player, { x: 0, y: 0, z: 8, yaw: 0, pitch: -0.103 })
  for (const [i, target] of g.enemies.entries())
    Object.assign(target, { x: 0, y: 0, z: 4 - i * 2, hp: 3000, max: 3000, speed: 0 })
  shoot('swift')
  for (let i = 0; i < 9; i++) g.tick(1 / 90, idle())
  assert.equal(g.ammo.rounds, 18)
  assert.equal(g.events.filter((e) => e.type === 'shot').length, 2)
  shoot('glacier')
  assert.equal(g.events.filter((e) => e.type === 'ray').length, 3)
  assert.ok(z.ice > 1)
  z.hp = other.hp = 3000
  shoot('lance')
  assert.ok(z.hp < 3000 && other.hp < z.hp)
  z.hp = 1
  shoot('halo')
  assert.equal(g.player.armor, 4)
})
