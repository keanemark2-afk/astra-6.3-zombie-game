import assert from 'node:assert/strict'
import test from 'node:test'
import { ARENAS, MOTEL } from '../src/arena'
import { Decoy, lureCooldown, lureDuration, pingInterval } from '../src/decoy'
import { Game, idle } from '../src/game'
import { Career } from '../src/career'
import { storey } from '../src/motel'
import { tunnelZ } from '../src/heights'
import { dist } from '../src/math'
import { divide, opposite } from '../src/county'

const dt = 1 / 90
for (const arena of ARENAS) {
  test(arena.name + ' decoy arcs, bounces once, settles on its floor and pulses for six seconds', () => {
    for (const level of [0, -storey]) {
      const start = level ? { x: -33, y: level + 1.6, z: tunnelZ } : { x: 0, y: 1.6, z: 9.5 }
      const d = new Decoy(start, level ? { x: 1, y: 0, z: 0 } : { x: 0, y: 0, z: -1 })
      let bounces = 0,
        peak = -Infinity,
        first = 0
      const pings: number[] = []
      for (let i = 0; i < 9 / dt && d.time > 0; i++) {
        const signal = d.step(arena, dt)
        if (signal === 'bounce') bounces++
        if (signal === 'ping') {
          if (!first) first = i
          pings.push(i)
          assert.ok(d.attracting)
        }
        if (!d.land) assert.equal(d.attracting, undefined)
        peak = Math.max(d.center.y, peak)
      }
      assert.ok(peak > start.y && first * dt > 0.5 && first * dt < 1.3)
      assert.equal(bounces, 1)
      assert.ok(d.land && Math.abs(d.land.y - level) < 1e-6)
      assert.ok(dist(start, d.land) > 7 && dist(start, d.land) < 10)
      assert.equal(pings.length, lureDuration / pingInterval)
      for (let i = 1; i < pings.length; i++)
        assert.ok(Math.abs((pings[i] - pings[i - 1]) * dt - pingInterval) <= dt)
      assert.equal(d.time, 0)
      assert.equal(d.attracting, undefined)
    }
  })
}

test('A ricochet reverses horizontal travel before a wall. A thrown can follows the county transform', () => {
  const d = new Decoy({ x: 0, y: 1.6, z: 16 }, { x: 0, y: 0, z: 1 })
  let before = 0
  for (let i = 0; i < 135 && !d.land; i++) if (d.step(MOTEL, dt) === 'bounce') before = d.center.z
  assert.ok(before > 18 && before < 19 && d.land && d.land.z < before)
  const p = new Decoy({ x: divide + 2, y: 1.7, z: 10 }, { x: -1, y: 0, z: 0 })
  const q = new Decoy({ x: divide + 2, y: 1.7, z: 10 }, { x: -1, y: 0, z: 0 })
  for (let i = 0; i < 145; i++) {
    if (i === 16) q.cross()
    p.step(MOTEL, dt)
    q.step(MOTEL, dt)
  }
  assert.ok(p.land && q.land && dist(q.land, opposite(p.land)) < 1e-6)
  q.cross()
  assert.ok(dist(p.land, q.land) < 1e-6)
})

test('The diversion has a limited radius and requires a clear approach on the same floor', () => {
  const g = new Game(1, undefined, 312),
    z = g.enemies[0]
  const d = new Decoy(g.eye, g.direction)
  d.land = { x: 0, z: 0, y: 0 }
  const target = () => d.target(g.arena, z, 6, 0.35)
  Object.assign(z, { kind: 'drifter', x: 0, y: 0, z: 3 })
  assert.equal(target(), d.land)
  assert.equal(d.target(g.arena, z, 1.5, 0.35), undefined)
  z.kind = 'manager'
  assert.equal(target(), undefined)
  z.kind = 'drifter'
  z.y = storey
  assert.equal(target(), undefined)
  Object.assign(z, { x: 0, z: -16.1, y: 0 })
  assert.equal(target(), undefined)
  Object.assign(z, { x: -5.4, z: -8.5 })
  d.land = { x: z.x, y: 0, z: -4 }
  assert.equal(target(), undefined) // sign column
})

test('A walker goes to the decoy, looks down, then resumes the hunt. Spamming does not reset the timer', () => {
  const g = new Game(1, undefined, 312)
  const z = g.enemies[0]
  Object.assign(z, { x: 0, z: 4, y: 0, kind: 'drifter', speed: 1.8, cd: 0 })
  g.enemies = [z]
  g['queue'] = []
  g.tick(dt, { ...idle(), horn: true })
  const d = g.decoy!
  assert.ok(d)
  assert.equal(g.decoyReady, g.time + lureCooldown)
  for (let i = 0; i < 4 / dt; i++) g.tick(dt, { ...idle(), horn: i === 100 })
  assert.equal(g.decoy, d)
  assert.ok(d.land && dist(z, d.land) < 1.45 && z.nod > 0.5)
  const near = z.z
  for (let i = 0; i < 5 / dt; i++) g.tick(dt, idle())
  assert.equal(g.decoy, undefined)
  assert.ok(z.z > near + 2 && z.nod < 0.25)
  g.tick(dt, { ...idle(), horn: true })
  assert.equal(g.decoy, undefined)
  z.speed = 0
  for (let i = 0; i < 14 / dt; i++) g.tick(dt, idle())
  g.tick(dt, { ...idle(), horn: true })
  assert.ok(g.decoy && g.decoy !== d)
})
test('The shared button honors game modes, sounds the car horn and never throws on dismount', () => {
  const g = new Game(1, undefined, 312)
  g.startWorld(new Career())
  assert.equal(g.canDecoy, true)
  g.tick(dt, { ...idle(), interact: true })
  assert.ok(g.vehicle && !g.canDecoy)
  g.events.length = 0
  g.tick(dt, { ...idle(), horn: true })
  assert.ok(g.events.some((e) => e.type === 'sound' && e.name === 'horn'))
  g.tick(dt, { ...idle(), interact: true, horn: true })
  assert.ok(!g.vehicle)
  assert.equal(g.decoy, undefined)
  for (const id of ['arsenal', 'boss', 'signal', 'rally'] as const) {
    const m = new Game(1, undefined, 312)
    m.startChallenge(id)
    m.tick(dt, { ...idle(), horn: true, forward: 1 })
    assert.equal(!!m.decoy, id === 'signal' || id === 'boss')
  }
})
