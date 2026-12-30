import assert from 'node:assert/strict'
import test from 'node:test'
import { SpotLight } from 'three'
import { Game, idle } from '../src/game'
import { aimBeam } from '../src/lighting'
import { CINEMA } from '../src/arena'

test('Automatic flashlight follows sight, focuses during aim and dims near walls', () => {
  const g = new Game(1, undefined, 312),
    beam = new SpotLight()
  aimBeam(beam, g, 0)
  assert.equal(beam.intensity, 0)
  aimBeam(beam, g, 1)
  const outside = beam.intensity,
    wide = beam.angle
  assert.ok(outside > 0 && beam.target.position.z < g.player.z)
  const z = g.enemies[0]
  Object.assign(z, { x: 0, z: g.player.z - 1.6, y: 0 })
  aimBeam(beam, g, 1)
  assert.ok(beam.intensity < outside * 0.25)
  z.z = g.player.z + 1.6
  aimBeam(beam, g, 1)
  assert.equal(beam.intensity, outside)
  g.player.aim = 1
  g.player.yaw = Math.PI / 2
  aimBeam(beam, g, 1)
  assert.ok(beam.angle < wide && beam.target.position.x < g.player.x)
  Object.assign(g.player, { x: 0, z: 16, yaw: Math.PI, aim: 0 })
  aimBeam(beam, g, 0)
  assert.ok(beam.intensity > 0 && beam.intensity < outside)
  const room = beam.intensity
  g.player.z = 17.4
  aimBeam(beam, g, 0)
  assert.ok(beam.intensity < room)
  aimBeam(beam, g, 2)
  assert.equal(beam.intensity, 0)
  aimBeam(beam, new Game(1, undefined, 312, CINEMA), 0)
  assert.ok(beam.intensity > 0)
})
test('Headlights steer, extend and focus with speed. Manual high beam and off work at rest', () => {
  const g = new Game(1, undefined, 312),
    beam = new SpotLight()
  g.tick(1 / 90, { ...idle(), interact: true })
  const car = g.vehicle!
  aimBeam(beam, g, 0)
  const short = beam.distance,
    dim = beam.intensity,
    wide = beam.angle
  assert.ok(short >= 26 && dim > 0)
  Object.assign(car, { speed: 36, steer: 0.8 })
  aimBeam(beam, g, 0)
  assert.ok(beam.distance > short && beam.intensity > dim && beam.angle < wide)
  const local = car.local(beam.target.position)
  assert.ok(local.x > 0 && local.z < -car.l)
  const high = beam.distance
  car.speed = 0
  aimBeam(beam, g, 1)
  assert.equal(beam.distance, high)
  aimBeam(beam, g, 2)
  assert.equal(beam.intensity, 0)
})
