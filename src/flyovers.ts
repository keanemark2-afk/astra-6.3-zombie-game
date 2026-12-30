import * as T from 'three'
import { Shapes, matte } from './geometry'
import { TAU, mod } from './math'
import type { Motion } from './landmarks'

// A banked circuit over the flats. Sample the same path slightly earlier
// for each pair of ribbon vertices, so a fast driver can pass under the trail.
export function airshow(group: T.Group, x: number, z: number, motion: Motion[]) {
  const plane = new T.Group(),
    body = Shapes.scenery(),
    blade = Shapes.scenery()
  const red = 0xda3120,
    ivory = 0xffe9b9,
    black = 0x1c2b3c
  body.rod([0, 0, -4.7], [0, 0, 2.6], 0.31, red, 1, 12)
  body.rod([0, 0, 2.58], [0, 0, 3.39], 1.03, black, 0.94, 12)
  body.rod([0, 0, 2.08], [0, 0, 2.58], 0.97, ivory, 1.01, 12)
  body.oval(0, 0.64, 0.24, 0.68, 0.79, 1.25, 0x183b51)
  body.oval(0, 0.67, -4.15, 0.17, 1.35, 0.88, red)
  body.oval(0, 0.16, -3.94, 2.53, 0.16, 0.93, ivory)
  body.oval(0, 0, 3.55, 0.56, 0.56, 0.7, red)
  for (const k of [-1, 1]) {
    for (const y of [-0.58, 1.84]) {
      const w = y > 0 ? 6.9 : 5.9
      body.box((k * w) / 2, y, 0.71, w, 0.21, 1.93, red)
      body.oval(k * w, y, 0.71, 0.76, 0.11, 0.965, red)
      for (const j of [0, 1]) body.box(k * (w - 0.62 - j * 0.91), y, 0.71, 0.43, 0.23, 1.94, ivory)
    }
    for (const i of [0, 1]) {
      body.rod([k * (1.44 + 3.45 * i), -0.61, 1.21], [k * (1.83 + 3.45 * i), 1.86, 0.11], 0.094, black)
      body.rod([k * (1.44 + 3.45 * i), -0.61, 0.11], [k * (1.83 + 3.45 * i), 1.86, 1.21], 0.069, black)
    }
    body.rod([k * 0.59, -0.42, 1], [k * 1.32, -1.7, 1.31], 0.14, red)
    body.rod([k * 1.14, -1.69, 1.3], [k * 1.48, -1.69, 1.3], 0.46, black)
    blade.oval(0, k * 1.22, 0, 0.2, 1.14, 0.075, black)
    blade.box(0, k * 2.21, 0, 0.21, 0.24, 0.09, ivory)
  }
  body.mesh(plane, matte, true, false)
  const prop = blade.mesh(plane, matte, false, false)
  prop.position.z = 3.65
  group.add(plane)
  const geo = new T.BufferGeometry(),
    n = 48
  const pos = new T.BufferAttribute(new Float32Array(6 * (n + 1)), 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', pos)
  const indices = []
  for (let i = 0; i < 2 * n; i += 2) indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  geo.setIndex(indices)
  const trail = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      color: 0xfffcdb,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  trail.frustumCulled = false
  group.add(trail)
  const center = new T.Vector3()
  function path(a: number, p: T.Vector3) {
    p.set(x + 32 * Math.cos(a), 12.8 + 14 * Math.sin(a) ** 2, z + 77 * Math.sin(a))
  }
  motion.push((time) => {
    const angle = ((time + 0.31) * TAU) / 7.3
    path(angle, plane.position)
    const dx = -32 * Math.sin(angle),
      dz = 77 * Math.cos(angle)
    plane.rotation.set(
      -Math.atan2(14 * Math.sin(2 * angle), Math.hypot(dx, dz)),
      Math.atan2(dx, dz),
      0.27 + 0.79 * Math.sin(angle) ** 2,
      'YXZ',
    )
    prop.rotation.z = 106 * time
    for (let i = 0; i <= n; i++) {
      const f = i / n
      path(angle - 0.061 - f * 1.68, center)
      const y = center.y + 0.58 * Math.sin(f * 31) * f,
        width = (0.29 + 1.1 * f) * (1 - f ** 4)
      pos.setXYZ(2 * i, center.x, y - width, center.z)
      pos.setXYZ(2 * i + 1, center.x, y + width, center.z)
    }
    pos.needsUpdate = true
  })
}

// A single dynamic mesh for the whole flock. Banked wing tips lag the
// inner joint and the birds drift out of sync across the formation.
export function flock(group: T.Group, x: number, z: number, sea: boolean, motion: Motion[]) {
  const n = 13
  const geo = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(n * 9 * 3), 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', positions)
  const indices = []
  for (let i = 0; i < n; i++) {
    const j = i * 9
    indices.push(
      j,
      j + 1,
      j + 2,
      j,
      j + 2,
      j + 3,
      j,
      j + 3,
      j + 4,
      j,
      j + 4,
      j + 5,
      j,
      j + 6,
      j + 7,
      j + 6,
      j + 7,
      j + 8,
    )
  }
  geo.setIndex(indices)
  const birds = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ color: sea ? 0xfff5ce : 0x162239, side: T.DoubleSide }),
  )
  birds.frustumCulled = false
  group.add(birds)
  motion.push((time) => {
    const travel = mod(time * (sea ? 13 : 16) + 98, 183) - 89
    birds.position.set(x, 0, z + travel)
    for (let i = 0; i < n; i++) {
      const j = 9 * i,
        k = Math.ceil(i / 2),
        a = time * 6.5 + i * 3.91
      const u = (i % 2 ? 1 : -1) * k * 3.21 + Math.sin(time + i * 12) * 1.1
      const v = -k * 2.4 + Math.sin(i * 1.432) * 2.45
      const h =
        (sea ? 10.6 : 12.9) +
        2 * Math.sin(i * 2.21 + time * 0.86) +
        Math.min(23, Math.max(0, Math.abs(travel + v) - 4) * 0.92)
      positions.setXYZ(j, u, h, v + 0.49)
      positions.setXYZ(j + 1, u - 1.21, h + Math.sin(a - 0.7) * 0.67, v - 0.31)
      positions.setXYZ(j + 2, u - 0.57, h + Math.sin(a) * 0.36, v - 0.18)
      positions.setXYZ(j + 3, u, h - 0.08, v - 0.29)
      positions.setXYZ(j + 4, u + 0.57, h + Math.sin(a) * 0.36, v - 0.18)
      positions.setXYZ(j + 5, u + 1.21, h + Math.sin(a - 0.7) * 0.67, v - 0.31)
      positions.setXYZ(j + 6, u - 0.16, h - 0.18, v - 0.13)
      positions.setXYZ(j + 7, u + 0.16, h - 0.18, v - 0.13)
      positions.setXYZ(j + 8, u, h, v - 0.65)
    }
    positions.needsUpdate = true
  })
}
