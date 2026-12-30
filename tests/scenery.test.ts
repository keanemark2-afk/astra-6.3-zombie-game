import test from 'node:test'
import assert from 'node:assert/strict'
import { Shapes } from '../src/geometry'

test('Town geometry shares box corners and cylinder rims without moving or recoloring any triangle', () => {
  const model = (s: Shapes) => {
    s.box(1, 2, -3, 0.55, 1.3, 4.1, 0x494f37, 0.4, -0.03, 0.1)
    s.at(0.3, -0.2, 2, 0.45, () => {
      s.rod([0.6, 4, 2], [0.01, 0.65, -0.3], 0.45, 0xfa9932, 0.27, 12)
      s.box(1, 0, 4, 3.5, 0.13, 1.27, 0x47dadd)
    })
    return s.geometry()
  }
  const original = model(new Shapes()),
    compact = model(Shapes.scenery())
  assert.ok(compact.attributes.position.count < 0.55 * original.attributes.position.count)
  assert.equal(compact.index!.count, original.index!.count)
  for (let i = 0; i < original.index!.count; i++) {
    for (const attr of ['position', 'color']) {
      const old = original.attributes[attr],
        fresh = compact.attributes[attr]
      for (const key of ['getX', 'getY', 'getZ'] as const)
        assert.ok(Math.abs(old[key](original.index!.getX(i)) - fresh[key](compact.index!.getX(i))) < 1e-5)
    }
  }
  const rig = new Shapes(true)
  rig.box(0, 0, 0, 1, 1, 1, 0xffffff)
  assert.equal(rig.vertices, 24)
})
