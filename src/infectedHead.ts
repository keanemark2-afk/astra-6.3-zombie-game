import * as T from 'three'
import { type Color, type Shapes, type XYZ, shade } from './geometry'
import { clamp, mix, rng } from './math'

// Horizontal skull sections, from crown to chin. Width, face and occiput
// measured from the ears. The extra rings around the orbit, nose and lips
// support muscle contours without subdividing the back of the head.
const skull = [
  [3, 3, 0, -3],
  [9, 57, 47, -92],
  [27, 115, 103, -156],
  [58, 160, 155, -205],
  [91, 190, 184, -228],
  [133, 211, 202, -244],
  [166, 220, 210, -247],
  [192, 225, 213, -246],
  [211, 228, 214, -244],
  [222, 227, 212, -242],
  [233, 226, 208, -239],
  [245, 224, 206, -235],
  [254, 223, 205, -232],
  [264, 222, 204, -230],
  [278, 221, 206, -227],
  [295, 220, 207, -222],
  [309, 219, 210, -216],
  [325, 218, 213, -210],
  [342, 217, 214, -201],
  [353, 214, 214, -193],
  [362, 211, 213, -188],
  [372, 209, 213, -180],
  [382, 207, 215, -170],
  [391, 205, 219, -157],
  [403, 204, 221, -138],
  [417, 202, 223, -114],
  [428, 201, 224, -93],
  [437, 200, 222, -77],
  [448, 199, 218, -58],
  [466, 196, 215, -40],
  [483, 194, 215, -19],
  [495, 192, 216, -8],
  [506, 188, 217, 3],
  [521, 178, 215, 18],
  [540, 163, 213, 37],
  [561, 142, 212, 59],
  [581, 119, 211, 82],
  [597, 95, 207, 103],
  [611, 66, 196, 127],
  [618, 38, 182, 142],
  [621, 2, 162, 160],
]
const mm = 0.000468
const section = [
  0,
  0.052,
  0.101,
  0.148,
  0.194,
  0.243,
  0.293,
  0.345,
  0.394,
  0.441,
  0.485,
  0.535,
  0.586,
  0.651,
  0.733,
  0.826,
  0.945,
  1.08,
  1.24,
  1.4,
  1.57,
  1.78,
  2.02,
  2.28,
  2.55,
  2.84,
  Math.PI,
]
const angles = [
  ...section
    .slice(1, -1)
    .reverse()
    .map((a) => -a),
  ...section,
]
const bell = (v: number) => Math.exp(-v * v)
const smooth = (t: number) => {
  const v = clamp(t, 0, 1)
  return v * v * (3 - 2 * v)
}
const localY = (row: number) => 0.018 + (254 - row) * mm
const hinge: XYZ = [0, -0.009, -0.019]
export const jawHinge = hinge
export type Face = { start: number; uv: number[]; weight: number[] }

// Build a continuous, indexed cranium and mandible. The jaw shares skin
// with both cheeks. A cut through the lips leaves room for the dental arches.
export function sculpt(s: Shapes, variant: number, skin: Color, eyes: Color, masked: boolean) {
  const face = variant % 4
  const [cx, cy, eyeSep, mouth, width] = [
    [321, 252, 103, 467, 1],
    [946, 255, 104, 477, 0.934],
    [322, 875, 102, 458, 0.966],
    [946, 879, 106, 473, 1.036],
  ][face]
  const start = s.vertices
  const points: XYZ[] = [],
    triangles: number[] = [],
    uv: number[] = [],
    weight: number[] = []
  const n = angles.length
  for (const [row, radius, front, back] of skull) {
    const base = points.length
    for (let i = 0; i < n; i++) {
      const theta = angles[i],
        f = Math.cos(theta),
        lateral = Math.sin(theta)
      const x = radius * lateral,
        u = Math.abs(x)
      const jawBlend = smooth((row - 353) / 193)
      const y = row
      const center = (front + back) / 2
      let z = center + (f > 0 ? (front - center) * f ** 0.78 : (center - back) * f)
      if (f > 0) {
        const ridge = (x: number, y0: number, w: number, h: number) => bell((u - x) / w) * bell((y - y0) / h)
        // Glabella, supraorbital arch, recessed eyes with convex corneas,
        // cheekbones, hollows and the sides of the nasal bridge.
        const orbit = ridge(101, 254, 59, 32)
        z +=
          smooth(f * 3) *
          (21 * ridge(83, 215 - 0.125 * (u - 80), 84, 24) +
            11 * ridge(12, 231, 38, 39) -
            42 * orbit +
            19 * ridge(101, 254, 31, 16) -
            10 * ridge(165, 238, 38, 52) +
            17 * ridge(134, 309, 48, 31) -
            (face === 2 ? 41 : 30) * ridge(145, 403, 53, 57) +
            31 * ridge(0, 307, 29, 63) +
            42 * ridge(0, 352, 32, 30) +
            19 * ridge(39, 348, 22, 19) -
            13 * ridge(31, 364, 14, 10) -
            9 * ridge(0, 387, 13, 22) -
            10 * ridge(62 + (y - 355) * 0.33, 404, 10, 60) +
            12 * ridge(0, 425, 72, 12) +
            11 * ridge(0, 509, 70, 15) -
            8 * ridge(0, 530, 60, 13) +
            9 * ridge(0, 569, 57, 36))
      }
      const lip = clamp(1 - (u / 77) ** 3, 0, 1)
      const tucked = row > 437 && row < 495 && f > 0
      if (tucked) z -= lip * 48
      if ((row === 437 || row === 495) && f > 0) z -= lip * 4
      // Taper the opening to the corners. Only the lower lip follows
      // the full rotation of the mandible.
      const corner = bell((u - 77) / 24) * smooth(f * 3)
      const arc = corner * (22 * bell((y - 437) / 32) - 13 * bell((y - 495) / 21))
      const y3 = localY(row + arc)
      z -= 8 * corner * bell((y - 464) / 32)
      points.push([x * mm * width * (1 - (face === 1 ? 0.074 : 0) * jawBlend), y3, z * mm])
      const side = theta < 0 ? -1 : 1
      const eyeLine = bell((y - 254) / 78)
      const mouthLine = bell((y - 467) / 76)
      const tx = cx + side * u * (1 + eyeLine * (eyeSep / 101 - 1) - 0.037 * smooth((u - 145) / 55))
      const ty = (face > 1 ? 627 : 0) + y + ((cy % 627) - 254) * eyeLine + (mouth - 467) * mouthLine
      uv.push(tx / 1254, 1 - ty / 1254, smooth((f - 0.01) / 0.5))
      const freeJaw = smooth((y - 437) / 58)
      weight.push(mix(jawBlend, freeJaw, smooth((f - 0.45) * 3) * (1 - 0.88 * corner)))
      if (!base) continue
      const j = (i + 1) % n,
        mid = (theta + angles[j]) / 2
      if (!masked && f > 0 && row > 437 && row <= 495 && Math.abs(mid) < 0.394) continue
      triangles.push(base - n + i, base + i, base + j, base - n + i, base + j, base - n + j)
    }
  }
  s.surface(points, triangles, skin)
  // The cornea has its own specular point. Keep a dark limbus around the
  // iris and use the class colour at its centre for identification at range.
  for (const side of [-1, 1]) {
    const x = side * 101 * mm * width,
      y = localY(254)
    s.oval(x, y, 0.0806, 0.0179, 0.0089, 0.0095, 0x897456, false, 0, side * 0.21, side * 0.09)
    s.oval(x, y, 0.086, 0.0076, 0.0079, 0.0066, eyes)
    s.oval(x, y, 0.0923, 0.003, 0.0034, 0.0011, 0x120f12)
    s.oval(x - 0.002, y + 0.0024, 0.0934, 0.0019, 0.0016, 0.0011, shade(0xfffce2, 4), true)
    // Helix, concha and lobule.
    s.oval(
      0.105 * width * side,
      -0.013,
      -0.007,
      0.018,
      0.039,
      0.021,
      shade(skin, 0.75),
      false,
      -0.24,
      0,
      side * -0.23,
    )
    s.oval(
      0.111 * width * side,
      -0.012,
      0.006,
      0.011,
      0.025,
      0.009,
      shade(skin, 0.32),
      false,
      -0.26,
      side * 0.38,
      side * -0.18,
    )
    s.rod([0.112 * width * side, -0.021, 0.013], [0.108 * width * side, -0.006, 0.013], 0.004, skin, 0.003)
  }
  if (!masked) {
    s.oval(0, -0.084, 0.062, 0.049, 0.044, 0.028, 0x10070c)
    teeth(s, variant, false)
  }
  return { start, uv, weight }
}

function teeth(s: Shapes, variant: number, lower: boolean) {
  const random = rng(1731 + variant * 739 + Number(lower))
  const dir = lower ? -1 : 1
  const y = localY(lower ? 495 : 437)
  for (let j = -4; j < 4; j++) {
    const k = j + 0.5
    const x = k * 0.0089
    const z = (lower ? 0.0955 : 0.098) - x * x * 10.1
    const u = Math.abs(k)
    s.oval(x, y + 0.003 * dir, z - 0.006, 0.009, 0.008, 0.008, 0x4a2022, true)
    if ((variant === 2 && j === 0) || (variant % 3 === 0 && j === -3)) continue
    const length = 0.0088 + 0.0039 * random() + (u === 2.5 ? 0.003 : 0)
    const w = (lower ? 0.0038 : 0.0044) * (0.91 + 0.13 * random())
    s.at(
      x,
      y - 0.0005 * dir,
      z,
      x * 14,
      () => {
        const tooth = shade(0xdac59a, 0.57 + random() * 0.39)
        const h = length * dir
        const rings: [number, number, number][] = [
          [-h, w * 0.72, 0.0017],
          [-h * 0.8, w, 0.0025],
          [-h * 0.21, w, 0.0032],
          [0.004 * dir, w * 0.68, 0.0028],
        ]
        s.round(lower ? rings.reverse() : rings, tooth, 7)
      },
      0.13 * dir,
      (random() - 0.5) * 0.29,
    )
  }
}
export function mandible(s: Shapes, variant: number, masked: boolean) {
  if (masked) return
  s.at(-hinge[0], -hinge[1], -hinge[2], 0, () => {
    s.oval(0, -0.105, 0.064, 0.043, 0.02, 0.033, 0x180911)
    s.oval(0, -0.094, 0.066, 0.027, 0.0095, 0.025, 0x692435)
    teeth(s, variant, true)
  })
}

export function bindFace(geo: T.BufferGeometry, face: Face, jaw: number, idx: number[], weights: number[]) {
  const data = new Float32Array(geo.getAttribute('position').count * 3)
  data.set(face.uv, face.start * 3)
  const uv = Uint16Array.from(data, (v) => Math.round(65535 * clamp(v, 0, 1)))
  geo.setAttribute('complexion', new T.Uint16BufferAttribute(uv, 3, true))
  for (const [j, v] of face.weight.entries()) {
    const k = 4 * (face.start + j)
    idx[k + 1] = jaw
    weights[k] = 1 - v
    weights[k + 1] = v
  }
}
