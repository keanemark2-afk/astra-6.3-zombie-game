import { lifetime } from './tumble'
import * as T from 'three'
import { isBoss, INFECTION, type Kind } from './content'
import { type Zombie } from './game'
import { collapse, flinch, hitDuration, lift, plated } from './reactions'
import { clamp, rng } from './math'
import { Shapes, shade, spot, type Color, type XYZ } from './geometry'
import { daylight, tint } from './lighting'
const edgeLight = new T.Color(0xff8233)
const fillLight = new T.Color(0xaafffc)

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
    vein = 0x482431,
    rot = spit ? 0x516620 : red
  const eyes = shade(INFECTION[kind].eye, 7.5),
    pants = boss ? 0x252138 : trousers
  const hair = [0x1a1616, 0x432826, 0x21151e, 0x37261f, 0x181523, 0x23161b][variant]
  const r = rng(421 + variant * 119 + kind.length * 19),
    s = new Shapes()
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
  const shoulders = fat ? 0.326 : 0.235
  const root = part(-1, [0, 0.87, 0], () => {
    s.form(
      [
        [-0.108, 0.176, 0.114],
        [-0.01, 0.204, 0.135],
        [0.09, 0.159, 0.118],
      ],
      pants,
    )
    s.form(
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
        s.form(
          [
            [-0.057, 0.209, 0.152],
            [0.09, 0.187, 0.132],
            [0.26, 0.223, 0.157, 0, -0.012],
            [0.43, 0.261, 0.176, 0, -0.021],
            [0.512, 0.238, 0.142, 0, -0.032],
            [0.568, 0.081, 0.091, 0, -0.024],
          ],
          cloth,
          9,
        )
        s.form(
          [
            [0.46, 0.125, 0.107, 0, 0.016],
            [0.604, 0.097, 0.091, 0, 0.051],
            [0.68, 0.102, 0.094, 0, 0.081],
          ],
          lip,
        )
        for (let side of [-1, 1]) {
          s.face(
            [
              [0, 0.4, 0.167],
              [side * 0.089, 0.571, 0.074],
              [side * 0.146, 0.478, 0.129],
              [side * 0.11, 0.36, 0.167],
            ],
            shade(cloth, 1.19),
          )
          s.rod([side * 0.186, 0.49, 0.084], [side * 0.105, 0.444, 0.148], 0.019, fabric, 0.018, 5)
        }
        s.face(
          [
            [-0.071, 0.542, 0.112],
            [0, 0.313, 0.164],
            [0.063, 0.526, 0.11],
            [0, 0.56, 0.12],
          ],
          deep,
        )
        s.box(0.015, 0.173, 0.15, 0.014, 0.324, 0.017, fabric, 0.118)
        for (let j = 0; j < 3; j++)
          s.oval(0.01, 0.106 + j * 0.086, 0.149 + j * 0.008, 0.013, 0.013, 0.009, 0xb3aa91, true)
        for (let j = 0; j < 11; j++) {
          const x = j * 0.033 - 0.18
          s.face(
            [
              [x, 0.002, 0.131],
              [x + 0.04, 0.022, 0.136],
              [x + 0.023, -r() * 0.101 - 0.046, 0.139],
            ],
            j % 2 ? cloth : fabric,
          )
        }
        s.face(
          [
            [-0.155, 0.063, 0.093],
            [-0.146, 0.284, 0.132],
            [-0.052, 0.204, 0.162],
            [-0.079, 0.083, 0.139],
          ],
          deep,
        )
        for (let j = 0; j < 3; j++)
          s.rod(
            [-0.154, 0.132 + j * 0.043, 0.116],
            [-0.073, 0.118 + j * 0.038, 0.152],
            0.013,
            0xb09872,
            0.011,
            5,
          )
        gash(0.068, 0.243, 0.168, 0.111, 12)
        gash(-0.108, 0.333, 0.153, 0.075, 9, deep)
        gash(0.051, 0.21, -0.157, 0.115, 9)
        s.box(-0.124, 0.394, 0.143, 0.117, 0.047, 0.014, boss ? 0xffcf76 : 0xe1d5b6, 0, -0.3, -0.12)
        s.box(-0.124, 0.395, 0.15, 0.087, 0.009, 0.017, deep, 0, -0.3, -0.12)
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
          s.form(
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
            s.form(
              [
                [y, 0.245, 0.181, 0, -0.014],
                [y + 0.042, 0.242, 0.178, 0, -0.018],
              ],
              0xfec849,
              9,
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
  part(spine, [0, 0.738, 0.082], () => {
    s.at(
      0,
      0,
      0,
      0,
      () => {
        // Broken planes of the jaw and cheeks leave the mouth and eye sockets in shadow.
        s.form(
          [
            [-0.094, 0.097, 0.104, 0, -0.039],
            [-0.016, 0.154, 0.14],
            [0.084, 0.158, 0.145],
            [0.143, 0.12, 0.123, 0, -0.021],
            [0.172, 0.061, 0.079, 0, -0.023],
          ],
          skin,
          10,
        )
        s.oval(0, -0.082, 0.088, 0.117, 0.092, 0.069, pitchBlack)
        s.oval(0, -0.13, 0.14, 0.059, 0.024, 0.017, rot, true)
        s.form(
          [
            [-0.189, 0.071, 0.043, 0, 0.064],
            [-0.162, 0.102, 0.071, 0, 0.076],
            [-0.131, 0.099, 0.049, 0, 0.088],
          ],
          lip,
          7,
        )
        for (let side of [-1, 1]) {
          const x = 0.066 * side
          s.oval(0.15 * side, -0.023, 0, 0.032, 0.049, 0.023, side > 0 ? skin : rot, true)
          s.oval(x, -0.001, 0.119, 0.074, 0.054, 0.038, 0x221520, false, 0, side * 0.28, side * 0.18)
          s.oval(x, 0.001, 0.154, 0.032, 0.017, 0.012, eyes, false, 0, side * 0.24, side * 0.19)
          s.oval(x, 0.001, 0.164, 0.013, 0.016, 0.008, 0xfffedc, true)
          s.oval(
            0.063 * side,
            0.044,
            0.13,
            0.079,
            0.026,
            0.032,
            shade(skin, 0.8),
            true,
            0.09,
            side * 0.31,
            0.31 * side,
          )
          s.oval(
            0.096 * side,
            -0.057,
            0.099,
            0.047,
            0.034,
            0.047,
            side > 0 ? skin : rot,
            true,
            0.32,
            side * 0.33,
            -side * 0.61,
          )
          s.rod(
            [side * 0.126, -0.078, 0.047],
            [side * 0.084, -0.161, 0.102],
            0.033,
            side > 0 ? lip : rot,
            0.026,
            6,
          )
          s.rod([side * 0.13, 0.072, 0.047], [side * 0.159, 0.13, -0.049], 0.021, hair, 0.002, 5)
          s.face(
            [
              [side * 0.039, -0.028, 0.152],
              [side * 0.064, -0.018, 0.15],
              [side * 0.071, -0.091, 0.135],
            ],
            side < 0 ? rot : vein,
          )
          s.rod([0.089 * side, 0.079, 0.12], [0.064 * side, 0.112, 0.114], 0.006, vein, 0.003, 4)
        }
        s.oval(0, -0.022, 0.143, 0.023, 0.043, 0.028, lip, true, -0.18)
        s.oval(0.004, -0.038, 0.162, 0.021, 0.014, 0.013, pitchBlack, true)
        for (let j = 0; j < 7; j++) {
          const x = (j - 3) * 0.021,
            z = 0.154 - Math.abs(x) * 0.15
          if ((j + variant) % 5 !== 0)
            s.rod([x, -0.052, z], [x, -0.068 - r() * 0.025, z + 0.004], 0.011, ivory, 0.007, 5)
          if (j % 3 !== 1) s.rod([x, -0.141, z], [x, -0.13 + r() * 0.021, z + 0.002], 0.011, ivory, 0.006, 5)
        }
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
        } else if (variant !== 2 || boss || usher) {
          s.oval(0, 0.109, -0.043, 0.176, 0.101, 0.163, hair, false, -0.29)
          for (let i = 0; i < 15; i++) {
            const x = r() * 0.276 - 0.138
            s.rod(
              [x, 0.135, 0.066 + r() * 0.046],
              [x + r() * 0.063 - 0.036, 0.145 + r() * 0.129, r() * 0.115 - 0.18],
              0.045,
              shade(hair, 0.6 + r() * 0.51),
              0.003,
              5,
            )
          }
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
      [1.07, 1.045, 1.06],
    )
  })
  for (const side of [-1, 1]) {
    const thick = fat ? 1.26 : 1
    const arm = part(spine, [side * shoulders, 0.464, -0.012], () => {
      s.at(
        0,
        0,
        0,
        0,
        () => {
          s.form(
            [
              [-0.362, 0.059, 0.062],
              [-0.204, 0.081, 0.081],
              [0, 0.098, 0.091],
            ],
            skin,
          )
          s.form(
            [
              [-0.198, 0.095, 0.095],
              [-0.039, 0.111, 0.114],
              [0.044, 0.106, 0.095],
              [0.079, 0.073, 0.071],
            ],
            cloth,
          )
          s.oval(0, -0.363, 0, 0.059, 0.068, 0.06, lip, true)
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
          gash(-side * 0.025, -0.277, 0.063, 0.039, 5)
        },
        0,
        0,
        [thick, 1, thick],
      )
    })
    part(arm, [0, -0.35, 0], () => {
      s.at(
        0,
        0,
        0,
        0,
        () => {
          s.form(
            [
              [-0.315, 0.041, 0.041],
              [-0.216, 0.047, 0.049],
              [-0.104, 0.067, 0.071],
              [-0.012, 0.059, 0.066],
            ],
            skin,
          )
          s.rod([0.041, -0.09, 0.03], [0.036, -0.236, 0.014], 0.016, rot, 0.009, 5)
          s.oval(0, -0.346, 0.012, 0.063, 0.089, 0.039, lip)
          s.rod([-0.03 * side, -0.332, 0.014], [-0.085 * side, -0.401, 0.05], 0.024, skin, 0.014, 5)
          for (let j = 0; j < 4; j++) {
            const x = (j - 1.5) * 0.026
            const a: XYZ = [x * 1.63, -0.469 + Math.abs(x) * 0.82, 0.012 + r() * 0.026]
            s.rod([x, -0.384, 0.018], a, 0.015, skin, 0.012, 5)
            s.rod(a, [x * 1.7, a[1] - 0.03, a[2] + 0.048], 0.013, lip, 0.006, 5)
            if (leap) {
              const tip: XYZ = [x * 2.8, a[1] - 0.148, a[2] + 0.086]
              s.rod(a, tip, 0.021, ivory, 0.009, 5)
              s.rod(tip, [tip[0], tip[1] - 0.03, tip[2] + 0.045], 0.012, eyes, 0.001, 5)
            }
          }
          if (boss || (side > 0 && variant === 0)) s.rod([0, -0.295, 0], [0, -0.247, 0], 0.052, 0x2b252a, 0.057)
        },
        0,
        0,
        [thick, 1, thick],
      )
    })
    const thigh = part(root, [0.103 * side, -0.005, 0], () => {
      s.form(
        [
          [-0.402, 0.077, 0.078],
          [-0.264, 0.084, 0.094],
          [-0.113, 0.098, 0.115],
          [0.016, 0.109, 0.115],
        ],
        pants,
      )
      s.box(0.086 * side, -0.166, 0.008, 0.034, 0.164, 0.142, shade(pants, 0.81))
      s.oval(0, -0.396, 0.008, 0.083, 0.092, 0.085, side > 0 ? lip : pants)
      if (side < 0) gash(0.012, -0.261, 0.081, 0.049, 5)
    })
    part(thigh, [0, -0.395, 0], () => {
      s.form(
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
      s.form(
        [
          [-0.475, 0.086, 0.147, 0, 0.054],
          [-0.4, 0.088, 0.15, 0, 0.055],
          [-0.353, 0.077, 0.098, 0, 0.024],
          [-0.316, 0.071, 0.074],
        ],
        0x221e24,
      )
      s.box(0, -0.449, 0.056, 0.146, 0.046, 0.269, pitchBlack)
      if (kind === 'skater')
        for (const dz of [-0.035, 0.14]) {
          s.rod([-0.1, -0.46, dz], [0.1, -0.46, dz], 0.049, eyes, 0.049, 8)
          s.box(0, -0.393, 0.063, 0.178, 0.062, 0.313, cloth)
        }
    })
  }
  const geometry = s.geometry()
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(idx, 4))
  geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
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
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true })
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.edgeLight = { value: edgeLight }
      shader.uniforms.fillLight = { value: fillLight }
      shader.fragmentShader =
        'uniform vec3 edgeLight; uniform vec3 fillLight;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec3 toward=normalize(vViewPosition);
        float edge=pow(1.-abs(dot(toward,normal)),2.6);
        float lightDir=clamp(dot(vec3(.59,.72,-.21),normal),0.,1.);
        outgoingLight+=edge*(edgeLight*lightDir+fillLight*(1.-lightDir)*.47)*.49;
        outgoingLight+=diffuseColor.rgb*vec3(.88,.96,1.)*(.42+.23*lightDir);
        outgoingLight+=max(vColor.rgb-vec3(1.1),vec3(0.))*.88;
        #include <opaque_fragment>`,
        )
    }
    const mesh = new T.SkinnedMesh(skin.geometry, mat)
    mesh.frustumCulled = false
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
    const run = z.kind === 'sprinter' || z.kind === 'leaper' || z.kind === 'skater' || z.rush > 0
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
    const bob = (0.036 * Math.cos(gait * 2) - 0.023) * z.moving + 0.008 * Math.cos(time * 3 + z.id)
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
    m.scale.setScalar(z.size * shrink)
    m.position.set(z.x, z.y + height, z.z)
    m.rotation.set(0, z.yaw, 0)
    b[0].position.set(
      0.03 * stride + 0.095 * limp * z.side + 0.21 * roll * fall,
      (0.87 + bob) * standing + 0.176 * fall - 0.16 * limp - 0.27 * buckle + bounce,
      fall * direction * 0.41 - (snap + chest) * 0.06 * z.front,
    )
    b[0].rotation.set(
      direction * fall * 1.53 - buckle * 0.21 + fold * 0.12,
      -0.14 * stride + twist * 0.24 + roll * fall * 0.64,
      0.05 * stride - limp * z.side * 0.25 + roll * fall,
      'YXZ',
    )
    b[1].rotation.set(
      (0.167 + (run ? 0.216 : 0) + 0.35 * stun) * standing +
        impact * 0.23 -
        swing * 0.16 +
        0.081 * stride +
        stagger +
        0.43 * buckle +
        0.32 * windup +
        0.27 * air -
        direction * fall * 0.076,
      0.2 * stride + twist,
      (tilt * 0.058 - 0.088 * stride) * standing - z.side * (chest * 0.21 + snap * 0.11 + fold * 0.16),
    )
    b[2].rotation.set(
      (-0.142 - (run ? 0.19 : 0) + 0.09 * Math.cos(gait * 2)) * standing +
        (spit ? swing * 0.6 : 0) -
        howl * 0.48 -
        (windup + air) * 0.27 +
        z.front * (snap * (arch ? -1.02 : -0.59) + chest * 0.27) +
        fold * 0.34 -
        direction * fall * 0.3,
      0.1 * Math.sin(gait + 2) - 0.13 * stride - twist + snap * z.side * (arch ? 0.48 : 1.12),
      tilt * 0.115 + roll * fall * 0.44 - z.side * snap * 0.48 + limp * z.side * 0.35,
    )
    for (let k = 0; k < 2; k++) {
      const side = k * 2 - 1,
        start = 3 + k * 4,
        step = side * stride
      const knee = Math.max(0, -side * Math.sin(gait)) * z.moving * standing
      const struck = z.side === side
      const swingArm = run
        ? -0.74 + step * 1.07
        : -1.026 + step * 0.32 + 0.24 * side * tilt + 0.197 * Math.cos(z.id * 2)
      const reach = (spit ? -0.47 : swingArm) - impact * 0.84 - armDrop - stun * 0.2
      const fling = chest * (struck ? 1.24 : -0.39) + snap * (struck ? 0.7 : 0.23)
      const raise = z.kind === 'siren' ? 0.42 + 0.68 * howl : 0
      b[start].rotation.set(
        (reach + raise + windup * 1.36 - air * 0.84) * standing + direction * 0.17 * fall + fling + 0.46 * fold,
        side * (-0.21 + 0.14 * stride + 0.62 * fold),
        side *
          (0.162 +
            Math.abs(step) * 0.16 +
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
        (-(run ? 0.99 : 0.51) - 0.15 * step + swing * 0.22 + impact * 0.36) * standing -
          fold * 0.87 +
          air * 0.6 -
          0.19 * fall,
        0.22 * side,
        side * (-0.164 + 0.25 * step - fold * 1.13 + fling * 0.41),
      )
      const bend = (struck ? 1.02 : 0.39) * limp + buckle * 0.94 + windup * 0.84 + air * (k ? 0.72 : 0.24)
      b[start + 2].rotation.set(
        (run ? 1.01 : 0.525) * step -
          0.13 * standing -
          0.28 * knee -
          0.7 * bend +
          0.09 * side * fall +
          0.23 * snap * side,
        0.068 * side,
        side * (0.055 + fall * 0.23 + air * 0.17),
      )
      b[start + 3].rotation.set(0.189 + knee * (run ? 1.07 : 0.69) + 1.31 * bend, 0, 0)
    }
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
          start = 3 + k * 4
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
        b[start + 2].rotation.set(
          -0.087 - (near ? 0.79 : 0.25) * curl + 0.48 * swing - kick * 0.16,
          0.073 * sign,
          sign * (0.205 + 0.32 * curl),
        )
        b[start + 3].rotation.set(0.123 + curl * (near ? 1.46 : 0.81) + Math.abs(whip) * 0.31, 0, 0)
      }
    }
    const flash = clamp(1 - (hitDuration - z.hit) / 0.105, 0, 1) * 0.59
    const e = m.material.emissive
    e.setRGB(flash, flash * (z.zone === 'head' ? 0.7 : 0.25), flash * 0.16)
    if (z.ice > 0) e.add(new T.Color(0.025, 0.18, 0.49))
    if (z.burn > 0) e.add(new T.Color(0.44 + 0.11 * Math.sin(time * 32), 0.035, 0))
    if (z.frenzy > 0 && !z.death) e.add(new T.Color(0.19 + Math.sin(time * 13) * 0.07, 0, 0.056))
    if (plated(z)) e.add(new T.Color(0.005, 0.045, 0.18))
    if (swing)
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
  update(zs: Zombie[], time: number, wave = 1, elapsed = 0, cinema = false) {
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
