import assert from 'node:assert/strict'
import test from 'node:test'
import { Career } from '../src/career'
import { newTune, stats, upgrades, type Tune } from '../src/collection'
import { Car, drive } from '../src/driving'
import { lane, slope } from '../src/highway'

const dt = 1 / 90
const clear = () => undefined
const car = (parts: Partial<Tune> = {}) => Car.create('car', -300).tuneUp({ ...newTune(), ...parts })
function accelerate(c: Car, seconds: number, boost = false) {
  for (let i = 0; i < 90 * seconds; i++) drive(c, dt, 1, 0, false, clear, boost)
  return c.speed
}
test('Existing saves keep paid levels, with a separate parts inventory for each car', () => {
  const c = new Career(
    JSON.stringify({
      credits: 10000,
      cars: { car: { engine: 3, nitro: 2, armor: 1, tires: 2, paint: 4 }, cab: {} },
    }),
  )
  assert.deepEqual(c.tune('car'), { ...newTune(), engine: 3, nitro: 2, armor: 1, tires: 2, paint: 4 })
  assert(c.fit('car', 0, 0))
  assert.equal(c.level('car', 'engine'), 3)
  assert.equal(c.cost('car', 0), 260)
  for (const level of [4, 1.4, -1, Infinity]) assert(!c.fit('car', 0, level))
  assert(!c.fit('cab', 0, 1))
  assert(!c.setRatio('car', 3))
  assert(!c.setRatio('van', 1))
  assert(c.fit('car', 0, 2))
  assert(c.upgrade('car', 0))
  assert.equal(c.tune('car')!.engine, 4)
  assert.equal(c.credits, 9740)
  assert.deepEqual(c.tune('cab'), newTune())
  c.credits = 0
  assert(!c.upgrade('car', 0))
  assert(c.fit('car', 0, 3))
  assert(c.fit('car', 0, 4))
  assert(c.setRatio('car', 1))
  assert.equal(c.credits, 0)
})
test('All nine parts can be upgraded beyond level three and exchanged for stock independently', () => {
  const c = new Career()
  c.credits = 1_000_000
  const stock = stats('car', newTune())
  for (const [i, p] of upgrades.entries()) {
    for (let level = 1; level <= 40; level++) {
      assert.equal(c.cost('car', i), level * p.base)
      assert(c.upgrade('car', i))
      assert.equal(c.level('car', p.id), level)
    }
    assert.notDeepEqual(stats('car', c.tune('car')!), stock)
    assert(c.fit('car', i, 0))
    assert.deepEqual(stats('car', c.tune('car')!), stock)
  }
  for (const [i] of upgrades.entries()) assert(c.fit('car', i, 40))
  const v = car(c.tune('car'))
  assert(v.spec.thrust > stock.thrust * 15)
  assert(v.spec.speed > stock.speed * 10)
  const first = accelerate(v, 10)
  assert(first * 3.6 > 2000)
  assert(accelerate(v, 10) > first)
})
test('Full throttle keeps pulling beyond the rating, including on boost release', () => {
  const v = car()
  const speed = accelerate(v, 10)
  assert(speed > v.topSpeed)
  assert(accelerate(v, 20) > speed)
  const boosted = accelerate(v, 1, true)
  assert(v.boosting)
  assert(accelerate(v, 1) > boosted)
  assert(!v.boosting)
  drive(v, dt, 0, 0, true, clear)
  assert(v.speed < boosted)
})
test('Final drive changes launch and sustained speed, and the gearbox and flywheel shorten shifts', () => {
  const street = car(),
    short = car({ ratio: 1 }),
    tall = car({ ratio: 2 })
  const top = accelerate(street, 15)
  assert(short.spec.thrust > street.spec.thrust && tall.spec.thrust < street.spec.thrust)
  assert(accelerate(short, 15) < top && accelerate(tall, 15) > top)
  for (const v of [street, car({ gears: 1 }), car({ flywheel: 1 })]) {
    v.speed = v.spec.speed * 0.36 - 0.01
    drive(v, dt, 1, 0, false, clear)
    assert(v.shift > 0)
    if (v !== street) assert(v.shift < street.shift)
  }
})
test('A brake kit shortens stops while rapid movement still checks for impacts along the way', () => {
  const stop = (v: Car) => {
    v.speed = 100 / 3.6
    for (let i = 0; i < 180 && v.speed > 0; i++) drive(v, dt, -1, 0, false, clear)
    assert.equal(v.speed, 0)
    return -v.z
  }
  assert(stop(car({ brakes: 5 })) < stop(car()))
  const v = car()
  v.speed = 450
  let samples = 0
  const hit = drive(
    v,
    dt,
    1,
    0,
    false,
    (c) => (c.z < -2 && c.z > -3.5 ? { nx: 0, nz: 1, depth: -2 - c.z } : undefined),
    false,
    true,
    () => samples++,
  )
  assert(hit && !hit.scrape)
  assert(samples > 0 && v.z >= -2 && v.speed < 450)
})
test('Neutral steering holds a straight line across bends even above 480 km/h', () => {
  const v = Car.create('car', -150, lane(-150), Math.PI / 2 - Math.atan(slope(-150))).tuneUp({
    ...newTune(),
    engine: 10,
    turbo: 10,
    gears: 10,
    tires: 5,
  })
  const heading = v.yaw,
    z = v.z
  let offRoad = false
  for (let i = 0; i < 1800 && v.x > -1700; i++) {
    drive(v, dt, 1, 0, false, clear)
    assert.equal(v.yaw, heading)
    assert.equal(v.steer, 0)
    assert(Math.abs(v.z - z) < 1e-8)
    if (Math.abs(v.z - lane(v.x)) > 12) offRoad = true
  }
  assert(offRoad)
  assert(v.x <= -1700 && v.speed * 3.6 > 480)
})
