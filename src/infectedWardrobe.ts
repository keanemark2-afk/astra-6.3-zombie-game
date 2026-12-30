import { type Shapes, type Color, type XYZ, shade } from './geometry'
import { rng } from './math'
import type { Kind } from './content'

// Curved locks run from the hairline to the nape. Keep hats clear of the
// hair and leave an occasional bare scalp to break up the horde silhouette.
export function hairline(s: Shapes, kind: Kind, variant: number, color: Color) {
  const civilian = kind === 'drifter'
  const long = civilian && variant === 3
  const cap = civilian && (variant === 1 || variant === 4)
  const cropped =
    cap ||
    kind === 'skater' ||
    kind === 'medic' ||
    kind === 'cinder' ||
    kind === 'manager' ||
    kind === 'keeper' ||
    kind === 'conductor' ||
    kind === 'usher'
  if (
    (civilian && variant === 2) ||
    kind === 'brute' ||
    (kind === 'bloater' && variant === 0) ||
    kind === 'shell' ||
    kind === 'warden' ||
    kind === 'shade'
  )
    return
  const r = rng(variant * 271 + kind.length)
  const locks = (a: XYZ, b: XYZ, c: XYZ, d: XYZ, w: number) => {
    const tone = shade(color, 0.81 + r() * 1.14)
    const points: XYZ[] = [],
      triangles: number[] = []
    const longAxis = Math.abs(d[2] - a[2]) > Math.abs(d[1] - a[1])
    const drift = r() * 0.016 - 0.008
    for (let i = 0; i <= 6; i++) {
      const t = i / 6,
        u = 1 - t
      const at = (k: number) => u ** 3 * a[k] + 3 * t * u ** 2 * b[k] + 3 * t * t * u * c[k] + t ** 3 * d[k]
      const x = at(0) + Math.sin(t * 5) * drift,
        y = at(1),
        z = at(2)
      const v = w * (1.15 - 1.14 * t * t)
      const n = i * 4
      for (let j = 0; j < 4; j++) {
        const p = Math.sin(j * Math.PI * 0.5) * v,
          q = Math.cos(j * Math.PI * 0.5) * v * 0.64
        points.push(longAxis ? [x + p, y + q, z] : [x + p, y, z - q])
        if (!i) continue
        const k = (j + 1) % 4
        triangles.push(n - 4 + j, n - 4 + k, n + k, n - 4 + j, n + k, n + j)
      }
    }
    s.surface(points, triangles, tone)
  }
  s.round(
    [
      [0.011, 0.09, 0.061, 0, -0.055],
      [0.049, 0.111, 0.098, 0, -0.024],
      [0.086, 0.105, 0.108, 0, -0.012],
      [0.114, 0.088, 0.093, 0, -0.014],
      [0.137, 0.062, 0.063, -0.008, -0.016],
      [0.145, 0.031, 0.035, -0.01, -0.013],
    ],
    color,
    18,
  )
  if (!cropped) {
    for (let i = 0; i < 47; i++) {
      const x = (r() - 0.5) * 0.195
      const y = 0.089 - x * x * 3.7
      const w = r() * 0.012 + 0.005
      const lean = 0.005 + 0.03 * r()
      locks(
        [x, y, 0.075 - x * x * 3.6],
        [x - lean, y + 0.054 + r() * 0.029, 0.118 - x * x * 4],
        [x - lean, y + 0.045 + r() * 0.037, -0.014 - x * x * 3],
        [x + (r() - 0.5) * 0.083, y + 0.009 + r() * 0.046, -0.071 - r() * 0.053],
        w,
      )
    }
    for (let i = 0; i < 9; i++) {
      const x = -0.079 + r() * 0.078
      locks(
        [x + 0.049, 0.119, 0.048],
        [x + 0.02, 0.106, 0.093 - x * x * 4],
        [x, 0.085, 0.112 - x * x * 4],
        [x + 0.009 - r() * 0.017, 0.028 + r() * 0.048, 0.117 - x * x * 4],
        0.002 + r() * 0.005,
      )
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < (long ? 19 : 9); i++) {
      const t = r(),
        z = 0.06 - t * 0.16,
        x = side * (0.115 - 2.9 * z * z)
      const end = long ? -0.139 - r() * 0.18 : -0.022 - t * 0.089
      locks(
        [x * 0.77, 0.094, z],
        [x, 0.052, z + 0.011],
        [x + side * (0.007 + r() * 0.017), end * 0.54, z - 0.009],
        [x + side * (long ? 0.023 : 0.003), end, z - 0.038 - r() * 0.03],
        long ? 0.012 + r() * 0.014 : 0.009 + r() * 0.006,
      )
    }
  }
}

export function collar(s: Shapes, cloth: Color, skin: Color, kind: Kind, variant: number) {
  const civilian = kind === 'drifter'
  const dark = shade(cloth, 0.48)
  const edge = shade(cloth, 1.41)
  // Neck and two bands of muscle join the jaw to the clavicles.
  s.round(
    [
      [0.46, 0.111, 0.089, 0, 0.012],
      [0.555, 0.083, 0.081, 0, 0.012],
      [0.618, 0.065, 0.064, 0, 0.033],
      [0.686, 0.063, 0.062, 0, 0.045],
    ],
    shade(skin, 0.68),
  )
  for (const side of [-1, 1])
    s.rod([side * 0.021, 0.524, 0.092], [side * 0.072, 0.701, 0.045], 0.014, shade(skin, 0.77), 0.007)
  const shirt = (civilian && [0, 2, 4, 5].includes(variant)) || kind === 'manager' || kind === 'usher'
  if (shirt) {
    for (const k of [-1, 1]) {
      s.face(
        [
          [k * 0.003, 0.411, 0.179],
          [k * 0.084, 0.578, 0.103],
          [k * 0.165, 0.499, 0.133],
          [k * 0.132, 0.39, 0.165],
        ],
        edge,
      )
      s.face(
        [
          [k * 0.041, 0.437, 0.168],
          [k * 0.133, 0.388, 0.166],
          [k * 0.146, 0.362, 0.136],
        ],
        dark,
      )
      s.rod([k * 0.081, 0.559, 0.076], [k * 0.073, 0.578, -0.052], 0.031, cloth)
    }
    s.face(
      [
        [-0.075, 0.537, 0.13],
        [0, 0.407, 0.182],
        [0.078, 0.531, 0.135],
        [0, 0.568, 0.11],
      ],
      shade(skin, 0.56),
    )
    s.box(0, 0.182, 0.156, 0.019, 0.43, 0.012, dark, 0.061)
    for (let j = 0; j < 4; j++)
      s.oval(0, 0.059 + j * 0.094, 0.159 + j * 0.006, 0.008, 0.008, 0.005, 0xab9e92, true)
    s.box(-0.112, 0.316, 0.15, 0.108, 0.097, 0.013, dark, -0.026, -0.33, -0.04)
    s.box(-0.112, 0.356, 0.156, 0.116, 0.024, 0.018, edge, 0, -0.33, -0.04)
    if (variant === 0 || kind === 'manager') {
      s.box(-0.112, 0.397, 0.153, 0.109, 0.036, 0.013, 0xd9c29c, 0, -0.33, -0.087)
      for (let j = 0; j < 2; j++)
        s.box(-0.112, 0.389 + 0.011 * j, 0.162, 0.072 - j * 0.027, 0.004, 0.003, 0x312c2d, 0, -0.33, -0.087)
    }
  } else {
    s.round(
      [
        [0.498, 0.134, 0.101, 0, 0.023],
        [0.555, 0.123, 0.093, 0, 0.015],
        [0.568, 0.113, 0.09, 0, 0.013],
      ],
      dark,
    )
  }
  if (!civilian) return
  if (variant === 1 || variant === 4) {
    // Buckled work overalls, with a utility pocket and pen.
    const denim = variant === 1 ? 0x344358 : 0x694c39
    s.round(
      [
        [-0.086, 0.218, 0.169],
        [0.145, 0.216, 0.161],
        [0.221, 0.233, 0.168],
      ],
      denim,
    )
    s.shell(0, 0.263, 0.165, 0.243, 0.185, 0.024, 0.026, denim)
    s.box(-0.007, 0.271, 0.179, 0.149, 0.096, 0.009, shade(denim, 1.4))
    s.rod([0.04, 0.309, 0.183], [0.04, 0.351, 0.18], 0.006, 0xb7b5b3)
    for (const k of [-1, 1]) {
      s.box(k * 0.141, 0.427, 0.134, 0.054, 0.321, 0.031, denim, -0.18, k * 0.21, -k * 0.34)
      s.box(k * 0.151, 0.526, -0.025, 0.062, 0.104, 0.26, denim, 0, 0, k * 0.17)
      s.box(k * 0.121, 0.382, -0.161, 0.063, 0.395, 0.031, denim, -0.113, 0, -k * 0.19)
      s.box(k * 0.108, 0.352, 0.171, 0.055, 0.037, 0.015, 0xc49955)
      s.box(k * 0.108, 0.352, 0.181, 0.037, 0.019, 0.003, 0x37323c)
    }
  }
  if (variant === 2) {
    // Loose tie with a frayed tip over the torn front of the shirt.
    s.shell(0, 0.426, 0.184, 0.055, 0.062, 0.035, 0.012, 0x4e2224)
    s.face(
      [
        [0.018, 0.41, 0.188],
        [-0.021, 0.401, 0.187],
        [-0.086, 0.144, 0.177],
        [-0.009, 0.158, 0.189],
      ],
      0x552633,
    )
    s.face(
      [
        [-0.086, 0.144, 0.177],
        [-0.047, 0.092, 0.165],
        [-0.009, 0.158, 0.189],
      ],
      0x4e1e27,
    )
    for (let i = 0; i < 4; i++) {
      const x = -0.011 - i * 0.01,
        y = 0.344 - i * 0.055
      s.rod(
        [x - 0.024 - i * 0.003, y + 0.012, 0.191],
        [x + 0.022 + i * 0.004, y - 0.009, 0.193],
        0.004,
        0xb49065,
        0.005,
        4,
      )
    }
  }
  if (variant === 3) {
    // A linen scarf with an asymmetric hanging tail.
    s.round(
      [
        [0.445, 0.156, 0.143, 0, 0.04],
        [0.53, 0.177, 0.139, 0, 0.046],
        [0.592, 0.131, 0.11, 0, 0.017],
      ],
      0x5a2433,
    )
    s.oval(-0.107, 0.471, 0.108, 0.078, 0.056, 0.071, 0x77233a)
    s.face(
      [
        [-0.15, 0.486, 0.162],
        [-0.069, 0.456, 0.179],
        [-0.094, 0.118, 0.182],
        [-0.15, 0.179, 0.13],
      ],
      0x6e2133,
    )
  }
  if (variant === 5) {
    for (const k of [-1, 1]) {
      s.box(0, 0.253, k * 0.163, 0.067, 0.653, 0.022, 0x393731, 0, 0, -0.53)
      s.box(0.145, 0.511, k * 0.099, 0.075, 0.106, 0.211, 0x393731)
    }
    s.shell(-0.171, 0.102, 0.099, 0.184, 0.2, 0.151, 0.031, 0x5a472f)
    s.box(-0.172, 0.14, 0.178, 0.174, 0.066, 0.019, 0x7e633d)
    s.box(-0.165, 0.092, 0.19, 0.034, 0.109, 0.013, 0x383832)
  }
}

// The heel and toe are separate in profile, with a scuffed welt, laces,
// and a higher cuff. The whole boot rotates about the ankle.
export function boot(s: Shapes, variant: number, skater: boolean, cloth: Color, eyes: Color) {
  const leather = [0x352923, 0x241f20, 0x534336, 0x29272e, 0x543425, 0x3f382b][variant]
  const sole = 0x16151a
  s.round(
    [
      [-0.094, 0.074, 0.154, 0, 0.06],
      [-0.078, 0.078, 0.157, 0, 0.062],
      [-0.066, 0.076, 0.154, 0, 0.064],
    ],
    sole,
  )
  s.round(
    [
      [-0.068, 0.074, 0.151, 0, 0.064],
      [-0.035, 0.073, 0.148, 0, 0.062],
      [-0.017, 0.068, 0.119, 0, 0.041],
      [0.022, 0.06, 0.077],
      [0.091, 0.064, 0.071],
    ],
    leather,
  )
  s.round(
    [
      [0.049, 0.068, 0.077],
      [0.086, 0.069, 0.077],
      [0.094, 0.064, 0.072],
    ],
    shade(leather, 1.44),
  )
  for (let i = 0; i < 4; i++) {
    const y = -0.016 + 0.015 * i,
      z = 0.15 - i * 0.025
    s.rod([-0.037, y, z], [0.037, y + 0.007, z - 0.008], 0.004, 0x80766a, 0.003, 4)
  }
  if (skater) {
    s.box(0, -0.014, 0.063, 0.164, 0.059, 0.313, cloth)
    for (const dz of [-0.035, 0.14]) {
      s.rod([-0.082, -0.078, dz], [0.082, -0.078, dz], 0.043, eyes, 0.043, 8)
    }
  }
}

export function hand(s: Shapes, side: number, skin: Color, variant: number, leap: boolean, eyes: Color) {
  const r = rng(1937 + variant * 121 + side * 3)
  s.round(
    [
      [-0.098, 0.051, 0.024, 0, 0.003],
      [-0.067, 0.056, 0.032],
      [-0.021, 0.042, 0.03],
      [0.015, 0.038, 0.034],
    ],
    skin,
    9,
  )
  s.oval(-0.036 * side, -0.045, 0.008, 0.027, 0.039, 0.025, shade(skin, 0.85))
  s.rod([-0.036 * side, -0.034, 0.011], [-0.074 * side, -0.073, 0.045], 0.017, skin, 0.013, 6)
  s.rod([-0.074 * side, -0.073, 0.045], [-0.069 * side, -0.107, 0.058], 0.014, skin, 0.01, 6)
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * 0.024 * side
    const length = [0.045, 0.05, 0.043, 0.033][j]
    const knuckle: XYZ = [x, -0.088, 0.002]
    const joint: XYZ = [x * (1.28 + r() * 0.31), -0.09 - length, 0.008 + 0.027 * r()]
    const distal: XYZ = [joint[0] * 1.07, joint[1] - length * 0.45, joint[2] + 0.025]
    const tip: XYZ = [joint[0] * 1.04, distal[1] + 0.007, distal[2] + 0.021]
    s.rod([x * 0.53, -0.014, -0.027], [x, -0.092, -0.017], 0.004, shade(skin, 0.76), 0.005, 4)
    s.rod(knuckle, joint, 0.013, skin, 0.011, 6)
    s.oval(...joint, 0.012, 0.012, 0.012, shade(skin, 0.81), true)
    s.rod(joint, distal, 0.011, skin, 0.009, 5)
    s.rod(distal, tip, 0.01, shade(skin, 0.76), 0.008, 5)
    s.rod(
      [distal[0], distal[1] - 0.008, distal[2]],
      [tip[0], tip[1] - 0.005, tip[2] + 0.006],
      0.006,
      0x625347,
      0.003,
      5,
    )
    if (leap) {
      const claw: XYZ = [x * 2.8, joint[1] - 0.15, joint[2] + 0.086]
      s.rod(joint, claw, 0.021, 0xe9d6b0, 0.009, 5)
      s.rod(claw, [claw[0], claw[1] - 0.03, claw[2] + 0.045], 0.012, eyes, 0.001, 5)
    }
  }
}
