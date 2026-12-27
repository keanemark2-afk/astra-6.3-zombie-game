import * as T from 'three'
import { glow, metal, neon, Shapes, spot } from './geometry'
import { slope } from './highway'
import type { Marker, Overdrive } from './overdrive'

type Kind = Marker['kind']
const dark = 0x142236,
  aqua = 0x4cfff0
function prop(kind: Kind) {
  const root = new T.Group(),
    frame = new Shapes(),
    lights = new Shapes()
  let color = aqua
  if (kind === 'wall') {
    color = 0xff2919
    frame.box(0, 0.72, 0, 3.52, 1.15, 0.45, dark)
    lights.box(0, 0.75, 0.234, 3.38, 0.83, 0.028, 0xd61613)
    for (let j = -3; j <= 3; j++) {
      lights.box(0.45 * j, 0.75, 0.26, 0.2, 0.87, 0.02, 0xffedcf, 0, 0, -0.4)
    }
    for (const s of [-1, 1]) {
      frame.box(s * 1.55, 0.13, 0, 0.34, 0.24, 1.04, 0x293048)
      frame.box(s * 1.62, 0.8, 0, 0.25, 1.32, 0.59, dark)
      lights.box(s * 1.62, 1.48, 0, 0.23, 0.19, 0.36, color)
      glow(root, [s * 1.62, 1.61, 0.28], color, 2, 0.89)
    }
    lights.box(0, 1.3, 0, 3.05, 0.073, 0.43, color)
  } else if (kind === 'ramp') {
    frame.at(0, 0.47, 3, 0, () => frame.box(0, 0, 0, 3.64, 0.19, 6.1, dark), 0.176)
    lights.at(
      0,
      0.585,
      3,
      0,
      () => {
        for (const s of [-1, 1]) {
          lights.box(s * 1.72, 0, 0, 0.12, 0.059, 6.1, aqua)
          for (let j = -1; j <= 1; j++)
            lights.box(s * 0.64, 0, 1.62 * j, 1.58, 0.05, 0.41, j === 0 ? 0xeaffff : aqua, 0, -s * 0.55)
        }
      },
      0.176,
    )
    for (const s of [-1, 1]) {
      lights.box(s * 1.73, 0.89, 0, 0.085, 1.76, 0.11, aqua)
      glow(root, [s * 1.73, 1.8, 0], aqua, 1.6, 0.87)
    }
  } else {
    const clock = kind === 'clock'
    color = clock ? 0xff3c98 : 0xffa410
    const accent = clock ? 0xffc1e2 : 0xffef83
    const disk = (r: number, z: number, c: number) => lights.rod([0, 0, -z], [0, 0, z], r, c, r, 24)
    disk(0.86, 0.085, color)
    disk(0.77, 0.09, accent)
    disk(0.7, 0.094, clock ? 0x6d1541 : 0x943b0a)
    if (clock) {
      lights.box(0, 0.21, 0.12, 0.125, 0.55, 0.05, 0xfff5e0)
      lights.box(0.174, -0.1, 0.12, 0.485, 0.13, 0.05, 0xfff5e0, 0, 0, -0.54)
      lights.box(0, 0.93, 0, 0.35, 0.16, 0.19, accent)
    } else {
      const bolt = new T.Shape()
      bolt.moveTo(0.255, 0.62)
      for (const [x, y] of [
        [-0.43, -0.09],
        [-0.069, -0.09],
        [-0.25, -0.62],
        [0.43, 0.105],
        [0.085, 0.105],
      ])
        bolt.lineTo(x, y)
      const mesh = new T.Mesh(
        new T.ExtrudeGeometry(bolt, { depth: 0.034, bevelEnabled: false }),
        new T.MeshBasicMaterial({ color: 0xfff7a2 }),
      )
      mesh.position.z = 0.11
      root.add(mesh)
    }
    glow(root, [0, 0, 0.22], color, 3.85, 0.47)
  }
  if (frame.size) frame.mesh(root, metal)
  lights.mesh(root, neon, false, false)
  const wash = new T.Mesh(
    new T.PlaneGeometry(4.2, 4.6),
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.64,
      blending: T.AdditiveBlending,
      map: spot(),
      depthWrite: false,
    }),
  )
  wash.rotation.x = -Math.PI / 2
  root.add(wash)
  return root
}

// Recycle a few copies per type. Clones share their buffers and materials.
export class RoadProps {
  private pool = new Map<Kind, T.Group[]>()
  constructor(private parent: T.Group) {}
  draw(race: Overdrive | undefined, time: number) {
    for (const group of this.pool.values()) for (const obj of group) obj.visible = false
    if (!race) return
    for (const item of race.markers) {
      const kind = item.kind
      let list = this.pool.get(kind)
      if (!list) this.pool.set(kind, (list = []))
      let obj = list.find((o) => !o.visible)
      if (!obj) {
        obj = list[0]?.clone() ?? prop(kind)
        this.parent.add(obj)
        list.push(obj)
      }
      obj.visible = true
      const pickup = kind === 'bolt' || kind === 'clock'
      const y = pickup ? 1.35 + Math.sin(4 * time + item.x * 0.13) * 0.14 : 0
      obj.position.set(item.x, y, item.z)
      obj.rotation.y = Math.PI / 2 - Math.atan(slope(item.x)) + (pickup ? 0.3 * Math.sin(time * 3 + item.x) : 0)
      obj.children.at(-1)!.position.y = 0.045 - y
    }
  }
}
