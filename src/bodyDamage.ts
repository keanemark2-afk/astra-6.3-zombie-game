import * as T from 'three'
import type { Car } from './driving'
import { clamp } from './math'

// Rotate around the centre of mass. The ground shadow stays level on
// jumps and rolls, and the whole chassis (including wheels) moves together.
export function poseVehicle(root: T.Group, shadow: T.Mesh, body: T.Group, c: Car) {
  const f = c.recoil?.flight
  const roll = f ? (f.direction * 2 * Math.PI * f.elapsed) / f.duration : 0
  const shift = Math.sin(roll) * c.h * 0.5
  const tilt = c.air ? c.pitch : 0
  root.position.set(
    c.x + shift * Math.cos(c.yaw),
    c.air + (1 - Math.cos(roll)) * c.h * 0.5,
    c.z - shift * Math.sin(c.yaw),
  )
  root.rotation.set(tilt, c.yaw, roll, 'YXZ')
  shadow.position.set(c.x, 0.025, c.z)
  shadow.rotation.set(-Math.PI / 2, c.yaw, 0, 'YXZ')
  body.position.y = c.damage.bounce
  body.rotation.set(c.pitch - tilt + c.damage.tilt, 0, c.roll + c.damage.roll)
}

// Pristine cars share geometry. Only copy buffers on the first hard hit.
// Always deform the original panel so repeated hits don't open its seams.
export function dentedBody(body: T.Group) {
  type Panel = { mesh: T.Mesh; original: T.BufferGeometry; crushed?: T.BufferGeometry }
  let panels: Panel[] | undefined
  const detail: { node: T.Object3D; position: T.Vector3 }[] = []
  let signature = 0
  function collect() {
    const list: Panel[] = []
    for (const node of body.children) {
      if (node.position.lengthSq() > 0.001) {
        detail.push({ node, position: node.position.clone() })
      } else if (node instanceof T.Mesh) {
        list.push({ mesh: node, original: node.geometry })
      }
    }
    return list
  }
  const q = new T.Vector3()
  return (car: Car) => {
    const { front, rear, left, right } = car.damage
    const key = front + 10 * rear + 100 * left + 1000 * right
    if (key === signature) return
    signature = key
    if (!key) {
      for (const { mesh, original } of panels ?? []) mesh.geometry = original
      for (const { node, position } of detail) node.position.copy(position)
      return
    }
    const bend = (x: number, y: number, z: number) => {
      const end = z < 0 ? front : rear,
        side = x < 0 ? left : right
      const d = clamp((Math.abs(z) / car.l) * 2.52 - 1.58, 0, 1.1)
      const outside = clamp((Math.abs(x) / car.w) * 2.92 - 1.97, 0, 1)
      const skin = clamp((car.h - y) * 2.5, 0, 1)
      const crease = Math.sin(11.1 * x + 20 * y + 12 * z)
      const crush = d * d * end * skin * (1 - 0.22 * x * x)
      const dent = side * outside * skin * Math.max(0.1, 1 - Math.abs(z) / car.l)
      const buckle = (0.19 + 0.068 * crease) * Math.sin(3.1 * d) * end * skin
      return q.set(
        x - (0.23 + 0.041 * crease) * dent * Math.sign(x) + 0.024 * crush * crease,
        y + buckle + 0.07 * crush - 0.011 * dent * crease,
        z - Math.sign(z) * crush * (0.453 + crease * 0.035) + dent * 0.019 * crease,
      )
    }
    for (const panel of (panels ??= collect())) {
      const g = (panel.crushed ??= panel.original.clone())
      panel.mesh.geometry = g
      const input = panel.original.getAttribute('position')
      const pos = g.getAttribute('position')
      for (let i = 0; i < input.count; i++) {
        bend(input.getX(i), input.getY(i), input.getZ(i))
        pos.setXYZ(i, q.x, q.y, q.z)
      }
      pos.needsUpdate = true
      g.computeVertexNormals()
      g.computeBoundingSphere()
    }
    for (const { node, position: p } of detail) node.position.copy(bend(p.x, p.y, p.z))
  }
}
