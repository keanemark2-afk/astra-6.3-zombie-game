import * as T from 'three'
import { Shapes, metal, neon, panel, type XYZ } from './geometry'
import { TAU } from './math'

// Independent axles for the steerable front wheels and rear tandem.
// The armored hull sits above the wheel arches rather than intersecting them.
export const axles = [-1.752, 0.84, 1.911]
const dark = 0x121923,
  tire = 0x0b0f15,
  edge = 0x57616b,
  steel = 0x9eabb1,
  white = 0xffffff,
  amber = 0xff9a23
const wheel = new Shapes()
wheel.rod([-0.162, 0, 0], [0.162, 0, 0], 0.451, tire, 0.451, 32)
for (let i = 0; i < 32; i++) {
  wheel.at(
    0,
    0,
    0,
    0,
    () => {
      for (const k of [-1, 1]) wheel.box(k * 0.088, 0.455, 0, 0.187, 0.047, 0.075, 0x1c2126, 0, 0.23 * k)
    },
    (TAU * i) / 32,
  )
}
for (const k of [-1, 1]) {
  for (const [x, r, c] of [
    [0.165, 0.402, dark],
    [0.176, 0.322, tire],
    [0.185, 0.305, edge],
    [0.196, 0.258, dark],
    [0.21, 0.119, steel],
    [0.223, 0.093, edge],
  ])
    wheel.rod([k * (x - 0.018), 0, 0], [k * x, 0, 0], r, c, r, 28)
  for (let j = 0; j < 12; j++)
    wheel.at(
      0,
      0,
      0,
      0,
      () => {
        wheel.box(k * 0.198, 0.182, 0, 0.019, 0.186, 0.045, edge)
        wheel.box(k * 0.217, 0.222, 0, 0.016, 0.032, 0.033, steel)
        wheel.box(k * 0.195, 0.286, 0, 0.026, 0.023, 0.03, steel)
      },
      (TAU * j) / 12,
    )
}
export const haulerTire = wheel.geometry()

export function hauler(glass: T.Material, plate: T.Texture) {
  const body = new T.Group(),
    frame = new Shapes(),
    painted = new Shapes(),
    light = new Shapes(),
    windows = new Shapes(),
    brake = new Shapes(),
    reverse = new Shapes(),
    kit = new Shapes()
  const cab = (k: number, y: number, z: number): XYZ => [k * (1.022 - (0.176 * (y - 1.335)) / 0.635), y, z]
  frame.shell(0, 0.614, 0, 1.563, 0.503, 5.19, 0.121, dark)
  for (const z of axles) {
    frame.rod([-0.93, 0.474, z], [0.93, 0.474, z], 0.103, dark)
    frame.oval(0, 0.473, z, 0.238, 0.202, 0.219, edge)
  }
  painted.shell(0, 1.163, 0, 2.117, 0.372, 5.302, 0.105, white)
  painted.shell(0, 0.807, -0.455, 2.068, 0.514, 1.39, 0.078, white)
  painted.shell(0, 1.99, -0.25, 1.82, 0.128, 1.686, 0.053, white)
  // Two windshields set into a sloped armored cab with an external cage.
  for (const k of [-1, 1]) {
    const x = k * 1.07
    const a = cab(k, 1.326, -1.465),
      b = cab(k, 1.97, -1.052),
      c = cab(k, 1.97, 0.525),
      d = cab(k, 1.326, 0.574)
    const pane = [a, b, c, d]
    windows.face(pane, 0x1b2a3e)
    for (let i = 0; i < 4; i++) painted.rod(pane[i], pane[(i + 1) % 4], 0.054, white)
    frame.rod(cab(k, 1.321, -0.307), cab(k, 1.963, -0.307), 0.052, dark)
    windows.face([a, b, [0, 1.97, -1.052], [0, 1.326, -1.465]], 0x1b2a3e)
    for (let j = 0; j < 3; j++) {
      const q = cab(k, 1.419 + 0.145 * j, 0)
      frame.rod([q[0] * 1.023, q[1], -0.282], [q[0] * 1.023, q[1], 0.534], 0.023, edge)
      const y = 1.418 + 0.126 * j,
        z = -1.489 + 0.081 * j
      frame.rod([0, y, z], [k * (1 - 0.034 * j), y, z], 0.013, dark)
    }
    frame.rod(a, [k * 1.212, 1.586, -1.24], 0.036, edge)
    frame.shell(1.203 * k, 1.629, -1.132, 0.172, 0.272, 0.145, 0.046, dark)
    frame.box(k * 1.202, 1.639, -1.057, 0.142, 0.205, 0.012, steel)
    // Stepped fender lips and recessed fasteners.
    for (const z of axles) {
      const lip = [
        [-0.526, 0.497],
        [-0.491, 0.726],
        [-0.242, 0.973],
        [0.242, 0.973],
        [0.491, 0.726],
        [0.526, 0.497],
      ]
      for (let i = 1; i < lip.length; i++) {
        const [u, v] = lip[i - 1],
          [r, h] = lip[i]
        const A: XYZ = [1.163 * k, v, z + u],
          B: XYZ = [1.163 * k, h, z + r]
        frame.rod(A, B, 0.043, dark, 0.043, 6)
        frame.face([A, B, [0.807 * k, h, z + r], [0.807 * k, v, z + u]], edge)
        frame.rod(A, [1.206 * k, v, z + u], 0.014, steel)
      }
    }
    frame.box(x, 0.533, -0.446, 0.222, 0.081, 1.294, dark)
    frame.rod([x, 0.461, -1.121], [x, 0.461, 0.157], 0.038, steel)
    for (let j = 0; j < 4; j++) frame.box(x, 0.57, -0.979 + 0.328 * j, 0.157, 0.016, 0.092, amber)
    for (const z of [-0.979, -0.29, 0.121]) frame.box(x, 0.965, z, 0.022, 0.685, 0.016, dark)
    for (const z of [-0.451, 0.027]) frame.shell(x, 1.219, z, 0.049, 0.042, 0.183, 0.014, dark)
    for (const z of [-2.304, -1.568, -1.201, 0.389, 1.147, 2.444]) {
      frame.box(x, 1.114, z, 0.037, 0.086, 0.086, dark)
      frame.rod([x, 1.114, z], [x * 1.026, 1.114, z], 0.016, steel)
    }
    frame.box(x, 1.233, -2.18, 0.062, 0.067, 0.182, dark)
    light.box(x * 1.028, 1.241, -2.18, 0.014, 0.045, 0.137, amber)
    frame.rod([k * 0.928, 1.31, 0.729], [k * 0.928, 1.937, 0.672], 0.067, dark)
    frame.rod([k * 0.928, 1.31, 1.901], [k * 0.928, 1.937, 0.672], 0.063, dark)
    painted.shell(k * 0.976, 1.487, 1.654, 0.164, 0.392, 2.054, 0.047, white)
    frame.box(k * 0.977, 1.699, 1.655, 0.183, 0.042, 2.049, dark)
    for (let j = 0; j < 7; j++) frame.box(x, 1.489, 0.859 + 0.263 * j, 0.027, 0.219, 0.162, edge)
    frame.shell(0.485 * k, 1.506, 1.967, 0.716, 0.39, 1.082, 0.059, dark)
    for (const z of [1.621, 2.31]) frame.box(k * 0.486, 1.709, z, 0.746, 0.048, 0.081, 0xd9892e)
    // Push bars and removable plough extensions.
    frame.rod([0.536 * k, 0.457, -2.763], [0.582 * k, 1.342, -2.752], 0.073, dark)
    frame.rod([0.616 * k, 0.556, -2.794], [1.072 * k, 0.66, -2.677], 0.062, edge)
    kit.box(k * 0.569, 0.439, -2.794, 1.136, 0.394, 0.084, edge, 0.201, k * 0.139)
    kit.box(k * 0.57, 0.254, -2.843, 1.175, 0.06, 0.101, amber, 0, k * 0.139)
    frame.shell(k * 0.846, 1.101, -2.619, 0.423, 0.314, 0.164, 0.042, dark)
    for (const x of [0.747, 0.931]) {
      frame.rod([x * k, 1.122, -2.668], [x * k, 1.122, -2.715], 0.079, steel, 0.079, 20)
      light.rod([x * k, 1.122, -2.715], [x * k, 1.122, -2.719], 0.061, 0xfff5ca, 0.061, 20)
    }
    light.box(k * 0.854, 0.986, -2.703, 0.253, 0.024, 0.018, amber)
    for (let j = 0; j < 3; j++) {
      const y = 0.821 + j * 0.155
      brake.box(k * 0.907, y, 2.704, 0.173, 0.098, 0.039, 0xff240e)
      frame.box(k * 0.907, y, 2.673, 0.24, 0.14, 0.031, dark)
    }
    reverse.box(k * 0.664, 0.85, 2.704, 0.152, 0.061, 0.024, white)
    frame.rod([k * 0.655, 0.517, 2.415], [k * 0.655, 0.517, 2.774], 0.091, steel)
    frame.rod([k * 0.655, 0.517, 2.766], [k * 0.655, 0.517, 2.779], 0.072, tire)
    for (let j = 0; j < 5; j++)
      frame.box(k * 0.532, 1.366, -2.361 + j * 0.132, 0.321, 0.055, 0.078, dark, -0.157)
  }
  frame.shell(0, 1.043, -2.63, 1.231, 0.56, 0.134, 0.039, tire)
  for (let i = -5; i <= 5; i++) frame.box(i * 0.099, 1.043, -2.716, 0.052, 0.442, 0.042, edge)
  for (const y of [0.693, 1.217]) frame.rod([-1.09, y, -2.781], [1.09, y, -2.781], 0.043, dark)
  frame.shell(0, 0.635, -2.667, 2.207, 0.267, 0.293, 0.108, dark)
  frame.rod([0, 1.308, -1.465], [0, 1.972, -1.051], 0.043, dark)
  frame.rod([-0.938, 1.957, 0.676], [0.938, 1.957, 0.676], 0.063, dark)
  frame.shell(0, 2.081, -0.99, 1.641, 0.138, 0.186, 0.038, dark)
  for (let j = -7; j <= 7; j++)
    light.box(j * 0.101, 2.084, -1.088, 0.071, 0.057, 0.012, j % 4 ? 0xffe3ab : amber)
  frame.box(0, 1.354, 1.62, 1.931, 0.065, 2.092, dark)
  windows.face(
    [
      [-0.836, 1.321, 0.576],
      [-0.836, 1.972, 0.524],
      [0.836, 1.972, 0.524],
      [0.836, 1.321, 0.576],
    ],
    0x1b2a3e,
  )
  frame.shell(0, 0.663, 2.659, 2.184, 0.222, 0.286, 0.051, dark)
  painted.shell(0, 1.212, 2.6, 1.946, 0.863, 0.158, 0.068, white)
  frame.box(0, 1.521, 2.689, 1.353, 0.051, 0.023, dark)
  panel(body, plate, 0, 1.14, 2.689, 1.119, 0.268)
  frame.mesh(body, metal)
  windows.mesh(body, glass, false)
  light.mesh(body, neon, false, false)
  return {
    body,
    beaconIndex: -1,
    armor: kit.geometry(),
    paint: painted.geometry(),
    brake: brake.geometry(),
    reverse: reverse.geometry(),
  }
}
