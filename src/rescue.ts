import * as T from 'three'
import { helicopter } from './challenges'
import { Shapes, glow, metal, neon, spot, type XYZ } from './geometry'
import { TAU, type Pt } from './math'

// Nose is local -Z. The rotor disc shares the pitch and bank of the
// fuselage, while the pool of light stays on the extraction marker.
export function rescue() {
  const root = new T.Group(),
    ship = new T.Group(),
    main = new T.Group(),
    tail = new T.Group()
  root.add(ship)
  ship.add(main, tail)
  const shell = new Shapes(),
    glass = new Shapes(),
    light = new Shapes()
  const white = 0xfffef7,
    ink = 0x152433,
    orange = 0xf9501c,
    pearl = 0xfff1d3,
    alloy = 0x636f75,
    window = 0x163347
  shell.at(
    0,
    0,
    0,
    0,
    () => {
      shell.round(
        [
          [-3.08, 0.14, 0.116, 0, 0.398],
          [-2.94, 0.655, 0.422, 0, 0.293],
          [-2.493, 0.971, 0.763, 0, 0.18],
          [-1.629, 1.092, 1.012, 0, 0.027],
          [-0.684, 1.129, 1.103],
          [1.4, 1.096, 1.052],
          [2.031, 0.925, 0.778, 0, -0.167],
          [2.663, 0.467, 0.511, 0, -0.334],
          [2.93, 0.245, 0.29, 0, -0.421],
        ],
        orange,
        18,
      )
    },
    Math.PI / 2,
  )
  shell.shell(0, -0.864, -0.028, 1.617, 0.467, 3.811, 0.203, ink)
  shell.shell(0, 0.926, 0.097, 1.79, 0.373, 3.917, 0.141, pearl)
  shell.rod([0, 0.729, 0], [0, 1.749, 0], 0.317, alloy, 0.201, 16)
  shell.rod([0, 0.381, 2.298], [0, 0.985, 7.956], 0.449, orange, 0.21, 16)
  for (const [a, r] of [
    [5.916, 0.313],
    [6.561, 0.284],
    [7.188, 0.235],
  ]) {
    shell.rod(
      [0, 0.776 + (a - 5.916) * 0.105, a],
      [0, 0.812 + (a - 5.916) * 0.105, a + 0.321],
      r,
      pearl,
      r - 0.01,
      16,
    )
  }
  shell.box(0, 0.963, 6.369, 3.125, 0.098, 0.548, pearl, -0.078)
  shell.box(0, 1.651, 7.985, 0.173, 2.766, 0.682, orange, 0.343)
  shell.box(0, 2.873, 8.426, 0.193, 0.314, 0.693, ink, 0.343)
  shell.rod([-0.307, 1.777, 7.98], [0.449, 1.777, 7.98], 0.165, alloy)
  const blades = new Shapes(),
    prop = new Shapes()
  for (let i = 0; i < 4; i++) {
    blades.at(0, 0, 0, (TAU * i) / 4, () => {
      blades.rod([0, 0, 0], [0.958, 0, 0], 0.071, alloy)
      blades.box(3.57, 0.082, 0, 5.81, 0.043, 0.328, ink, 0.126, 0, 0.029)
      blades.box(6.345, 0.161, 0, 0.27, 0.048, 0.332, pearl, 0.126, 0, 0.029)
      blades.box(6.091, 0.158, 0, 0.148, 0.049, 0.331, orange, 0.126, 0, 0.029)
    })
    prop.at(
      0,
      0,
      0,
      0,
      () => {
        prop.box(0, 0.594, 0, 0.052, 1.187, 0.131, ink)
        prop.box(0, 1.096, 0, 0.053, 0.156, 0.131, orange)
      },
      (TAU * i) / 4,
    )
  }
  blades.rod([0, -0.122, 0], [0, 0.13, 0], 0.31, ink, 0.277)
  blades.mesh(main, metal, false, true)
  main.position.y = 1.624
  prop.mesh(tail, metal, false, true)
  tail.position.set(0.426, 1.777, 7.98)
  for (const k of [-1, 1]) {
    const x = k * 1.119
    for (const z of [-1.02, 1.117]) shell.rod([0.658 * k, -0.823, z], [x, -1.467, z], 0.067, ink)
    shell.rod([x, -1.469, -1.994], [x, -1.469, 1.871], 0.089, alloy)
    shell.rod([x, -1.469, -1.994], [x, -1.186, -2.478], 0.084, alloy, 0.051)
    shell.rod([x, -1.469, 1.855], [x, -1.367, 2.11], 0.084, alloy, 0.052)
    shell.rod([k * 0.591, 1.046, -1.167], [k * 0.591, 1.046, 1.673], 0.372, ink, 0.379, 16)
    shell.rod([k * 0.591, 1.046, -0.951], [k * 0.591, 1.046, 1.423], 0.421, orange, 0.398, 16)
    shell.rod([k * 0.574, 1.011, 1.36], [k * 0.591, 1.12, 1.89], 0.281, alloy, 0.312, 16)
    shell.rod([k * 0.591, 1.12, 1.89], [k * 0.592, 1.121, 1.906], 0.269, 0x080c11, 0.267, 16)
    const screen: XYZ[] = [
      [k * 0.042, 0.019, -2.964],
      [k * 0.717, -0.026, -2.735],
      [k * 1.014, 0.34, -2.054],
      [k * 0.771, 0.927, -1.614],
      [k * 0.042, 0.988, -1.823],
    ]
    glass.face(screen, window)
    for (let i = 0; i < screen.length; i++) shell.rod(screen[i], screen[(i + 1) % screen.length], 0.041, ink)
    const side: XYZ[] = [
      [k * 1.047, 0.302, -2.029],
      [k * 0.784, 0.908, -1.582],
      [k * 0.991, 0.836, -0.673],
      [x, -0.012, -0.671],
      [x, -0.114, -1.872],
    ]
    glass.face(side, window)
    for (let i = 0; i < side.length; i++) shell.rod(side[i], side[(i + 1) % side.length], 0.038, ink)
    shell.shell(1.034 * k, -0.022, 0.313, 0.183, 1.684, 1.85, 0.089, pearl)
    shell.box(1.135 * k, 0.422, 0.331, 0.061, 0.621, 1.632, ink)
    glass.box(1.171 * k, 0.425, 0.331, 0.016, 0.518, 1.516, window)
    shell.box(1.196 * k, 0.418, 0.359, 0.046, 0.592, 0.053, ink)
    shell.box(1.142 * k, -0.423, 0.26, 0.027, 0.642, 0.209, 0xe5361f)
    shell.box(1.145 * k, -0.423, 0.26, 0.028, 0.207, 0.642, 0xe5361f)
    shell.box(1.161 * k, -0.147, -0.379, 0.089, 0.063, 0.219, ink)
    shell.rod([0.816 * k, 0.757, -1.656], [0.829 * k, 1.068, -1.924], 0.026, ink)
    const tint = k > 0 ? 0x42ffb0 : 0xff271d
    light.oval(k * 1.229, 0.51, 1.384, 0.116, 0.079, 0.112, tint)
    glow(ship, [k * 1.229, 0.51, 1.384], tint, 2.61, 0.55)
    // Hoist, cable and lower loop on the side facing the extraction point.
    if (k > 0) {
      shell.rod([0.709, 0.841, 0.036], [1.58, 0.956, 0.036], 0.078, ink)
      shell.shell(1.597, 0.762, 0.033, 0.359, 0.342, 0.428, 0.088, alloy)
      shell.rod([1.6, 0.65, 0.03], [1.6, -3.461, 0.03], 0.024, ink)
      shell.rod([1.6, -3.34, 0.03], [1.6, -3.81, 0.03], 0.051, 0xffba46)
    }
  }
  shell.oval(0, -0.973, -2.156, 0.306, 0.3, 0.306, ink)
  light.rod([0, -1.131, -2.198], [0, -1.173, -2.265], 0.2, white, 0.185, 16)
  light.oval(0, 3.035, 8.514, 0.104, 0.086, 0.107, 0xff3e11)
  const blink = glow(ship, [0, 3.042, 8.51], 0xff3612, 3.5, 0.87)
  glow(ship, [0, -1.245, -2.272], white, 3.28, 0.7)
  shell.mesh(ship, metal)
  glass.mesh(ship, metal)
  light.mesh(ship, neon, false, false)
  const beam = new T.Mesh(
    new T.CylinderGeometry(0.127, 2.57, 1, 26, 1, true),
    new T.MeshBasicMaterial({
      color: 0x9cefff,
      opacity: 0.077,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  const floorLight = new T.Mesh(
    new T.PlaneGeometry(7.17, 7.17),
    new T.MeshBasicMaterial({
      map: spot(),
      color: 0xaffaff,
      transparent: true,
      opacity: 0.74,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  floorLight.rotation.x = -Math.PI / 2
  floorLight.position.y = 0.066
  root.add(beam, floorLight)
  const origin = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)
  return {
    root,
    draw(site: Pt, t: number, approach: number) {
      root.position.set(site.x, 0, site.z)
      const f = (1 - approach) ** 2
      const pos = helicopter(t, approach)
      ship.position.set(pos.x, pos.y, pos.z)
      ship.rotation.set(
        -0.048 + 0.061 * f + 0.036 * Math.cos(t * 1.26),
        -0.51 + 0.372 * f + 0.096 * Math.cos(t * 0.88),
        0.046 * Math.sin(t * 1.076) - 0.12 * f,
        'YXZ',
      )
      main.rotation.y = -32 * t
      tail.rotation.x = 116 * t
      blink.material.opacity = Math.max(0, Math.sin(t * 6.81)) ** 10
      origin.set(0, -1.252, -2.239).applyQuaternion(ship.quaternion).add(ship.position)
      beam.position.copy(origin).multiplyScalar(0.5)
      beam.scale.y = origin.length()
      beam.quaternion.setFromUnitVectors(up, origin.normalize())
      beam.material.opacity = 0.087 * approach
      floorLight.material.opacity = 0.63 * approach
    },
  }
}
