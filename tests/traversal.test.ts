import test from 'node:test'
import assert from 'node:assert/strict'
import { Flow, ARENAS } from '../src/arena'
import { rng, dist } from '../src/math'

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
      for (let n = 0; n < 85; n++) {
        const b = { x: rand() * 45.32 - 22.66, z: rand() * 37.32 - 18.66 }
        if (!free(b, 0.341)) continue
        flow.update(b)
        for (const d of doors) {
          const a = { ...d }
          for (let j = 0; j < 1000 && dist(a, b) > 1.12; j++) {
            const target = flow.target(a, b),
              v = 0.077 / (dist(a, target) || 1)
            slide(a, (target.x - a.x) * v, (target.z - a.z) * v, body)
          }
          if (dist(a, b) > 1.32) stuck.push({ a, b, d })
          count++
        }
      }
      assert.ok(count > 800)
      assert.equal(stuck.length, 0, JSON.stringify([stuck.length, count, stuck.slice(0, 3)]))
    })
  }
