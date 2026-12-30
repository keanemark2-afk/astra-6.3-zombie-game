import { roadInput } from './roadInput.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { ARENAS, Flow, type Layout } from '../src/arena'
import { Career } from '../src/career'
import {
  Challenge,
  gateGoal,
  helicopter,
  ladder,
  missions,
  rallyGoal,
  rallyLength,
  rallyMeters,
  route,
} from '../src/challenges'
import { type Make, newTune } from '../src/collection'
import { SOUTH } from '../src/district'
import { WEST } from '../src/west'
import { Game, head, idle } from '../src/game'
import { lane, slope } from '../src/highway'
import { clamp, dist, mod, TAU } from '../src/math'

const dt = 1 / 60
// Complete a run through the normal action interface. No teleports, stat
// changes, hidden perks, injected kills or changes to the enemy director.
function fight(layout: Layout, id: 'arsenal' | 'boss' | 'signal') {
  const g = new Game(1, undefined, 312, layout)
  g.startChallenge(id)
  const m = g.challenge!,
    p = g.player
  const flow = new Flow(0.405, layout, g.cars)
  const used = new Set<number>(),
    bosses = new Set<string>()
  let swaps = 0
  for (let frame = 0; frame < 200 / dt && g.phase === 'fight'; frame++) {
    const cmd = idle()
    const target = g.enemies
      .filter((z) => z.hp > 0 && g.arena.clear(p, z, 0, 1.35))
      .sort((a, b) => dist(a, p) - dist(b, p))[0]
    if (m.boss) bosses.add(m.boss.kind)
    if (target) {
      const h = head(target),
        d = dist(h, p)
      const yaw = Math.atan2(p.x - h.x, p.z - h.z)
      const pitch = Math.atan2(h.y - g.eye.y - (id === 'boss' ? 0.18 : 0.013), d)
      const dx = mod(p.yaw - yaw + Math.PI, TAU) - Math.PI
      g.look(clamp(dx, -0.12, 0.12), clamp(p.pitch - pitch, -0.085, 0.085))
      cmd.fire = Math.abs(dx) < 0.066
      if (d < 5) cmd.forward = -1
      if (d < 7) cmd.strafe = 1
      if (d < 2.6 && !p.dashCD) cmd.dash = true
    } else cmd.reload = g.ammo.rounds < g.gun.capacity * 0.45
    if (m.signal) {
      const site = m.signal
      flow.update(site)
      const step = flow.target(p, site)
      const dx = step.x - p.x,
        dz = step.z - p.z,
        len = Math.hypot(dx, dz) || 1
      const stay = dist(site, p) < 1.7
      cmd.forward = stay ? 0 : (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / len
      cmd.strafe = stay ? 0 : (Math.cos(p.yaw) * dx - Math.sin(p.yaw) * dz) / len
      cmd.sprint = !stay
      cmd.dash = false
    }
    if (id === 'arsenal') {
      assert.equal(g.slot, m.weapon)
      used.add(g.slot)
    }
    const stage = m.stage
    g.tick(dt, cmd)
    if (stage !== m.stage) {
      assert.equal(m.stage, stage + 1)
      swaps++
    }
    g.events.length = 0
  }
  assert.equal(g.phase, 'won', layout.theme + ' ' + id + ' ' + m.description + ' ' + m.reason)
  assert.ok(g.score >= 2000 && m.seconds > 0)
  if (id === 'arsenal') {
    assert.deepEqual([...used], ladder)
    assert.equal(swaps, 12)
    assert.ok(g.kills >= 24)
    assert.ok(m.extra > 0)
    assert.equal(m.extra, 2 * g.headshots)
  } else if (id === 'boss') {
    assert.deepEqual([...bosses], m.chiefs)
    assert.equal(swaps, 3)
    assert.ok(g.perks.includes('haste'))
  } else {
    assert.equal(swaps, 4)
    assert.ok(g.time - m.inbound >= 5.54 + 3 - dt)
    assert.ok(m.inside)
  }
}

for (const layout of ARENAS) {
  for (const id of ['arsenal', 'signal', 'boss'] as const)
    test(layout.theme + ' / ' + id + ' can be finished using movement and gun controls', () =>
      fight(layout, id),
    )
}

test('The rescue flight clears the circuit towers, light posts and south fence on approach', () => {
  for (const cinema of [false, true]) {
    const pad = route(cinema)[3]
    for (let i = 0; i <= 360; i++) {
      const pos = helicopter(76 + i * dt, i / 360)
      const x = pad.x + pos.x,
        z = pad.z + pos.z
      // The rotor extends 6.5 m either side of the cabin. The tower line
      // ends at z = 74, with lights along the west edge of the stands.
      if (z < 81) assert.ok(x - 6.5 > WEST.edge)
      if (Math.abs(z - SOUTH) < 3.2) assert.ok(pos.y - 1.35 > 4.74)
      if (i === 360) assert.ok(Math.hypot(pos.x, pos.z) < 2.7 && pos.y > 4)
    }
  }
})

function road(layout: Layout, make: Make, setup: number, steer: boolean) {
  const g = new Game(1, undefined, 312, layout)
  g.startChallenge('rally', { make, tune: { ...newTune(), setup } })
  const car = g.vehicle!,
    m = g.challenge!
  for (let i = 0; i < 90; i++) g.tick(dt, { ...idle(), interact: true, brake: true })
  assert.equal(m.seconds, 90)
  assert.equal(g.time, 0)
  assert.equal(g.vehicle, car)
  let shots = 0
  for (let i = 0; i < 140 / dt && g.phase === 'fight'; i++) {
    const gate = m.gates.find((gate) => !gate.collected && gate.x < car.x)
    const offset = gate ? (gate.z - lane(gate.x)) * clamp(1.9 - (car.x - gate.x) / 59, 0, 1) : 0
    const strafe = steer ? roadInput(car, { lane, slope }, offset) : 0
    const prev = m.gateCount
    g.tick(dt, { ...idle(), forward: 1, strafe, boost: true, interact: i % 60 === 0 })
    if (prev !== m.gateCount) {
      assert.equal(car.damage.condition, 100)
      assert.equal(car.boost, 1)
      assert.equal(car.turret.heat, 0)
    }
    for (const e of g.events) if (e.type === 'shot' && e.mounted) shots++
    g.events.length = 0
  }
  if (!steer) {
    assert.equal(g.phase, 'lost')
    assert.ok(m.gateCount < gateGoal)
    return
  }
  assert.ok(rallyMeters(car) >= rallyLength)
  assert.equal(g.vehicle, car)
  assert.equal(shots > 0, setup === 3)
  assert.ok(m.rams > 0 && g.kills >= rallyGoal)
  assert.equal(m.extra, 3 * m.gateCount)
  assert.equal(g.phase, 'won')
  assert.equal(m.reason, '')
  assert.equal(m.gateCount, m.gates.length)
}
test('Roadkill Rally requires steering and lets an armed hauler or an unarmed coupe win', () => {
  road(ARENAS[0], 'marauder', 3, true)
  road(ARENAS[1], 'rx7', 0, true)
  road(ARENAS[0], 'marauder', 3, false)
})
test('Last Signal checkpoints a partial hold, pauses in a car and waits for the helicopter', () => {
  const g = new Game(1, undefined, 312)
  g.startChallenge('signal')
  const m = g.challenge!
  Object.assign(g.player, m.signal)
  g.tick(dt, idle())
  const progress = m.progress
  assert.ok(progress > 0)
  g.player.z += 5
  g.tick(dt, idle())
  assert.equal(m.progress, progress)
  Object.assign(g.player, m.signal)
  g.tick(dt, idle())
  assert.ok(m.progress > progress)
  m.stage = 3
  m.inbound = g.time
  m.progress = 0
  Object.assign(g.player, m.signal)
  for (let i = 0; i < 180; i++) g.tick(dt, idle())
  assert.equal(m.progress, 0)
  assert.ok(m.inside && m.arrival(g.time) < 1)
  g.tick(dt, idle())
  m.inbound -= 6
  g.vehicle = g.cars[0]
  m.tick(g, dt, () => g.enemies[0])
  assert.equal(m.progress, 0)
  assert.equal(m.inside, false)
})
test('Arsenal locks other weapons and car use and resolves multi-kills once per weapon', () => {
  const g = new Game()
  g.startChallenge('arsenal')
  const m = g.challenge!
  assert.equal(g.nearbyCar, undefined)
  assert.equal(g.atShop, false)
  g.cycleMelee()
  g.equip(ladder[8])
  assert.equal(g.melee, undefined)
  assert.equal(g.slot, ladder[0])
  for (const z of g.enemies) m.killed(g, z, false, false)
  g.tick(dt, idle())
  assert.equal(m.stage, 1)
  assert.equal(g.slot, ladder[1])
  assert.equal(m.progress, 0)
})
test('A timed-out challenge ends once and leaves no normal wave timer behind', () => {
  for (const spec of missions) {
    const g = new Game(1, undefined, 312)
    g.startChallenge(spec.id)
    const m = g.challenge!
    m.seconds = dt / 2
    g.tick(dt, { ...idle(), forward: 1 })
    assert.equal(g.phase, 'lost')
    assert.equal(m.reason, 'Time expired')
    const score = g.score,
      time = g.time
    g.tick(dt, idle())
    assert.equal(g.score, score)
    assert.equal(g.time, time)
    assert.equal(g.events.filter((e) => e.type === 'sound' && e.name === 'lost').length, 1)
  }
})
test('Each challenge awards its prize just once per location, including after loading records', () => {
  const c = new Career(JSON.stringify({ credits: 77, active: 'car', cars: { car: { paint: 2 } } }))
  let total = 77
  const scores: Record<string, number> = {}
  for (const cinema of [true, false])
    for (const spec of missions) {
      const m = new Challenge(spec.id, cinema)
      assert.equal(c.bestRun(m.key), 0)
      assert.ok(c.finishRun(m, 7000))
      assert.equal(m.bonus, spec.prize)
      assert.equal(c.finishRun(m, 7100), false)
      const better = new Challenge(spec.id, cinema)
      assert.ok(c.finishRun(better, 8000))
      assert.equal(better.bonus, 0)
      total += spec.prize
      scores[m.key] = 8000
    }
  assert.equal(c.credits, total)
  assert.equal(c.jobs, 0)
  assert.deepEqual(c.owned, ['car'])
  const loaded = new Career(JSON.stringify({ credits: total, challenges: { ...scores, bad: 7000 } }))
  assert.equal(loaded.bestRun('bad'), 0)
  const next = new Challenge('rally', false)
  assert.equal(loaded.finishRun(next, 7000), false)
  assert.equal(loaded.bestRun(next.key), 8000)
  assert.equal(loaded.credits, total)
})
