import test from 'node:test'
import assert from 'node:assert/strict'
import { Car, drive, overlap } from '../src/driving'
import { coast, collide, PanelDamage } from '../src/crash'
import { Game, idle } from '../src/game'
import { Career } from '../src/career'
import { lane, mileage } from '../src/highway'
import { dist } from '../src/math'
import { ARENAS } from '../src/arena'

const dt = 1 / 90
const step = (g: Game, forward = 0) => g.tick(dt, { ...idle(), forward })
const wall = { nx: 0, nz: 1, depth: 0.01 }
test('a glancing scrape keeps tangential speed, while a frontal collision causes a rebound and crumpled hood', () => {
  const car = Car.create('italia')
  const brush = collide(car, -23, -1, wall, true)
  assert.ok(brush.crash?.scrape)
  assert.ok(brush.vx < -22.8)
  assert.equal(car.damage.wear, 0)
  const full = collide(car, 0, -37, wall, true)
  assert.ok(full.crash && !full.crash.scrape)
  assert.ok(full.vz > 6 && full.vz < 10)
  assert.equal(car.damage.spin, 0)
  assert.ok(car.damage.front > 0.75)
  assert.equal(car.damage.rear, 0)
  assert.equal(car.damage.left, 0)
  assert.equal(car.damage.right, 0)
  assert.ok(car.damage.shock > 0.8)
  assert.ok(car.topSpeed < car.spec.speed * 1.16)
  car.damage.reset()
  assert.deepEqual(car.damage, new PanelDamage())
})
test('same-speed contact is soft, with an equal and opposite transfer on a head-on crash', () => {
  const car = Car.create('car'),
    other = Car.create('car', 0, -car.l * 2 + 0.01)
  other.speed = 25
  const quiet = collide(car, 0, -25, { ...wall, other }, true)
  assert.equal(quiet.crash, undefined)
  assert.equal(quiet.vz, -25)
  other.speed = 25
  other.yaw = Math.PI
  const response = collide(car, 0, -25, { ...wall, other }, true)
  assert.ok(other.recoil)
  assert.ok(Math.abs(response.vz + other.recoil.z) < 1e-6)
  assert.ok(response.vz > 0 && other.recoil.z < 0)
  assert.equal(response.crash?.speed, 50)
  assert.ok(other.damage.front > 0.5)
  for (let i = 0; i < 220 && other.recoil; i++) coast(other, dt, () => undefined)
  assert.ok(other.z < -5)
  assert.equal(other.speed, 0)
  assert.equal(other.recoil, undefined)
})
test('an offset clip spins both cars, with opposite signs when mirrored', () => {
  for (const side of [-1, 1]) {
    const c = Car.create('gtr'),
      b = Car.create('wagon', side * 1.37, -4.8)
    const result = collide(c, 0, -30, { ...wall, other: b }, true)
    assert.equal(Math.sign(c.damage.spin), -side)
    assert.equal(Math.sign(b.recoil!.spin), -side)
    assert.equal(Math.sign(result.crash!.side), side)
    assert.ok(b.damage.rear > 0)
    assert.ok(side > 0 ? c.damage.right > 0 : c.damage.left > 0)
  }
})
test('armor resists crash damage, boosts momentum transfer, and cannot multiply contact infinitely', () => {
  const speeds = [],
    wear = []
  for (const armor of [0, 3]) {
    const c = Car.create('gtr'),
      b = Car.create('pickup', 0, -5)
    c.tuneUp({ ...c.tune, armor })
    c.speed = 28
    const contact = () => {
      const depth = overlap(c, b, b.w, b.l, b.yaw)
      return depth ? { ...depth, other: b } : undefined
    }
    const crunch = drive(c, dt, 0, 0, false, contact)
    assert.ok(crunch?.metal)
    speeds.push(c.speed)
    wear.push(c.damage.wear)
    assert.equal(drive(c, dt, 0, 0, false, contact), undefined)
  }
  assert.ok(speeds[1] > speeds[0])
  assert.ok(wear[1] < wear[0])
})
for (const map of ARENAS) {
  test(map.name + ' moving traffic reacts to a real highway hit and rejoins its lane', () => {
    const g = new Game(1, undefined, 332, map)
    g.startWorld()
    g.tick(dt, { ...idle(), interact: true })
    const c = g.vehicle!,
      w = g.world!
    const x = -520
    Object.assign(c, { x, z: lane(x) })
    Object.assign(g.player, { x, z: lane(x) })
    step(g)
    const driver = w.traffic.nearby.find(
      (q) => q.z > lane(q.x) && q.z - lane(q.x) < 7 && Math.sin(q.yaw) < -0.93 && mileage(q.x) > 255,
    )!
    assert.ok(driver)
    const pos = driver.point(0.77, -7)
    Object.assign(c, pos, { speed: 26, yaw: driver.yaw + Math.PI })
    Object.assign(g.player, pos, { yaw: c.yaw })
    for (let i = 0; i < 15 && !driver.recoil; i++) step(g)
    assert.ok(driver.recoil)
    assert.ok(c.damage.wear > 0 && driver.damage.wear > 0)
    assert.ok(g.events.some((e) => e.type === 'crash' && e.hit.metal))
    Object.assign(c, { x: driver.x + 48, z: lane(driver.x + 48), speed: 0, slip: 0 })
    Object.assign(g.player, { x: c.x, z: c.z })
    for (let i = 0; i < 570; i++) step(g)
    assert.ok(!driver.recoil && !driver.merging)
    assert.ok(driver.speed > 2)
    assert.ok(Math.abs(driver.z - lane(driver.x) - 6.24) < 0.1)
    assert.ok(dist(driver, c) > 3)
    assert.ok(!g.arena.contact(driver, g.cars, w.here.plan))
  })
}
test('a tow restores a damaged vehicle and retains its custom build without charging the wallet', () => {
  const c = new Career()
  c.credits = 2000
  c.buy('chiron')
  c.upgrade('chiron', 1)
  c.respray('chiron', 5)
  const g = new Game(1)
  g.startWorld(c)
  g.tick(dt, { ...idle(), interact: true })
  const v = g.vehicle!
  Object.assign(v, { x: -124, z: 3.45, yaw: 0, speed: 68 })
  Object.assign(g.player, { x: v.x, z: v.z, yaw: 0 })
  step(g)
  assert.ok(v.damage.wear > 0.9)
  assert.equal(g.canTow, true)
  assert.equal(g.tow(), true)
  assert.equal(v.damage.wear, 0)
  assert.equal(g.atGarage, true)
  assert.equal(g.canTow, false)
  assert.equal(v.tune.paint, 5)
  assert.equal(v.tune.tires, 1)
  assert.equal(c.credits, 200)
  assert.equal(g.startJob(0), true)
  assert.equal(g.tow(), false)
})

test('a side impact trips a light car only at speed, then lands on all four tyres', () => {
  for (const sign of [-1, 1])
    for (const speed of [18, 43]) {
      const car = Car.create('pickup'),
        taxi = Car.create('cab', 0, -3.74, (sign * Math.PI) / 2)
      collide(car, 0, -speed, { ...wall, other: taxi }, true)
      const strong = speed > 30
      assert.equal(!!taxi.recoil?.flight, strong)
      if (strong) assert.equal(taxi.recoil?.flight?.direction, -sign)
      let apex = 0,
        landings = 0
      for (let i = 0; i < 200 && taxi.recoil; i++) {
        coast(
          taxi,
          dt,
          () => undefined,
          (hit) => {
            if (hit.landing) landings++
          },
        )
        apex = Math.max(apex, taxi.air)
      }
      assert.equal(landings, Number(strong))
      assert.ok(strong ? apex > 2.2 && apex < 4 : apex === 0)
      assert.equal(taxi.air, 0)
      assert.equal(taxi.recoil, undefined)
      assert.equal(taxi.occupied, false)
    }
})

test('chain hits damage the next vehicle once and lose energy down the line', () => {
  const car = Car.create('car')
  const second = Car.create('cab', 0, -4.65),
    third = Car.create('wagon', 0, -10.66)
  collide(car, 0, -45, { ...wall, other: second }, true)
  const speed = -second.recoil!.z
  let emitted = 0
  for (let i = 0; i < 90 && second.recoil; i++) {
    coast(
      second,
      dt,
      (c) => {
        const test = overlap(c, third, third.w, third.l, third.yaw)
        if (test) return { ...test, other: third }
      },
      (hit) => {
        emitted++
        assert.ok(hit.remote && hit.metal)
        assert.ok(hit.speed < speed)
      },
    )
    if (third.recoil) coast(third, dt, () => undefined)
  }
  assert.equal(emitted, 1)
  assert.ok(third.z < -12)
  assert.ok(third.damage.rear > 0 && third.damage.wear < second.damage.wear)
  assert.ok(second.damage.front > 0 && second.damage.rear > 0)
  assert.ok(!overlap(second, third, third.w, third.l))
})

test('a secondary impact moves the occupied car without giving control to a traffic driver', () => {
  const taxi = Car.create('cab')
  const player = Car.create('gtr', 0, -4.7)
  player.occupied = true
  taxi.recoil = { x: 0, z: -22, spin: 0, left: 1 }
  let emitted = 0
  coast(
    taxi,
    dt,
    (c) => {
      const test = overlap(c, player, player.w, player.l)
      if (test) return { ...test, other: player }
    },
    (hit) => {
      emitted++
      assert.equal(hit.remote, false)
    },
  )
  assert.equal(emitted, 1)
  assert.equal(player.recoil, undefined)
  assert.ok(player.speed > 2 && player.damage.rear > 0)
  assert.ok(player.occupied)
  drive(player, dt, 1, 1, false, () => undefined)
  assert.ok(player.steer > 0)
})
