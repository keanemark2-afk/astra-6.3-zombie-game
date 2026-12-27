import test from 'node:test'
import assert from 'node:assert/strict'
import { Flow, ARENAS, Z, X } from '../src/arena'
import { SOUTH } from '../src/district'
import { rng, dist } from '../src/math'
import { WEST } from '../src/west'

for (const arena of ARENAS)
  for (const [body, margin] of [
    [0.335, 0.405],
    [0.43, 0.57],
    [0.528, 0.57],
  ]) {
    test(arena.name + '. No stranded enemies across randomized arena routes, radius ' + body, () => {
      const { free, doors, slide } = arena
      const flow = new Flow(margin, arena)
      const rand = rng(10183)
      let count = 0
      const stuck = []
      for (let n = 0; n < 180; n++) {
        const x = n < 85 ? rand() * 45.32 - 22.66 : WEST.edge + 0.34 + rand() * (WEST.entry - WEST.edge - 0.34)
        const b =
          n >= 130
            ? { x: WEST.edge + 0.34 + rand() * (X - WEST.edge - 0.68), z: Z + rand() * (SOUTH - Z - 0.34) }
            : { x, z: rand() * 37.32 - 18.66 }
        if (!free(b, 0.341)) continue
        flow.update(b)
        for (const d of doors) {
          const a = { ...d }
          // Allow for the longer paths from the far side of the circuit.
          const steps =
            d.x < WEST.lot || b.x < WEST.lot
              ? 2800
              : d.z > Z || b.z > Z
                ? 2300
                : d.x < WEST.entry || b.x < WEST.entry
                  ? 1350
                  : 1000
          for (let j = 0; j < steps && dist(a, b) > 1.12; j++) {
            const target = flow.target(a, b),
              v = 0.077 / (dist(a, target) || 1)
            slide(a, (target.x - a.x) * v, (target.z - a.z) * v, body)
          }
          if (dist(a, b) > 1.32) stuck.push({ a, b, d })
          count++
        }
      }
      assert.ok(count > 1600)
      assert.equal(stuck.length, 0, JSON.stringify([stuck.length, count, stuck.slice(0, 3)]))
    })
  }
