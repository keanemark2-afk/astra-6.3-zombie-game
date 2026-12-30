import { roadInput } from './roadInput.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { ARENAS, MOTEL } from '../src/arena'
import { Career, bay, garageKey, inBay } from '../src/career'
import { makes, premium, showroom, upgrades, newTune, stats, type Make } from '../src/collection'
import { Car } from '../src/driving'
import { Game, idle, type Input } from '../src/game'
import { lane, slope, exitZ } from '../src/highway'
import { jobs, races, deliveryPoint, grid, Race } from '../src/jobs'
import { clamp, dist } from '../src/math'
import { Shop, startingCredits } from '../src/shop'
import { Traffic } from '../src/traffic'
import { WEST } from '../src/west'
import { divide } from '../src/county'

const dt = 1 / 90
function tick(g: Game, cmd: Partial<Input> = {}, steps = 1) {
  for (let i = 0; i < steps; i++) g.tick(dt, { ...idle(), ...cmd })
}
function setup(id: Make = 'car', map = MOTEL, max = false) {
  const c = new Career()
  if (id !== 'car' || max) c.credits = 30000
  if (premium.some((q) => q === id)) assert.ok(c.buy(id))
  else assert.ok(c.claim(id))
  if (max) for (let i = 0; i < 4; i++) for (let level = 1; level <= 3; level++) assert.ok(c.upgrade(id, i))
  const g = new Game(1, undefined, 312, map)
  g.startWorld(c)
  tick(g, { interact: true })
  assert.equal(g.vehicle?.kind, id)
  return { g, c, w: g.world!, car: g.vehicle! }
}

test('the seventeen showroom cars can only be unlocked with the shared Open world balance', () => {
  const c = new Career(),
    shop = new Shop(c),
    survival = new Shop()
  assert.equal(c.credits, 100)
  assert.equal(makes.length, 24)
  assert.equal(premium.length, 17)
  for (const id of premium) {
    const cost = showroom[id].price
    assert.equal(c.claim(id), false)
    shop.credits = cost - 1
    assert.equal(c.buy(id), false)
    assert.equal(c.owns(id), false)
    c.credits += 1
    assert.ok(c.buy(id))
    assert.equal(shop.credits, 0)
    assert.equal(c.active, id)
    c.credits = cost
    assert.equal(c.buy(id), false)
    assert.equal(c.credits, cost)
  }
  assert.equal(survival.credits, startingCredits)
  assert.equal(c.buy('wagon'), false)
  assert.equal(c.select('wagon'), false)
})

test('each vehicle can buy and refit all parts beyond the original three levels', () => {
  const c = new Career()
  c.credits = 50000
  c.buy('aventador')
  let expected = c.credits
  assert.equal(c.upgrade('f40', 1), false)
  assert.equal(c.upgrade('car', -1), false)
  for (const [i, upgrade] of upgrades.entries()) {
    for (let level = 1; level <= 5; level++) {
      const cost = upgrade.base * level
      assert.equal(c.cost('aventador', i), cost)
      expected -= cost
      assert.ok(c.upgrade('aventador', i))
      assert.equal(c.credits, expected)
    }
    assert.equal(c.cost('aventador', i), upgrade.base * 6)
    assert.ok(c.fit('aventador', i, 0))
    assert.equal(c.fit('aventador', i, 6), false)
    assert.ok(c.fit('aventador', i, 5))
    assert.equal(c.credits, expected)
  }
  assert.deepEqual(c.tune('car'), newTune())
  const a = stats('aventador', c.tune('aventador')!),
    b = stats('aventador', newTune())
  for (const k of Object.keys(a) as (keyof typeof a)[]) assert.ok(a[k] > b[k])
  assert.equal(c.respray('f40', 3), false)
  assert.equal(c.respray('car', 42), false)
})

test('a damaged browser save falls back safely and a valid collection, wallet and best times reload', () => {
  assert.equal(new Career('bad').active, 'car')
  const bad = new Career(
    JSON.stringify({
      credits: -3,
      jobs: 4.3,
      cars: { car: { engine: 4.4, paint: -1 } },
      active: 'f40',
      records: [-1, '1'],
    }),
  )
  assert.deepEqual(bad.tune('car'), newTune())
  assert.equal(bad.active, 'car')
  assert.equal(bad.credits, 100)
  assert.equal(bad.record(0), 0)
  const values = new Map<string, string>()
  const storage = {
    setItem(k: string, v: string) {
      values.set(k, v)
    },
    getItem: (k: string) => values.get(k),
  }
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  try {
    const c = Career.load()
    c.credits = 1200
    c.buy('f40')
    c.upgrade('f40', 2)
    c.respray('f40', 4)
    assert.ok(c.complete(200, 0, 13.48))
    assert.equal(c.complete(200, 0, 15.16), false)
    c.save()
    assert.ok(values.has(garageKey))
    const next = Career.load()
    assert.equal(next.credits, 915)
    assert.equal(next.active, 'f40')
    assert.deepEqual(next.tune('f40'), { ...newTune(), nitro: 1, paint: 4 })
    assert.equal(next.record(0), 13.48)
    assert.equal(next.jobs, 2)
    storage.setItem = () => {
      throw new Error('blocked')
    }
    next.credits = 70
    next.save()
    assert.equal(next.saved, false)
    assert.equal(next.credits, 70)
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
for (const map of ARENAS) {
  test(map.name + ' every owned vehicle fits the starter lane and can brake manually in the garage', () => {
    for (const id of makes) {
      const { g, c, car, w } = setup(id, map, true)
      assert.equal(g.atGarage, false)
      assert.equal(g.driveFromGarage('car'), false)
      w.garagePin = true
      for (let j = 0; j < 800 && car.x > bay.x + 2; j++) tick(g, { forward: car.speed < 10 ? 1 : 0 })
      tick(g, { brake: true }, 90)
      assert.ok(inBay(car), id + ' failed to dock, x = ' + car.x)
      assert.ok(g.atGarage)
      assert.equal(car.speed, 0)
      assert.equal(c.active, id)
      tick(g, { interact: true })
      assert.equal(g.vehicle, undefined)
      assert.ok(g.atGarage)
      assert.ok(g.driveFromGarage('car'))
      assert.equal(g.vehicle?.kind, 'car')
      assert.equal(g.cars.filter((v) => v.occupied).length, 1)
      assert.ok(!g.arena.contact(g.vehicle!, w.colliders, w.here.plan))
    }
  })
}

test('parking a street vehicle registers it and upgrades apply to the parked car', () => {
  const { g, c } = setup()
  tick(g, { interact: true })
  const van = g.cars.find((car) => car.kind === 'van' && car.x > WEST.edge)!
  assert.equal(c.owns('van'), false)
  Object.assign(van, bay, { yaw: Math.PI / 2 })
  Object.assign(g.player, van.point(1.59, 0))
  assert.ok(g.atGarage)
  assert.ok(g.checkIn())
  assert.equal(c.active, 'van')
  assert.ok(c.upgrade('van', 0))
  g.updateTune('van')
  assert.equal(van.tune.engine, 1)
  assert.equal(c.credits, 35)
  assert.equal(c.upgrade('van', 0), false)
  assert.equal(c.credits, 35)
  assert.ok(!g.driveFromGarage('chiron'))
  assert.ok(g.driveFromGarage('van'))
  assert.equal(g.vehicle?.tune.engine, 1)
  assert.equal(c.credits, 35)
})
for (const i of [0, 1, 2]) {
  test(races[i].name + ' runs start to finish with live traffic and pays once, including gates', () => {
    const { g, w, c, car } = setup(i === 2 ? 'chiron' : 'car', ARENAS[i % 2], i === 2)
    assert.ok(g.startJob(i))
    const race = w.job as Race
    assert.equal(race.kind, 'race')
    assert.equal(g.startJob(0), false)
    assert.equal(w.colliders.length, g.cars.length + 2)
    const start = car.x
    tick(g, { forward: 1, boost: true }, 268)
    assert.equal(car.x, start)
    assert.equal(car.speed, 0)
    let maxTraffic = 0
    for (let j = 0; j < 8400 && w.job; j++) {
      const offset = i === 1 && race.target.d - race.meters < 86 ? race.target.offset : 0
      const strafe = roadInput(car, { lane, slope }, offset)
      tick(g, { forward: car.speed < 80 ? 1 : 0, boost: true, strafe })
      g.events.length = 0
      maxTraffic = Math.max(maxTraffic, w.traffic.nearby.length)
    }
    assert.equal(w.job, undefined)
    assert.ok(maxTraffic > 15)
    assert.equal(w.result?.title, '1st place')
    assert.ok(race.passed >= race.required)
    assert.ok(race.passed >= 2)
    assert.equal(w.result?.payout, races[i].prize + 15 * race.passed)
    assert.equal(c.jobs, 1)
    assert.equal(c.record(i), race.elapsed)
    const balance = c.credits
    g.finishJob()
    assert.equal(c.credits, balance)
    if (i === 2) assert.notEqual(w.index, race.region)
    assert.ok(!w.colliders.some((v) => race.rivals.some((r) => r.car === v)))
  })
}
test('second and third still pay, but missing the slalom requirement, timeouts and backing off the course do not', () => {
  const car = Car.create('car')
  const race = new Race(0, 0, (id) => Car.create(id))
  race.rank = 2
  assert.equal(race.payout, 88)
  race.rank = 3
  assert.equal(race.payout, 43)
  race.elapsed = race.course.limit
  Object.assign(car, race.position(0, 0, 0))
  assert.equal(race.tick(dt, car, 0), 'out')
  const slalom = new Race(1, 0, (id) => Car.create(id))
  slalom.elapsed = 10
  slalom.next = slalom.gates.length
  slalom.passed = 3
  Object.assign(car, slalom.position(0, 0, slalom.course.length + 1))
  assert.equal(slalom.tick(dt, car, 0), 'gates')
  Object.assign(car, slalom.position(0, 0, -13))
  assert.equal(slalom.tick(dt, car, 0), 'out')
  const { g, w, c } = setup()
  g.startJob(0)
  assert.ok(Math.abs(g.vehicle!.x - WEST.edge + grid) < 0.001)
  tick(g, {}, 278)
  tick(g, { interact: true })
  assert.equal(w.job, undefined)
  assert.equal(w.result?.payout, 0)
  assert.equal(c.jobs, 0)
  assert.equal(c.credits, startingCredits)
})
test('each delivery apron is reachable by car and a parcel requires a full stop', () => {
  for (const map of ARENAS) {
    const { g, c, w, car } = setup('car', map)
    const list = w.here.plan.sites
    for (const site of list) {
      const p = deliveryPoint(site)
      const probe = Car.create('pickup', p.x, p.z, site.side === 1 ? Math.PI : 0)
      for (let k = 0; k <= 8; k++) {
        probe.z = p.z - site.side * k
        assert.ok(!g.arena.contact(probe, w.cars, w.here.plan))
      }
    }
    const balance = c.credits
    assert.ok(g.startJob(3))
    if (w.job?.kind !== 'delivery') assert.fail('No courier job')
    const destination = w.job.target
    assert.ok(dist(destination, car) > 255)
    assert.equal(w.waypoint?.name, destination.name)
    Object.assign(car, { x: destination.x, z: destination.z, speed: 5, yaw: 0 })
    tick(g)
    assert.equal(c.jobs, 0)
    car.speed = 0
    tick(g)
    assert.equal(w.result?.payout, jobs[3].prize)
    assert.equal(c.credits, balance + jobs[3].prize)
    assert.equal(c.jobs, 1)
  }
})
test('a roadkill adds cash immediately, bounces and comes to rest without a second payout', () => {
  const { g, c, car } = setup()
  const z = g.enemies[0]
  g.enemies = [z]
  Object.assign(z, car.point(0.31, -car.l - 0.38), { y: 0, hp: 5, speed: 0 })
  car.speed = 18
  tick(g)
  const cash = c.credits
  assert.ok(cash >= startingCredits + 18)
  assert.ok(z.tumble)
  assert.equal(g.kills, 1)
  assert.ok(g.events.some((e) => e.type === 'roadkill' && !e.bounce))
  tick(g, { brake: true }, 25)
  assert.ok(z.tumble.height > 1)
  tick(g, { brake: true }, 130)
  assert.ok(z.tumble.rest)
  assert.ok(g.events.some((e) => e.type === 'roadkill' && e.bounce))
  assert.equal(c.credits, cash)
  tick(g, { brake: true }, 100)
  assert.ok(!g.enemies.includes(z))
})
test('the bounty can be completed by driving down Route 9 and using the horn', () => {
  const { g, c, w } = setup()
  assert.equal(g.startJob(4), true)
  for (let i = 0; i < 6000 && w.job; i++) {
    tick(g, { forward: 1, strafe: roadInput(g.vehicle!, { lane, slope }), horn: i % 817 === 0 })
    g.events.length = 0
  }
  assert.ok(g.kills >= 10)
  assert.equal(c.jobs, 1)
  assert.equal(w.result?.payout, jobs[4].prize)
  assert.ok(c.credits >= startingCredits + 13 * 10 + jobs[4].prize)
})
test('the active car build and wallet survive a region change and starting another world', () => {
  const { g, c, car, w } = setup('f40')
  c.upgrade('f40', 1)
  c.respray('f40', 6)
  g.updateTune('f40')
  const wallet = c.credits
  Object.assign(car, { x: divide + 0.12, z: exitZ, speed: 44 })
  tick(g, { forward: 1 })
  assert.equal(w.index, 1)
  assert.equal(g.vehicle, car)
  assert.equal(car.tune.paint, 6)
  const other = new Game(1)
  other.startWorld(c)
  assert.equal(other.shop.credits, wallet)
  assert.equal(other.nearbyCar?.kind, 'f40')
  assert.equal(other.nearbyCar?.tune.tires, 1)
  assert.equal(new Game(1).shop.credits, startingCredits)
})
test('a close pass earns once and cannot pay while lingering alongside the driver', () => {
  const traffic = new Traffic(),
    v = Car.create('car')
  const x = -480
  v.speed = 36
  v.occupied = true
  v.x = x
  v.z = lane(x)
  traffic.tick(dt, 0, v, v, [])
  const car = traffic.nearby.find((c) => Math.sin(c.yaw) > 0.9 && Math.abs(c.z - lane(c.x)) < 7)!
  assert.ok(car)
  v.yaw = car.yaw
  for (let i = 0; i < 3; i++) {
    Object.assign(v, car.point(-2.78, 0.45))
    assert.equal(traffic.tick(dt, 0, v, v, []), false)
    Object.assign(v, car.point(-2.78, -4.17))
    assert.equal(traffic.tick(dt, 0, v, v, []), i === 0)
  }
})

test('an intentional handbrake slide banks once on recovery and loses the pending amount on impact or stopping', () => {
  for (const outcome of ['clean', 'impact', 'stop', 'race']) {
    const { g, w, c, car } = setup()
    Object.assign(car, { speed: 29, x: -320, z: 10.05, yaw: Math.PI / 2 })
    Object.assign(g.player, { x: car.x, z: car.z, yaw: car.yaw })
    tick(g, { forward: 1, strafe: -1, brake: true }, 32)
    tick(g, { forward: 1, brake: true }, 4)
    assert.ok(w.drift.amount >= 8)
    assert.equal(c.credits, 100)
    if (outcome === 'impact') car.impact = 0.34
    if (outcome === 'stop') car.speed = 0
    if (outcome === 'race') assert.ok(g.startJob(0))
    tick(g, { forward: 1 }, 75)
    assert.equal(w.drift.amount, 0)
    assert.equal(c.credits, outcome === 'clean' ? 110 : 100)
    if (outcome === 'clean') assert.equal(w.income?.text, 'Drift')
    tick(g, {}, 30)
    assert.equal(c.credits, outcome === 'clean' ? 110 : 100)
  }
})

test('a knocked vehicle can score one roadkill for the driver and advance a bounty', () => {
  const { g, c, car, w } = setup()
  Object.assign(car, { speed: 0, x: -119, z: 10.05, yaw: Math.PI / 2 })
  Object.assign(g.player, { x: car.x, z: car.z, yaw: car.yaw })
  assert.ok(g.startJob(4))
  const taxi = g.cars.find((v) => v.kind === 'cab')!
  Object.assign(taxi, {
    x: -133,
    z: 10.05,
    yaw: Math.PI / 2,
    speed: 22,
    recoil: { x: -22, z: 0, spin: 0.2, left: 1 },
  })
  g['spawn']('drifter', { x: -136.55, z: 10.05 })
  const target = g.enemies.at(-1)!
  tick(g, {}, 8)
  assert.equal(target.hp, 0)
  assert.ok(target.tumble)
  assert.equal(w.income?.text, 'Wreck kill')
  assert.equal(c.credits, 118)
  assert.equal(g.kills, 1)
  assert.equal(car.blood, 0)
  const hit = g.events.find((e) => e.type === 'roadkill')
  assert.ok(hit?.type === 'roadkill' && hit.remote && !hit.bounce)
  tick(g, {}, 42)
  assert.equal(c.credits, 118)
  assert.equal(g.kills, 1)
})
