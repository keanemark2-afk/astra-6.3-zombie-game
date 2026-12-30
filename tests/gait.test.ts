import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Game, idle } from '../src/game'
import { cadence, footPlant, leg, pelvis, shinLength, thighLength } from '../src/gait'
import { Steps, surfaceAt, type Footfall } from '../src/steps'
import { sampleRate, sounds } from '../src/foleyCues'
import { lane } from '../src/highway'
import { Career } from '../src/career'

test('Foley bank is intact, with unique takes and clean cuts across both paces on four surfaces', () => {
  const wave = readFileSync('audio/footsteps.wav')
  assert.equal(wave.toString('ascii', 0, 4), 'RIFF')
  assert.equal(wave.readUInt16LE(20), 1)
  assert.equal(wave.readUInt16LE(22), 1)
  assert.equal(wave.readUInt32LE(24), sampleRate)
  assert.equal(wave.readUInt16LE(34), 16)
  const data = wave.indexOf('data') + 8
  let frame = 0,
    steps = 0
  for (const [group, clips] of Object.entries(sounds)) {
    const unique = new Set<string>()
    if (group.includes('_')) {
      assert.ok(clips.length >= 6)
      steps += clips.length
    }
    for (const [start, length] of clips) {
      assert.equal(start, frame)
      const take = wave.subarray(data + start * 2, data + (start + length) * 2)
      unique.add(take.subarray(500, 6000).toString('hex'))
      let peak = 0
      for (let i = 0; i < take.length; i += 2) peak = Math.max(peak, Math.abs(take.readInt16LE(i)))
      assert.ok(peak > 1000 && peak < 32767, group + ' ' + peak)
      assert.ok(Math.abs(take.readInt16LE(take.length - 2)) < 100)
      frame += length
    }
    assert.equal(unique.size, clips.length)
  }
  assert.equal(steps, 98)
  assert.equal(data + frame * 2, wave.length)
})

test('Heel strikes alternate at natural walk and sprint intervals independent of frame rate', () => {
  function sequence(rate: number, speed: number, sprint: number) {
    const steps = new Steps()
    const events: Footfall[] = []
    for (let i = 0; i < 10 * rate; i++) {
      const foot = steps.advance(speed / rate, 1 / rate, sprint, 0, 0)
      if (!foot) continue
      assert.notEqual(foot.side, events.at(-1)?.side)
      events.push(foot)
    }
    return events
  }
  const walk = sequence(90, 4.65, 0),
    run = sequence(90, 7.2, 1)
  assert.ok(walk.length >= 21 && walk.length <= 24)
  assert.ok(run.length >= 29 && run.length <= 33)
  assert.ok(run[0].force > walk[0].force)
  for (const hz of [30, 60, 120]) {
    assert.deepEqual(sequence(hz, 4.65, 0), walk)
    assert.deepEqual(sequence(hz, 7.2, 1), run)
  }
  assert.equal(sequence(60, 0, 1).length, 0)
  assert.equal(sequence(60, 0.02, 0).length, 0)
})

test('A sprint into a wall goes quiet and a dash does not retrigger steps', () => {
  const g = new Game(1, undefined, 312)
  g.enemies = []
  g.phase = 'cleared'
  g.clearTime = 20
  const tick = (dash = false) => {
    g.events.length = 0
    g.tick(1 / 90, { ...idle(), forward: -1, sprint: true, dash })
    return g.events.some((e) => e.type === 'foot')
  }
  let madeSound = false
  for (let i = 0; i < 360; i++) if (tick()) madeSound = true
  assert.ok(madeSound)
  for (let i = 0; i < 90; i++) assert.equal(tick(), false)
  assert.equal(g.player.move, 0)
  g.player.z = 8
  for (let i = 0; i < 14; i++) assert.equal(tick(!i), false)
})

test('Wet asphalt, indoor tile, the highway, desert and upper decks use separate cues', () => {
  const g = new Game(1, undefined, 312)
  assert.equal(surfaceAt(g, g.player), 'wet')
  assert.equal(surfaceAt(g, { x: 0, y: 0, z: 16 }), 'lobby')
  assert.equal(surfaceAt(g, { x: 0, y: 6, z: 1 }), 'street')
  g.startWorld(new Career())
  assert.equal(surfaceAt(g, { x: -361, y: 0, z: lane(-361) }), 'street')
  assert.equal(surfaceAt(g, { x: -361, y: 0, z: lane(-361) + 30 }), 'trail')
})

test('An infected support foot plants in world space and the swing leg clears the floor', () => {
  const g = new Game(1, undefined, 312)
  const z = g.enemies[0]
  Object.assign(z, { size: 1, moving: 1, phase: 0 })
  for (const kind of ['drifter', 'sprinter'] as const) {
    z.kind = kind
    z.phase = 0
    z.moving = 1
    let last = 0
    for (let i = 0; i < 21; i++) {
      const { hip, knee, ankle } = leg(z, -1, pelvis(z), 0)
      const pos = -0.95 * (Math.sin(hip) * thighLength + Math.sin(hip + knee) * shinLength)
      if (i > 0) assert.ok(Math.abs(pos - last + 0.01) < 0.002)
      last = pos
      assert.ok(Number.isFinite(ankle))
      footPlant(z, 0.01, 0.004)
    }
    let contacts = 0,
      highest = 0
    for (let i = 0; i < 400; i++) {
      const height = pelvis(z)
      const { hip, knee, ankle } = leg(z, -1, height, 0)
      const roll = hip + knee + ankle
      const bottom =
        height -
        Math.cos(hip) * thighLength -
        Math.cos(hip + knee) * shinLength -
        0.094 * Math.cos(roll) -
        (roll > 0 ? 0.207 : -0.087) * Math.sin(roll)
      assert.ok(Number.isFinite(bottom) && bottom > -0.001)
      highest = Math.max(highest, bottom)
      if (footPlant(z, 0.01, 0.004)) contacts++
    }
    assert.ok(highest > (kind === 'sprinter' ? 0.18 : 0.05))
    assert.ok(contacts >= (kind === 'sprinter' ? 3 : 6))
    const phase = z.phase
    assert.equal(footPlant(z, 0, 1 / 90), undefined)
    assert.equal(z.phase, phase)
  }
})

test('A non-lethal leg wound causes the victim to carry weight on its opposite leg and recover', () => {
  const g = new Game(1, undefined, 312)
  const z = g.enemies[0]
  g['damage'](z, 1, false, { x: z.x + 0.11, y: z.y + 0.3, z: z.z }, { x: 0, y: 0, z: -1 }, 0, true)
  assert.equal(z.hobble, 2.4)
  assert.equal(Math.abs(z.lame), 1)
  const wounded = cadence(z)
  assert.ok(wounded < 1)
  for (let i = 0; i < 230; i++) g.tick(1 / 90, idle())
  assert.equal(z.hobble, 0)
})

test('A charging boss bounds forward while a skater alternates pushes and coasts without boot strikes', () => {
  const g = new Game(1, undefined, 312),
    z = g.enemies[0]
  Object.assign(z, { phase: 0, size: 1.5, moving: 1, rush: 1, kind: 'manager' })
  let contacts = 0
  for (let i = 0; i < 90; i++) if (footPlant(z, 13.8 / 90, 1 / 90)) contacts++
  assert.ok(contacts >= 4 && contacts <= 5)
  Object.assign(z, { phase: 0, size: 0.95, kind: 'skater' })
  let pushes = 0,
    prior = 0
  for (let i = 0; i < 180; i++) {
    const height = pelvis(z)
    const legs = [leg(z, -1, height, 0), leg(z, 1, height, 0)]
    if (legs[0].splay > 0.24 && prior < 0.24) pushes++
    prior = legs[0].splay
    let support = false
    for (const s of legs) {
      const top =
        height - (Math.cos(s.hip) * thighLength + Math.cos(s.hip + s.knee) * shinLength) * Math.cos(s.splay)
      const roll = s.hip + s.knee + s.ankle
      assert.ok(Math.abs(roll) < 1e-5)
      assert.ok(top > 0.12 && top < 0.151)
      if (Math.abs(top - 0.121) < 0.0001) support = true
    }
    assert.equal(support, true)
    assert.equal(footPlant(z, 13.8 / 90, 1 / 90), undefined)
  }
  assert.ok(pushes >= 3 && pushes <= 4)
})

test('An alert walker leads a reversal with its head and a charging boss keeps the original attack mark', () => {
  const g = new Game(1, undefined, 312),
    z = g.enemies[0]
  g.enemies = [z]
  g['queue'] = []
  Object.assign(z, { x: 0, y: 0, z: 3, yaw: Math.PI, kind: 'drifter', cd: 0, phase: 0 })
  let firstTurn = 0
  for (let i = 0; i < 70; i++) {
    const before = z.yaw
    g.tick(1 / 90, idle())
    assert.ok(Math.abs(z.yaw - before) < 0.072)
    if (!i) firstTurn = Math.abs(z.yaw - before)
    if (i === 10) assert.ok(Math.abs(z.gaze) > 0.3)
  }
  assert.ok(firstTurn > 0 && Math.abs(Math.sin(z.yaw)) < 0.09)
  Object.assign(z, { x: 0, z: 1, yaw: Math.PI, kind: 'manager', size: 1.5, cd: 0 })
  g.tick(1 / 90, idle())
  assert.equal(z.action, 'rush')
  assert.ok(Math.abs(z.dx) < 0.0001 && z.dz > 0.99)
  g.player.x += 2
  for (let i = 0; i < 65; i++) g.tick(1 / 90, idle())
  assert.ok(Math.cos(z.yaw) > 0.999 && Math.abs(z.dx) < 0.0001)
})
