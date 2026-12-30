import { hairline, collar, hand, boot } from './infectedWardrobe'
import { leg, pelvis, lean, running, thighLength, shinLength } from './gait'
import { lifetime } from './tumble'
import * as T from 'three'
import { isBoss, INFECTION, type Kind } from './content'
import { type Zombie } from './game'
import { collapse, flinch, hitDuration, lift, plated } from './reactions'
import { clamp, rng } from './math'
import { Shapes, shade, spot, type Color, type XYZ } from './geometry'
import { daylight, tint } from './lighting'
import { sculpt, mandible, jawHinge, bindFace, type Face } from './infectedHead'
import { infectedMaterial, edgeLight, fillLight, bloodEffects } from './infectedMaterial'

interface Part {
  parent: number
  offset: XYZ
  position: XYZ
}
interface Skin {
  geometry: T.BufferGeometry
  parts: Part[]
}
const pitchBlack = 0x150f1a,
  red = 0x721924,
  deep = 0x401324,
  ivory = 0xddcc9c
const clothes = [
  [0x328989, 0x363743, 0x899a79],
  [0xac4531, 0x343542, 0x9ca389],
  [0xd0ad83, 0x3e4956, 0x899985],
  [0x655c8c, 0x353443, 0x879074],
  [0x27758b, 0x433b43, 0xa6977d],
  [0x8c884d, 0x273c52, 0x99a886],
]
const skins = new Map<string, Skin>()
const skinTag = (z: Zombie) => z.kind + '-' + ((z.id - 1) % (z.kind === 'drifter' ? 6 : isBoss(z.kind) ? 1 : 2))

function buildSkin(kind: Kind, variant: number): Skin {
  const leap = kind === 'leaper',
    siren = kind === 'siren',
    sprint = kind === 'sprinter',
    usher = kind === 'usher',
    boss = kind === 'manager',
    fat = kind === 'brute' || boss || kind === 'shell' || kind === 'keeper' || kind === 'warden',
    spit = kind === 'bloater'
  const [top, trousers, face] = clothes[variant]
  const cloth =
    kind === 'warden'
      ? 0x164d69
      : kind === 'conductor'
        ? 0x9c1320
        : kind === 'shade'
          ? 0x39214e
          : kind === 'cinder'
            ? 0xea6220
            : kind === 'siphon'
              ? 0x850f4f
              : kind === 'medic'
                ? 0x2e978b
                : kind === 'shell'
                  ? 0x25446b
                  : kind === 'keeper'
                    ? 0x54652c
                    : kind === 'headliner'
                      ? 0x7c3098
                      : kind === 'skater'
                        ? 0xfb4678
                        : leap
                          ? 0x115561
                          : siren
                            ? 0x571456
                            : usher
                              ? 0xd32e44
                              : boss
                                ? 0x761822
                                : kind === 'brute'
                                  ? 0x41465b
                                  : sprint
                                    ? 0xea5623
                                    : spit
                                      ? 0x769637
                                      : top
  const fabric = shade(cloth, 0.66),
    skin = leap ? 0x72a69b : siren ? 0xc4a3b8 : boss ? 0x948476 : spit ? 0x9aae59 : sprint ? 0x989071 : face
  const lip = shade(skin, 0.58),
    rot = spit ? 0x516620 : red
  const eyes = shade(INFECTION[kind].eye, 7.5),
    pants = boss ? 0x252138 : trousers
  const hair = [0x1a1616, 0x432826, 0x21151e, 0x37261f, 0x181523, 0x23161b][variant]
  const r = rng(421 + variant * 119 + kind.length * 19),
    s = new Shapes(true)
  const parts: Part[] = [],
    idx: number[] = [],
    weights: number[] = []
  function part(parent: number, offset: XYZ, draw: () => void) {
    const from: XYZ = parent === -1 ? [0, 0, 0] : parts[parent].position
    const pos: XYZ = [from[0] + offset[0], from[1] + offset[1], from[2] + offset[2]]
    const id = parts.length
    parts.push({ parent, offset, position: pos })
    const start = s.vertices
    s.at(...pos, 0, draw)
    for (let j = start; j < s.vertices; j++) {
      idx.push(id, 0, 0, 0)
      weights.push(1, 0, 0, 0)
    }
    return id
  }
  function gash(x: number, y: number, z: number, w: number, sz: number, c: Color = rot) {
    for (let j = 0; j < sz; j++) {
      const a = (r() - 0.5) * w,
        b = (r() - 0.56) * w * 1.53
      s.oval(x + a, y + b, z, 0.006 + r() * w * 0.24, r() * w * 0.39 + 0.012, 0.008, c, true, 0, 0, r() - 0.42)
    }
  }
  const shoulders = fat ? 0.299 : 0.205
  const root = part(-1, [0, 0.87, 0], () => {
    s.round(
      [
        [-0.108, 0.176, 0.114],
        [-0.01, 0.204, 0.135],
        [0.09, 0.159, 0.118],
      ],
      pants,
    )
    s.round(
      [
        [0.013, 0.201, 0.137],
        [0.078, 0.195, 0.133],
      ],
      0x251c23,
    )
    s.box(0, 0.045, 0.13, 0.109, 0.058, 0.013, 0x756456)
  })
  const spine = part(root, [0, 0.028, 0], () => {
    const w = fat ? 1.28 : 1
    s.at(
      0,
      0,
      0,
      0,
      () => {
        s.round(
          [
            [-0.057, 0.209, 0.152],
            [0.029, 0.196, 0.142],
            [0.066, 0.193, 0.141],
            [0.088, 0.199, 0.148, 0.005, 0],
            [0.113, 0.188, 0.131],
            [0.204, 0.203, 0.146, 0.003, -0.004],
            [0.274, 0.216, 0.161, 0, -0.009],
            [0.373, 0.227, 0.172, 0, -0.013],
            [0.45, 0.241, 0.177, 0, -0.018],
            [0.502, 0.247, 0.148, 0, -0.018],
            [0.538, 0.214, 0.133, 0, -0.018],
            [0.568, 0.169, 0.115, 0, -0.02],
            [0.602, 0.081, 0.089, 0, -0.021],
          ],
          cloth,
          18,
        )
        collar(s, cloth, skin, kind, variant)
        // Cut the hem around the waist, with the same contour as the shirt.
        for (let j = 0; j < 17; j++) {
          const a = j * 0.37
          const hem = (t: number, y: number, k: number): XYZ => [
            k * 0.211 * Math.sin(t),
            y,
            k * 0.151 * Math.cos(t),
          ]
          s.face(
            [hem(a, -0.021, 1), hem(a + 0.35, -0.023, 1), hem(a + 0.14, -0.05 - r() * 0.076, 1.06)],
            j % 3 ? cloth : fabric,
          )
        }
        if (variant % 3 === 2 || spit || boss) {
          // A torn seam with a dark underlayer wrapped around the ribs.
          s.face(
            [
              [-0.152, 0.087, 0.092],
              [-0.135, 0.232, 0.115],
              [-0.063, 0.194, 0.146],
              [-0.091, 0.047, 0.133],
            ],
            deep,
          )
          for (let i = 0; i < 3; i++)
            s.rod(
              [-0.139, 0.1 + 0.044 * i, 0.105],
              [-0.084, 0.089 + 0.045 * i, 0.14],
              0.008,
              0xa28367,
              0.006,
              6,
            )
        }
        if (variant === 0 || variant === 3) gash(0.065, 0.25, 0.139, 0.076, 9)
        gash(0.051, 0.21, -0.157, 0.115, 9)
        if (kind === 'warden') {
          for (const k of [-1, 1]) {
            s.shell(0.306 * k, 0.47, 0, 0.236, 0.258, 0.407, 0.052, 0x233147)
            for (let i = 0; i < 3; i++) s.box(0.286 * k, 0.424 + i * 0.052, 0.215, 0.16, 0.022, 0.018, eyes)
          }
          for (let i = 0; i < 5; i++)
            s.box((i - 2) * 0.078, 0.294, 0.193, 0.044, 0.38, 0.048, i === 2 ? eyes : 0x91aebf)
        } else if (kind === 'conductor') {
          for (const k of [-1, 1]) {
            s.box(k * 0.221, 0.542, 0.02, 0.184, 0.074, 0.256, 0xf4c467)
            for (let j = 0; j < 3; j++)
              s.oval(0.103 * k, 0.22 + 0.095 * j, 0.189, 0.03, 0.03, 0.028, eyes, true)
          }
          s.box(0, 0.37, 0.197, 0.054, 0.39, 0.03, 0xfada9b, 0, 0, -0.57)
        } else if (kind === 'cinder') {
          for (const k of [-1, 1]) {
            s.rod([k * 0.18, 0.09, -0.19], [k * 0.18, 0.645, -0.19], 0.131, 0x40262b, 0.105)
            for (const y of [0.16, 0.29, 0.465, 0.57])
              s.rod([k * 0.18, y, -0.19], [k * 0.18, y + 0.042, -0.19], 0.129, eyes)
          }
          s.oval(0, 0.346, 0.17, 0.143, 0.161, 0.094, eyes, true)
        } else if (kind === 'siphon') {
          for (const k of [-1, 1])
            for (let j = 0; j < 4; j++) {
              s.rod([0, 0.17 + j * 0.069, 0.185], [0.2 * k, 0.28 + j * 0.071, 0.089], 0.021, eyes)
              s.oval(k * 0.243, 0.5 + j * 0.045, -0.16, 0.083, 0.088, 0.101, j % 2 ? eyes : 0xae3357, true)
            }
        } else if (kind === 'shade') {
          for (const side of [-1, 1])
            for (let i = 0; i < 3; i++)
              s.box(0.132 * side, 0.21 + 0.1 * i, 0.16, 0.267, 0.045, 0.034, eyes, 0, 0.4 * side, 0.42 * side)
        } else if (kind === 'medic') {
          s.shell(0, 0.29, -0.211, 0.41, 0.53, 0.18, 0.047, 0xf3f0d7)
          for (const side of [-1, 1]) s.rod([0.18 * side, 0.08, 0.11], [0.14 * side, 0.52, 0.119], 0.034, ivory)
          for (const z of [-0.31, 0.192]) {
            s.box(0, 0.318, z, 0.208, 0.064, 0.031, eyes)
            s.box(0, 0.318, z, 0.066, 0.21, 0.031, eyes)
          }
        } else if (kind === 'shell') {
          for (let i = 0; i < 4; i++) {
            s.shell(0, 0.14 + i * 0.102, 0.176, 0.421 + i * 0.024, 0.112, 0.112, 0.031, 0x34506e)
            s.box(0, 0.144 + i * 0.102, 0.237, 0.31, 0.012, 0.012, eyes)
          }
          for (const k of [-1, 1]) s.shell(0.267 * k, 0.497, 0, 0.269, 0.18, 0.326, 0.055, 0x253755)
        } else if (kind === 'skater') {
          for (const side of [-1, 1])
            for (const j of [0, 1])
              s.rod(
                [0, 0.229 + j * 0.07, 0.18],
                [side * 0.216, 0.352 + j * 0.073, 0.103],
                0.021,
                j ? ivory : eyes,
              )
        } else if (kind === 'keeper') {
          // Seed pods and a crooked, branching crown.
          for (const side of [-1, 1]) {
            for (let i = 0; i < 5; i++) {
              const x = side * (0.13 + i * 0.052)
              s.rod([side * 0.138, 0.21, -0.074], [x, 0.79 - i * 0.064, -0.181], 0.073, 0x69452c, 0.013, 6)
              s.oval(x, 0.64 - i * 0.056, -0.139, 0.087, 0.097, 0.11, i % 2 ? 0xf5761d : eyes, true)
            }
            s.box(side * 0.14, 0.317, 0.173, 0.078, 0.461, 0.068, 0x9a702f, -0.2, 0, -0.34 * side)
          }
        } else if (kind === 'headliner') {
          for (const side of [-1, 1]) {
            s.shell(0.298 * side, 0.491, -0.113, 0.238, 0.533, 0.242, 0.039, 0x241c41)
            for (const y of [0.389, 0.608]) {
              s.rod([side * 0.299, y, -0.014], [side * 0.299, y, 0.03], 0.1, eyes, 0.1, 12)
              s.rod([side * 0.299, y, 0.031], [side * 0.299, y, 0.063], 0.078, pitchBlack, 0.078, 12)
            }
            s.rod([0, 0.26, 0.21], [0.211 * side, 0.539, 0.08], 0.032, eyes)
          }
          s.rod([0, 0.25, 0.168], [0, 0.25, 0.222], 0.089, 0xffbf33, 0.086, 14)
        }
        if (leap) {
          // A ripped diving suit, pale dorsal plates and luminescent seams.
          for (const side of [-1, 1]) {
            s.rod([0, 0.28, 0.158], [side * 0.21, 0.48, 0.1], 0.019, eyes, 0.008)
            for (let i = 0; i < 3; i++) {
              const y = 0.14 + i * 0.044
              s.rod([side * 0.08, y, 0.16], [side * 0.204, y + 0.05, 0.063], 0.019, ivory, 0.01)
            }
          }
          for (let i = 0; i < 6; i++) {
            const y = 0.09 + i * 0.085
            s.rod([0, y, -0.134], [0, y + 0.08, -0.22 - i * 0.044], 0.069, 0x98d2bc, 0.004, 5)
          }
        }
        if (siren) {
          // Fan-shaped collar and glowing throat sacs.
          for (let j = -5; j <= 5; j++) {
            const a = j * 0.28
            const end: XYZ = [Math.sin(a) * 0.46, 0.54 + Math.cos(a) * 0.372, -0.176]
            s.rod([Math.sin(a) * 0.15, 0.45, -0.061], end, 0.064, 0x88227c, 0.035, 5)
            s.oval(...end, 0.038, 0.058, 0.038, eyes, true)
          }
          for (let i = 0; i < 5; i++) {
            s.oval(0, 0.326 + i * 0.053, 0.147, 0.059 + i * 0.023, 0.034, 0.036, i % 2 ? 0xb84a80 : eyes)
          }
          for (const k of [-1, 1])
            s.rod([k * 0.098, 0.043, 0.114], [k * 0.19, 0.445, 0.138], 0.024, 0xfea34b, 0.018)
        }
        if (usher) {
          for (const side of [-1, 1]) {
            s.face(
              [
                [0, 0.416, 0.177],
                [side * 0.067, 0.58, 0.106],
                [side * 0.164, 0.524, 0.151],
                [side * 0.137, 0.324, 0.171],
              ],
              ivory,
            )
            s.face(
              [
                [side * 0.053, 0.024, 0.143],
                [side * 0.084, 0.032, 0.149],
                [side * 0.126, 0.37, 0.159],
                [side * 0.095, 0.39, 0.176],
              ],
              0xedd5bc,
            )
            s.face(
              [
                [side * 0.152, 0.08, 0.101],
                [side * 0.172, 0.08, 0.08],
                [side * 0.216, 0.429, 0.097],
                [side * 0.192, 0.451, 0.132],
              ],
              ivory,
            )
          }
          s.oval(-0.112, 0.428, 0.174, 0.073, 0.031, 0.011, 0xffc167)
          s.box(-0.112, 0.429, 0.186, 0.072, 0.007, 0.005, rot)
          s.round(
            [
              [0.032, 0.214, 0.17],
              [0.095, 0.191, 0.15],
            ],
            ivory,
            9,
          )
        }
        if (sprint) {
          for (const y of [0.18, 0.391])
            s.round(
              [
                [y, y > 0.3 ? 0.246 : 0.209, y > 0.3 ? 0.184 : 0.16, 0, y > 0.3 ? -0.014 : -0.003],
                [y + 0.042, y > 0.3 ? 0.251 : 0.218, y > 0.3 ? 0.187 : 0.165, 0, y > 0.3 ? -0.016 : -0.005],
              ],
              0xfec849,
              18,
            )
          for (const k of [-1, 1])
            s.box(k * 0.144, 0.402, 0.129, 0.033, 0.245, 0.019, 0xf7d583, -0.25, k * 0.39, k * 0.12)
        }
        if (fat) {
          for (const k of [-1, 1]) {
            s.box(
              k * 0.185,
              0.28,
              0.136,
              0.091,
              0.497,
              0.061,
              boss ? 0x37242b : 0x252533,
              -0.074,
              0.33 * k,
              -0.218 * k,
            )
            for (let j = 0; j < 4; j++)
              s.box(k * 0.18, 0.23 + j * 0.057, 0.172, 0.055, 0.017, 0.017, boss ? 0xf9c255 : 0x635859)
          }
          if (!boss) s.box(0, 0.296, 0.16, 0.319, 0.153, 0.05, 0x1d212b)
          else {
            s.face(
              [
                [-0.089, 0.506, 0.153],
                [0, 0.091, 0.17],
                [0.089, 0.507, 0.153],
              ],
              0xd6b590,
            )
            s.box(0, 0.336, 0.18, 0.043, 0.274, 0.018, 0x281c29)
          }
        }
        if (spit || boss)
          for (let k = 0; k < 12; k++) {
            const a = r() * 6.28
            const scale = r() * 0.087 + 0.046
            s.oval(
              Math.sin(a) * 0.243,
              0.38 + r() * 0.183,
              Math.cos(a) * 0.155,
              scale,
              scale,
              scale,
              spit ? (k % 2 ? 0x9cbe19 : 0xd8fe33) : 0x8f2315,
            )
          }
      },
      0,
      0,
      [w, fat ? 1.02 : 1, fat ? 1.24 : 1],
    )
  })
  let head!: Face
  const masked = ['shade', 'siphon', 'cinder', 'medic', 'brute', 'warden'].includes(kind)
  const complexion =
    usher || siren ? 1 : fat ? 3 : kind === 'drifter' ? [0, 3, 2, 1, 0, 3][variant] : variant === 0 ? 2 : 0
  const skull = part(spine, [0, 0.738, 0.082], () => {
    head = sculpt(s, complexion, skin, shade(INFECTION[kind].eye, 1.78), masked)
    if (!leap && !siren) hairline(s, kind, variant, hair)
    s.at(
      0,
      0,
      0,
      0,
      () => {
        if (leap) {
          s.oval(0, 0.072, -0.089, 0.21, 0.224, 0.18, fabric)
          for (const k of [-1, 1]) {
            s.rod([0, 0.211, 0.096], [k * 0.168, 0.058, 0.098], 0.069, cloth, 0.047)
            s.rod([k * 0.168, 0.058, 0.098], [k * 0.138, -0.129, 0.054], 0.048, cloth, 0.025)
            s.rod([k * 0.071, -0.031, 0.15], [k * 0.086, -0.15, 0.18], 0.02, ivory, 0.002, 5)
          }
        } else if (siren) {
          s.oval(0, 0.109, -0.067, 0.181, 0.124, 0.169, 0x22112f)
          for (const k of [-1, 1])
            for (let j = 0; j < 5; j++) {
              const t = j * 0.032
              s.rod(
                [k * (0.1 + t / 2), 0.143, -0.084 + t],
                [k * (0.235 - t / 2), -0.38 + r() * 0.19, -0.165 + t],
                0.055,
                j % 2 ? 0x4c1e49 : 0x29162c,
                0.013,
              )
            }
          s.oval(0, -0.112, 0.15, 0.056, 0.043, 0.011, eyes)
        }
        if (kind === 'drifter' && (variant === 1 || variant === 4)) {
          s.oval(0, 0.144, -0.012, 0.184, 0.118, 0.185, fabric)
          s.oval(-0.043, 0.119, 0.152, 0.162, 0.017, 0.107, cloth, false, -0.17, 0, 0.08)
          s.oval(0, 0.17, 0.167, 0.035, 0.035, 0.01, ivory, true)
        }
        if (kind === 'warden') {
          s.shell(0, 0.128, -0.021, 0.41, 0.234, 0.401, 0.071, 0x17293e)
          s.box(0, 0.052, 0.165, 0.431, 0.056, 0.158, eyes)
          for (let k = -2; k <= 2; k++) s.box(0.062 * k, -0.072, 0.207, 0.025, 0.218, 0.033, 0x647689)
        } else if (kind === 'conductor') {
          s.rod([0, 0.146, 0], [0, 0.35, 0], 0.193, 0x791b21, 0.23, 12)
          s.rod([0, 0.238, 0], [0, 0.292, 0], 0.226, eyes, 0.228, 12)
          s.box(0, 0.14, 0.145, 0.365, 0.04, 0.24, 0x271a2c)
          s.oval(0, 0.26, 0.219, 0.045, 0.058, 0.036, 0xffe18f, true)
        } else if (kind === 'shade') {
          s.oval(0, 0.11, -0.045, 0.221, 0.221, 0.225, 0x322345, true)
          s.shell(0, -0.062, 0.147, 0.314, 0.141, 0.112, 0.047, 0x2f2142)
          s.box(0, 0.057, 0.194, 0.315, 0.034, 0.041, eyes)
        } else if (kind === 'siphon' || kind === 'cinder') {
          s.rod([0, -0.074, 0.136], [0, -0.074, 0.262], 0.094, 0x321525, 0.087, 9)
          for (let i = 0; i < 3; i++) s.box(0, -0.114 + i * 0.039, 0.267, 0.114, 0.016, 0.024, eyes)
          if (kind === 'cinder') s.shell(0, 0.165, 0.012, 0.374, 0.184, 0.345, 0.049, 0xfc7b1c)
          else
            for (const side of [-1, 1])
              s.rod([side * 0.138, 0.081, 0], [side * 0.218, 0.38, -0.15], 0.065, eyes, 0.006)
        } else if (kind === 'skater' || kind === 'shell') {
          s.oval(0, 0.148, -0.02, 0.201, 0.139, 0.226, cloth)
          s.box(0, 0.114, 0.156, 0.343, 0.038, 0.071, eyes)
          for (const k of [-1, 1]) s.oval(0.166 * k, 0.047, -0.029, 0.044, 0.117, 0.099, cloth)
        } else if (kind === 'medic') {
          s.shell(0, 0.184, 0.069, 0.331, 0.169, 0.242, 0.033, 0xece6cf)
          s.box(0, 0.2, 0.192, 0.11, 0.033, 0.017, 0x008169)
          s.box(0, 0.2, 0.192, 0.033, 0.11, 0.017, 0x008169)
          s.shell(0, -0.075, 0.157, 0.286, 0.123, 0.051, 0.026, 0x027d79)
        } else if (kind === 'keeper') {
          s.rod([0, 0.131, 0], [0, 0.157, 0], 0.287, 0x905521, 0.265, 12)
          s.rod([0, 0.152, 0], [0, 0.25, 0], 0.185, 0xa57532, 0.14, 9)
          for (const side of [-1, 1]) {
            s.rod([side * 0.134, 0.11, -0.064], [side * 0.272, 0.378, -0.095], 0.055, 0x53331b, 0.026, 5)
            s.rod([side * 0.27, 0.373, -0.095], [side * 0.218, 0.471, -0.021], 0.034, 0x996432, 0.003, 5)
            s.rod([side * 0.207, 0.263, -0.09], [side * 0.389, 0.38, -0.05], 0.036, 0xd89034, 0.003, 5)
          }
        } else if (kind === 'headliner') {
          for (const k of [-1, 1]) {
            s.rod([k * 0.145, 0, 0], [k * 0.22, 0, 0], 0.099, 0x2e2644, 0.092, 12)
            s.rod([k * 0.218, 0, 0], [k * 0.234, 0, 0], 0.071, eyes)
            s.shell(k * 0.079, 0.032, 0.186, 0.142, 0.068, 0.034, 0.014, eyes)
          }
          for (let i = 0; i < 6; i++)
            s.rod(
              [0, 0.164, 0.117 - i * 0.05],
              [0.06, 0.341 + 0.078 * Math.cos(i * 0.62), 0.153 - i * 0.073],
              0.062,
              i % 2 ? eyes : 0xce329c,
              0.008,
              5,
            )
        }
        if (kind === 'brute') {
          s.shell(0, -0.087, 0.147, 0.29, 0.152, 0.064, 0.037, 0x2c2835)
          for (let j = -2; j <= 2; j++) s.box(j * 0.04, -0.085, 0.182, 0.016, 0.097, 0.011, 0xe58345)
        }
        if (usher) {
          for (let j = 0; j < 6; j++) {
            const x = 0.153 * (j % 2 ? -1 : 1)
            s.oval(x, 0.049 - j * 0.027, -0.079, 0.052, 0.135, 0.098, hair, false, 0.19)
          }
          s.oval(0.024, 0.062, -0.19, 0.112, 0.129, 0.131, hair)
          for (let j = 0; j < 8; j++)
            s.rod(
              [0.041, 0.091, -0.236],
              [0.083 + (r() - 0.5) * 0.21, -0.16 - r() * 0.18, -0.265 - r() * 0.14],
              0.054,
              hair,
              0.009,
              6,
            )
          s.at(
            0,
            0.191,
            0.031,
            0.08,
            () => {
              s.shell(0, 0.026, 0, 0.321, 0.124, 0.201, 0.057, 0x9b1627)
              s.box(0, 0.011, 0.098, 0.316, 0.049, 0.019, ivory)
              s.box(0, -0.03, 0.128, 0.31, 0.019, 0.097, 0xf23927)
              s.oval(0, 0.012, 0.113, 0.022, 0.021, 0.01, 0xffbd42, true)
            },
            0.19,
            -0.128,
          )
        } else if (boss) {
          s.rod([0, 0.172, 0], [0, 0.252, 0], 0.178, 0x801722, 0.184, 12)
          s.rod([0, 0.186, 0], [0, 0.208, 0], 0.182, 0xe0ac4f, 0.18, 12)
          s.oval(0, 0.161, 0.113, 0.178, 0.019, 0.136, pitchBlack)
          s.oval(0, 0.219, 0.184, 0.031, 0.032, 0.009, 0xffd96d, true)
        }
        if (spit) s.oval(0, -0.109, 0.139, 0.057, 0.038, 0.044, 0xcaff36)
      },
      0,
      0,
      [0.747, 0.766, 0.79],
    )
  })
  const jaw = part(skull, jawHinge, () => mandible(s, complexion, masked))
  for (const side of [-1, 1]) {
    const thick = fat ? 1.21 : 0.82
    const arm = part(spine, [side * shoulders, 0.47, -0.006], () => {
      s.at(
        0,
        0,
        0,
        0,
        () => {
          s.round(
            [
              [-0.362, 0.059, 0.06],
              [-0.31, 0.059, 0.064, 0, -0.005],
              [-0.264, 0.068, 0.076],
              [-0.207, 0.076, 0.082, side * 0.003, 0.004],
              [-0.134, 0.09, 0.087],
              [0, 0.087, 0.089],
            ],
            skin,
          )
          s.round(
            [
              [-0.198, 0.099, 0.102],
              [-0.183, 0.101, 0.104],
              [-0.168, 0.096, 0.099],
              [-0.119, 0.102, 0.108],
              [-0.093, 0.11, 0.112],
              [-0.074, 0.106, 0.111],
              [-0.019, 0.114, 0.12],
              [0.018, 0.113, 0.113],
              [0.048, 0.098, 0.099, -side * 0.006, -0.001],
              [0.066, 0.077, 0.081, -side * 0.014, -0.006],
              [0.084, 0.045, 0.049, -side * 0.035, -0.009],
              [0.09, 0.013, 0.021, -side * 0.048, -0.014],
            ],
            cloth,
          )
          s.oval(0, -0.35, 0, 0.061, 0.064, 0.064, lip)
          for (let i = 0; i < 6; i++) {
            const a = i * 1.047
            s.face(
              [
                [0.101 * Math.cos(a), -0.147, 0.1 * Math.sin(a)],
                [0.097 * Math.cos(a + 1), -0.175, 0.101 * Math.sin(a + 1)],
                [0.091 * Math.cos(a + 0.4), -0.207 - r() * 0.096, 0.093 * Math.sin(a + 0.4)],
              ],
              fabric,
            )
          }
          if (fat) s.rod([0, -0.11, 0], [0, -0.045, 0], 0.125, 0x302935, 0.139)
          if (leap || kind === 'brute') {
            s.oval(0, 0.01, 0, 0.151, 0.12, 0.148, leap ? fabric : 0x252230)
            for (let i = 0; i < 3; i++) {
              const offset = (i - 1) * 0.078
              s.rod(
                [side * 0.07, 0.061, offset],
                [side * 0.19, leap ? 0.32 : 0.189, offset * 1.75],
                0.052,
                leap ? 0x89f7dc : 0xb98563,
                0.001,
                5,
              )
            }
          }
          if (side === 1 || variant === 2) gash(-side * 0.025, -0.277, 0.06, 0.039, 5)
          if (sprint || variant === 1 || variant === 4)
            for (let i = 0; i < 2; i++) {
              const y = -0.139 + i * 0.04
              s.rod([0, y, 0], [0, y + 0.019, 0], 0.108, sprint ? 0xf9df6b : fabric, 0.11, 12)
            }
        },
        0,
        0,
        [thick, 1, thick],
      )
    })
    const forearm = part(arm, [0, -0.35, 0], () => {
      s.at(
        0,
        0,
        0,
        0,
        () => {
          s.round(
            [
              [-0.315, 0.043, 0.038],
              [-0.272, 0.041, 0.037],
              [-0.201, 0.049, 0.048, -side * 0.002, 0.004],
              [-0.14, 0.061, 0.063, -side * 0.003, 0.006],
              [-0.083, 0.068, 0.074, -side * 0.003, 0.004],
              [-0.046, 0.064, 0.068],
              [-0.012, 0.058, 0.059],
            ],
            skin,
          )
          s.rod([0.041, -0.09, 0.03], [0.036, -0.236, 0.014], 0.016, rot, 0.009, 5)
          s.oval(0, -0.303, 0, 0.043, 0.04, 0.042, skin)
          if (boss || (side > 0 && variant === 0)) s.rod([0, -0.295, 0], [0, -0.247, 0], 0.052, 0x2b252a, 0.057)
        },
        0,
        0,
        [thick, 1, thick],
      )
    })
    part(forearm, [0, -0.298, 0], () =>
      s.at(0, 0, 0, 0, () => hand(s, side, skin, variant, leap, eyes), 0, 0, [thick, 1, thick]),
    )
    const thigh = part(root, [0.103 * side, -0.005, 0], () => {
      s.round(
        [
          [-0.402, 0.077, 0.078],
          [-0.264, 0.084, 0.094],
          [-0.113, 0.098, 0.115],
          [0.016, 0.109, 0.115],
        ],
        pants,
      )
      if (variant !== 3) {
        s.shell(0.086 * side, -0.186, 0, 0.036, 0.143, 0.125, 0.014, shade(pants, 0.79))
        s.box(0.098 * side, -0.135, 0, 0.024, 0.044, 0.131, shade(pants, 1.31))
      }
      s.oval(0, -0.396, 0.008, 0.083, 0.092, 0.085, side > 0 && variant % 2 ? lip : pants)
      for (let i = 0; i < 3; i++) {
        const y = -0.303 - 0.024 * i
        s.rod(
          [-0.055, y, 0.057],
          [0.044, y + 0.02 * (i % 2 ? 1 : -1), 0.074],
          0.016,
          shade(pants, 1.21),
          0.005,
          6,
        )
      }
      if (side < 0) gash(0.012, -0.261, 0.081, 0.049, 5)
    })
    const calf = part(thigh, [0, -thighLength, 0], () => {
      s.round(
        [
          [-0.364, 0.064, 0.067],
          [-0.16, 0.082, 0.086, 0, -0.02],
          [-0.044, 0.071, 0.079],
          [0.024, 0.074, 0.074],
        ],
        side < 0 && variant % 2 === 0 ? lip : pants,
      )
      if (side < 0 && variant % 2 === 0)
        s.rod([0.024, -0.028, 0.053], [0.021, -0.29, 0.044], 0.021, deep, 0.009)
      s.round(
        [
          [-0.344, 0.068, 0.072],
          [-0.31, 0.08, 0.082],
          [-0.287, 0.066, 0.072],
        ],
        shade(pants, 0.82),
      )
    })
    part(calf, [0, -shinLength, 0], () => boot(s, variant, kind === 'skater', cloth, eyes))
  }
  const geometry = s.geometry()
  bindFace(geometry, head, jaw, idx, weights)
  // Blend the soft tissue and cloth near each pivot into its parent.
  // Nearby hard accessories keep their single rigid attachment.
  const position = geometry.getAttribute('position')
  for (let i = 0; i < position.count; i++) {
    const at = i * 4,
      id = idx[at]
    if (!id || id === skull || id === jaw) continue
    const bone = parts[id],
      localY = position.getY(i) - bone.position[1]
    let fraction = 0
    if (id === spine) fraction = 0.78 * clamp((0.124 - localY) / 0.18, 0, 1)
    else {
      const joint = (id - 4) % 6
      if (joint === 0 && !fat && !leap) {
        // Pin the inside seam up against the collar. The rest of the cap
        // rolls around the shoulder ball as the arm reaches forward.
        const inside = clamp((0.268 - Math.abs(position.getX(i))) / 0.116, 0, 1)
        fraction = clamp((localY + 0.088) / 0.17, 0, 1) * (0.17 + 0.65 * inside)
      } else if (joint === 1 || joint === 3 || joint === 4) {
        fraction = 0.51 * clamp((localY + 0.085) / 0.108, 0, 1)
      }
    }
    if (fraction) {
      idx[at + 1] = bone.parent
      weights[at] = 1 - fraction
      weights[at + 1] = fraction
    }
  }
  // Sixteen joints fit in a byte. Quantize the pair together so the
  // decoded weights sum to one even when a vertex is split exactly 50/50.
  const packed = new Uint8Array(weights.length)
  for (let i = 0; i < weights.length; i += 4) {
    packed[i] = Math.round(weights[i] * 255)
    packed[i + 1] = 255 - packed[i]
  }
  geometry.setAttribute('skinIndex', new T.Uint8BufferAttribute(idx, 4))
  geometry.setAttribute('skinWeight', new T.Uint8BufferAttribute(packed, 4, true))
  return { geometry, parts }
}
const floorShadow = new T.PlaneGeometry(1, 1)
const shadeMat = () =>
  new T.MeshBasicMaterial({
    map: spot(true),
    color: 0x090911,
    transparent: true,
    depthWrite: false,
    opacity: 0.79,
  })
class Actor {
  body: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>
  joints: T.Bone[]
  shadow = new T.Mesh(floorShadow, shadeMat())
  tag: string
  constructor(scene: T.Object3D, z: Zombie) {
    this.tag = skinTag(z)
    if (!skins.has(this.tag)) skins.set(this.tag, buildSkin(z.kind, Number(this.tag.split('-')[1])))
    const skin = skins.get(this.tag)!
    const mat = infectedMaterial(z.id % 9)
    const mesh = new T.SkinnedMesh(skin.geometry, mat)
    // Skinned geometry does not have a stable bind-pose bound. Keep a
    // conservative sphere on each actor that follows the root during flips.
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.85, 0), 1.94)
    mesh.castShadow = true
    mesh.receiveShadow = true
    const bones = skin.parts.map(() => new T.Bone())
    skin.parts.forEach(({ offset, parent }, i) => {
      bones[i].position.set(...offset)
      if (parent === -1) mesh.add(bones[i])
      else bones[parent].add(bones[i])
    })
    mesh.bind(new T.Skeleton(bones))
    this.body = mesh
    this.joints = bones
    this.shadow.rotation.x = -Math.PI * 0.5
    scene.add(mesh, this.shadow)
  }
  pose(z: Zombie, time: number) {
    const b = this.joints,
      m = this.body
    m.visible = this.shadow.visible = true
    const run = running(z)
    const skate = z.kind === 'skater'
    const spit = z.kind === 'bloater'
    const { fall, buckle, bounce, direction, roll } = collapse(z)
    const standing = 1 - fall
    const gait = z.phase,
      stride = Math.cos(gait) * z.moving * standing
    const swing = z.wind > 0 && z.hp > 0 ? 1 - z.wind / z.delay : 0
    const windup = z.action === 'leap' ? swing : 0
    const howl = z.action === 'howl' ? swing : 0
    const height = lift(z) * standing
    const air = Math.max(0, height / 0.92)
    const impact = Math.sin(Math.PI * clamp(z.anim / 0.42, 0, 1)) * standing
    const shrink = 1 - clamp((z.death - lifetime(z) + 0.47) / 0.47, 0, 1)
    const armDrop =
      swing *
      (z.action === 'slam' ||
      z.action === 'roots' ||
      z.action === 'mend' ||
      ['call', 'echo', 'drain', 'flare', 'beat'].includes(z.action)
        ? 1.45
        : 0.36)
    const breath = Math.sin(3.23 * time + 1.34 * z.id)
    const hips = pelvis(z) + 0.004 * breath
    const bite = z.action === 'bite' ? swing : 0
    const lunge =
      z.action === 'bite' ? (z.anim > 0 ? Math.sin((Math.PI * 0.5 * z.anim) / 0.42) : bite ** 3) * standing : 0
    const hovering = z.wind > 0 && z.action === 'bite' ? Math.sin(Math.PI * bite) : 0
    const shoulders = lean(z) + 0.018 * breath
    const staggerStep = z.moving * Math.sin(gait - 0.28)
    const pain = Math.min(z.hobble, 1) * z.lame
    const stun = z.stun > 0 ? Math.min(1, z.stun * 4) : 0
    const tilt = z.id % 2 === 0 ? 1 : -1
    const jolt = flinch(z)
    const snap = z.zone === 'head' ? jolt : 0
    const chest = z.zone === 'chest' ? jolt : 0
    const fold = z.zone === 'gut' ? jolt : 0
    const limp = z.zone === 'leg' ? jolt : 0
    const twist = z.side * (0.49 * chest + 0.26 * fold + 0.15 * snap)
    const stagger = z.front * (0.28 * fold - 0.22 * chest - 0.16 * snap)
    const arch = (z.id + z.hits) % 2 === 0
    // The pelvis leads a knee collapse, but trails a head-first recoil.
    const scale = z.size * shrink
    const width = z.kind === 'drifter' ? [0.9, 1, 0.85, 0.814, 0.92, 0.98][(z.id - 1) % 6] : 0.91
    m.scale.set(scale * width, scale, scale * 0.95)
    m.position.set(z.x, z.y + height, z.z)
    m.rotation.set(0, z.yaw, 0)
    b[0].position.set(
      (skate ? -0.077 * stride : -0.032 * staggerStep) + 0.095 * limp * z.side + 0.21 * roll * fall,
      hips * standing + 0.176 * fall - 0.16 * limp - 0.27 * buckle + bounce,
      fall * direction * 0.41 - (snap + chest) * 0.06 * z.front,
    )
    b[0].rotation.set(
      direction * fall * 1.53 - buckle * 0.21 + fold * 0.12,
      0.107 * stride + twist * 0.24 + roll * fall * 0.64,
      0.041 * staggerStep - limp * z.side * 0.25 + roll * fall,
      'YXZ',
    )
    b[1].rotation.set(
      (shoulders + 0.35 * stun) * standing +
        0.23 * lunge -
        0.115 * hovering +
        (z.action === 'bite' ? 0 : impact * 0.23 - swing * 0.16) +
        0.026 * stride +
        stagger +
        0.43 * buckle +
        0.32 * windup +
        0.27 * air -
        direction * fall * 0.076,
      -0.245 * stride + twist + 0.08 * tilt * hovering - 0.115 * tilt * lunge,
      (tilt * (0.016 + 0.01 * (z.id % 6)) + (skate ? 0.169 * stride : 0.059 * staggerStep) + 0.121 * pain) *
        standing -
        z.side * (chest * 0.21 + snap * 0.11 + fold * 0.16),
    )
    b[2].rotation.set(
      (z.nod - shoulders + 0.036 + 0.048 * Math.sin(gait * 2 + 0.18) * z.moving + 0.029 * breath) * standing -
        0.16 * lunge -
        0.085 * hovering +
        (spit ? swing * 0.6 : 0) -
        howl * 0.48 -
        (windup + air) * 0.27 +
        z.front * (snap * (arch ? -1.02 : -0.59) + chest * 0.27) +
        fold * 0.34 -
        direction * fall * 0.3,
      (z.gaze + 0.052 * Math.sin(time * 2.46 + z.id * 3) + 0.138 * stride) * standing -
        twist +
        snap * z.side * (arch ? 0.48 : 1.12),
      tilt * (0.027 + 0.027 * ((z.id + 2) % 5)) +
        0.048 * Math.sin(time * 2.4 + z.id) +
        0.037 * staggerStep +
        roll * fall * 0.44 -
        z.side * snap * 0.48 +
        limp * z.side * 0.35,
    )
    for (let k = 0; k < 2; k++) {
      const side = k * 2 - 1,
        start = 4 + k * 6,
        step = side * stride
      const struck = z.side === side
      const leading = side === tilt
      const swingArm = skate
        ? -0.18 - step * 0.54
        : run
          ? -0.19 - step * 0.94
          : (leading ? -0.65 - 0.17 * Math.sin(z.id * 1.5) : -0.04) -
            step * (leading ? 0.232 : 0.405) -
            0.15 * breath
      const grab = z.reaching * (leading ? 0.71 : 0.24 + 0.41 * (0.5 + 0.5 * Math.cos(gait + z.id)))
      const climb = z.climb ? 1 : 0
      const reach = climb
        ? -1.88 + 0.69 * step
        : (spit ? -0.47 : swingArm - grab) * (1 - lunge) -
          (z.action === 'bite' ? (1.65 + 0.08 * side) * lunge + 0.32 * hovering : impact * 0.84 + armDrop) +
          stun * 0.12
      const fling = chest * (struck ? 1.24 : -0.39) + snap * (struck ? 0.7 : 0.23)
      const raise = z.kind === 'siren' ? 0.42 + 0.68 * howl : 0
      b[start].rotation.set(
        (reach + raise + windup * 1.36 - air * 0.84) * standing + direction * 0.17 * fall + fling + 0.46 * fold,
        side * (-0.087 + 0.091 * stride + 0.62 * fold - 0.093 * lunge),
        side *
          (0.112 +
            (skate ? 0.32 * z.moving : 0) +
            0.095 * hovering +
            Math.abs(step) * 0.11 +
            fall * (struck ? 0.98 : 0.49) +
            armDrop * 0.22 +
            0.61 * snap +
            0.67 * limp +
            raise +
            0.39 * air +
            (struck ? 0.78 * chest : 0)),
        'ZXY',
      )
      b[start + 1].rotation.set(
        (-(run ? 1.16 : leading ? 0.66 : 0.298) + 0.153 * step - 0.102 * breath) * (1 - lunge) * standing -
          0.19 * lunge -
          fold * 0.87 +
          air * 0.6 -
          0.19 * fall,
        -0.16 * side,
        side * (-0.082 + 0.126 * step - fold * 1.13 + fling * 0.41),
      )
      // Palms turn in as the elbows open, then curl down on contact.
      b[start + 2].rotation.set(
        0.28 + 0.14 * step + 0.24 * grab + 0.29 * lunge + 0.12 * Math.sin(time * 4.2 + side),
        -side * (1.39 + (leading ? 0.58 : 0.17) + 0.43 * lunge + 0.14 * staggerStep),
        side * (0.09 + 0.14 * breath + 0.27 * fling),
        'XZY',
      )
      const bend = (struck ? 1.02 : 0.39) * limp + buckle * 0.94 + windup * 0.84 + air * (k ? 0.72 : 0.24)
      const swingLeg = leg(z, side, hips - 0.005 + b[0].rotation.z * side * 0.103, b[0].rotation.y, z.slope)
      b[start + 3].rotation.set(
        (swingLeg.hip - climb * (0.67 - step * 0.29)) * standing -
          0.7 * bend +
          0.09 * side * fall +
          0.23 * snap * side,
        0.034 * side - b[0].rotation.y * standing,
        side * ((skate ? swingLeg.splay * standing : 0.025) + fall * 0.23 + air * 0.17) -
          b[0].rotation.z * standing,
        'YZX',
      )
      b[start + 4].rotation.set((swingLeg.knee + climb * 0.52) * standing + 0.154 * fall + 1.31 * bend, 0, 0)
      b[start + 5].rotation.set(
        swingLeg.ankle * standing - 0.49 * bend + 0.38 * fall,
        (skate ? 0.68 * swingLeg.splay : 0.08) * side,
        side * (0.15 * fall - swingLeg.splay * standing),
      )
    }
    const slack = 0.045 + 0.043 * (z.id % 4) + 0.049 * Math.sin(4.5 * time + z.id)
    const opening = ['shade', 'siphon', 'cinder', 'medic', 'brute', 'warden'].includes(z.kind)
      ? 0
      : clamp(
          slack +
            0.22 * hovering +
            0.18 * lunge +
            0.29 * howl +
            0.19 * windup -
            0.23 * impact +
            0.12 * stun +
            0.21 * fall +
            0.21 * snap,
          0.025,
          0.52,
        )
    b[3].rotation.set(opening, 0.022 * tilt * opening, 0)
    const flying = z.tumble
    if (flying) {
      // Tuck midway through the cartwheel, then open the limbs on landing.
      // Keep the root horizontal during the skid and damp the secondary roll.
      const t = clamp(z.death / flying.duration, 0, 1)
      const landed = Math.max(0, z.death - flying.duration)
      const curl = Math.sin(t * Math.PI)
      const kick = Math.sin(landed * 26) * Math.exp(-7 * landed)
      const facing = Math.sign(flying.flip)
      const arc = t * (1.18 - t * 0.18)
      const spin = flying.side * (1.13 * flying.glancing + 0.46) * curl
      const whip = Math.sin(7 * t) * curl
      b[0].position.set(0, flying.height / z.size, 0)
      b[0].rotation.set(
        flying.flip * arc + kick * 0.174 * facing,
        flying.twist * arc + kick * 0.13,
        spin + kick * 0.23,
        'YXZ',
      )
      b[1].rotation.set(0.061 + 0.47 * curl - 0.35 * whip - kick * 0.29, -0.35 * spin, -0.18 * spin)
      b[2].rotation.set(0.09 - 0.44 * curl + 0.37 * whip + kick * 0.25, 0.34 * spin, 0.12 * flying.side)
      for (let k = 0; k < 2; k++) {
        const sign = 2 * k - 1,
          start = 4 + k * 6
        const near = sign === flying.side
        const swing = Math.sin(t * 8.3 + sign * 1.6) * curl
        b[start].rotation.set(
          -0.14 - curl * (near ? 1.14 : 0.51) + swing * 0.89,
          -0.21 * sign,
          sign * (0.87 + 0.36 * sign * flying.side + curl * 1.06 + kick * 0.29),
          'ZXY',
        )
        b[start + 1].rotation.set(
          -0.18 - curl * (0.65 + sign * 0.41) - 0.34 * whip,
          0.32 * sign,
          sign * (0.17 - 0.7 * curl),
        )
        b[start + 3].rotation.set(
          -0.087 - (near ? 0.79 : 0.25) * curl + 0.48 * swing - kick * 0.16,
          0.073 * sign,
          sign * (0.205 + 0.32 * curl),
        )
        b[start + 4].rotation.set(0.123 + curl * (near ? 1.46 : 0.81) + Math.abs(whip) * 0.31, 0, 0)
      }
    }
    m.boundingSphere!.center.copy(b[0].position)
    const flash = clamp(1 - (hitDuration - z.hit) / 0.105, 0, 1) * 0.59
    const e = m.material.emissive
    e.setRGB(flash, flash * (z.zone === 'head' ? 0.7 : 0.25), flash * 0.16)
    if (z.ice > 0) e.add(new T.Color(0.025, 0.18, 0.49))
    if (z.burn > 0) e.add(new T.Color(0.44 + 0.11 * Math.sin(time * 32), 0.035, 0))
    if (z.frenzy > 0 && !z.death) e.add(new T.Color(0.19 + Math.sin(time * 13) * 0.07, 0, 0.056))
    if (plated(z)) e.add(new T.Color(0.005, 0.045, 0.18))
    if (swing && z.action !== 'bite')
      e.add(
        new T.Color(
          windup ? 0.008 : swing * (spit ? 0.07 : howl ? 0.16 : 0.276),
          spit ? 0.27 * swing : 0.115 * windup,
          0.14 * (windup + howl),
        ),
      )
    m.material.color
      .setRGB(1, 1, 1)
      .multiplyScalar(1 - (flying ? clamp((z.death - flying.duration) * 3, 0, 1) : fall) * 0.57)
    this.shadow.position.set(z.x, z.y + 0.022, z.z)
    this.shadow.rotation.z = z.yaw
    this.shadow.scale.set(1.53 * z.size, (1.1 + fall) * z.size, 1)
    this.shadow.material.opacity = shrink * (flying ? 0.73 / (1 + flying.height * 0.72) : 0.73 - air * 0.41)
  }
}
export class Crowd {
  private active = new Map<number, Actor>()
  private waiting: Actor[] = []
  constructor(private scene: T.Object3D) {}
  reset() {
    for (const actor of this.active.values()) this.hide(actor)
    this.active.clear()
  }
  private hide(actor: Actor) {
    actor.body.visible = actor.shadow.visible = false
    this.waiting.push(actor)
  }
  update(zs: Zombie[], time: number, wave = 1, elapsed = 0, cinema = false, gore = true) {
    bloodEffects.value = Number(gore)
    const { night, red } = daylight(wave, elapsed, cinema)
    tint(edgeLight, 0xff882f, 0x8edbff, 0xff6025, night, red)
    tint(fillLight, 0x41a7e5, 0x708bff, 0xff8671, night, red)
    for (const [id, m] of this.active)
      if (!zs.some((z) => z.id === id)) {
        this.hide(m)
        this.active.delete(id)
      }
    for (const z of zs) {
      let actor = this.active.get(z.id)
      if (!actor) {
        const i = this.waiting.findIndex((m) => m.tag === skinTag(z))
        actor = i < 0 ? new Actor(this.scene, z) : this.waiting.splice(i, 1)[0]
        this.active.set(z.id, actor)
      }
      actor.pose(z, time)
    }
  }
}
