import test from 'node:test'
import assert from 'node:assert/strict'
import { countyPlans, crossStreets, bypass, skidPad } from '../src/county'
import { WEST } from '../src/west'
import { exitZ, lane, slope, stretch, districtAt } from '../src/highway'
import { TrackRoute, places, crossing, regions, highwayTiles, freewaySection } from '../src/routes'

const tour = (r: TrackRoute, start = 0, length = 42) => Array.from({ length }, (_, i) => r.at(start + i))
const distinct = (r: TrackRoute, start = 0, length = 42) => [
  ...new Set(tour(r, start, length).map((s) => s.zone)),
]

test('start area applies to every course and shuffle is repeatable without splitting landmarks', () => {
  assert.equal(places.length, 12)
  for (let course = 0; course < 4; course++) {
    for (const p of places) {
      const r = new TrackRoute(course, p)
      assert.equal(r.at(0).zone, p)
      assert.equal(distinct(r).length, places.length)
    }
    const a = new TrackRoute(course, undefined, 12345)
    assert.deepEqual(tour(a), tour(new TrackRoute(course, undefined, 12345)))
    assert.notDeepEqual(tour(a), tour(new TrackRoute(course, undefined, 9283)))
    assert.equal(distinct(a).length, 12)
    for (let i = 1; i < 1100; i++) {
      const prev = a.at(i - 1),
        now = a.at(i)
      if (prev.zone === now.zone) assert.equal(now.part, prev.part + 1)
      else {
        assert.equal(now.part, 0)
        assert.equal(prev.part, prev.length - 1)
      }
    }
  }
})
test('the endless road changes order beyond the first 4.2 km and can be retraced', () => {
  const r = new TrackRoute(2)
  assert.deepEqual(distinct(r), places)
  for (let i = 42; i < 2000; i += 42) {
    const trip = distinct(r, i)
    assert.equal(trip.length, places.length)
    assert.notDeepEqual(trip, distinct(r, i + 42))
    assert.notEqual(r.at(i).zone, r.at(i - 1).zone)
    const before = distinct(r, i - 42).slice(-3)
    assert.ok(trip.slice(0, 3).every((zone) => !before.includes(zone)))
  }
  const near = tour(r, 550)
  assert.ok(r.at(1e7).zone in regions)
  assert.deepEqual(tour(r, 550), near)
  for (const i of [-3, 0, 1, 72, 1000]) {
    const a = crossing(100 * i - 0.00001, 100),
      b = crossing(100 * i + 0.00001, 100)
    assert.equal(a.left, b.left)
    assert.ok(Math.abs(a.blend - b.blend) < 1e-6)
  }
})
test('each freeway has four distinct bends, seamless joins and district names in sync with the map', () => {
  const period = 4 * stretch
  assert.equal(highwayTiles * 96, period)
  const x = WEST.edge
  assert.equal(new Set(Array.from({ length: 4 }, (_, i) => lane(x - i * stretch - 218))).size, 4)
  for (let d = 0; d < period; d += 4) {
    assert.ok(Math.abs(lane(x - d) - lane(x - d - period)) < 1e-8)
    assert.ok(Math.abs(slope(x - d)) < 0.5)
    if (d % stretch === 0) {
      assert.equal(lane(x - d), exitZ)
      assert.equal(slope(x - d), 0)
    }
  }
  for (const cinema of [true, false]) {
    const names = new Set<string>()
    for (let i = 0; i < highwayTiles; i++) {
      const name = districtAt(x - i * 96 - 12, cinema)
      names.add(name)
      assert.equal(name, regions[freewaySection(i, cinema).zone].name.toUpperCase())
    }
    assert.equal(names.size, places.length)
  }
})
test('roadside lots have matching solids and leave through roads, side streets and the drift lot clear', () => {
  for (const plan of countyPlans) {
    const lots = plan.blocks.flatMap((b) => b.lots)
    assert.ok(lots.length > 80)
    const solids = plan.boxes.filter((b) => b.style === 'landscape')
    for (const { x, z, w, d } of lots) {
      assert.ok(solids.some((s) => s.x === x && s.z === z && s.w === w && s.d === d))
      assert.ok(Math.abs(z - lane(x)) >= 11 + d / 2)
      assert.ok(Math.abs(Math.abs(z - exitZ) - bypass) >= 9 + d / 2)
      assert.ok(crossStreets.every((a) => Math.abs(WEST.edge - x - a) >= 9 + w / 2))
      assert.ok(
        Math.abs(x - skidPad.x) >= (skidPad.w + w) / 2 || Math.abs(z - skidPad.z) >= (skidPad.d + d) / 2,
      )
    }
  }
})
