import * as T from 'three'
import { isBoss, INFECTION, type Kind } from './content'
import { type Zombie } from './game'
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
  const sprint = kind === 'sprinter',
    usher = kind === 'usher',
    boss = kind === 'manager',
    fat = kind === 'brute' || boss,
    spit = kind === 'bloater'
  const [top, trousers, face] = clothes[variant]
  const cloth = usher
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
    skin = boss ? 0x948476 : spit ? 0x9aae59 : sprint ? 0x989071 : face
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
        if (variant !== 2 || boss || usher) {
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
    const run = z.kind === 'sprinter' || z.rush > 0,
      boss = isBoss(z.kind),
      spit = z.kind === 'bloater'
    const gait = z.phase,
      stride = Math.cos(gait) * z.moving,
      f = z.death > 0 ? clamp(z.death * 2.42, 0, 1) : 0
    const fall = f * f * (3 - 2 * f),
      swing = z.wind > 0 ? 1 - z.wind / z.delay : 0
    const impact = Math.sin(Math.PI * clamp(z.anim / 0.42, 0, 1))
    const shrink = 1 - clamp((z.death - 1.01) / 0.54, 0, 1)
    const armDrop = swing * (boss ? 0.98 : 0.36)
    const bob = (0.036 * Math.cos(gait * 2) - 0.023) * z.moving + 0.008 * Math.cos(time * 3 + z.id)
    const stun = z.stun > 0 ? Math.min(1, z.stun * 4) : 0
    const tilt = z.id % 2 === 0 ? 1 : -1
    m.scale.setScalar(z.size * shrink)
    m.position.set(z.x, 0, z.z)
    m.rotation.set(0, z.yaw, 0)
    b[0].position.set(0.03 * stride, (0.87 + bob) * (1 - fall) + 0.145 * fall, fall * -0.42)
    b[0].rotation.set(-fall * 1.52, -0.14 * stride, tilt * 0.26 * fall + 0.05 * stride, 'YXZ')
    b[1].rotation.set(
      0.167 + (run ? 0.216 : 0) + impact * 0.23 - swing * 0.16 + 0.35 * stun + 0.081 * stride - 0.87 * z.hit,
      0.2 * stride,
      tilt * 0.058 - 0.088 * stride,
    )
    b[2].rotation.set(
      -0.142 -
        (run ? 0.19 : 0) +
        0.09 * Math.cos(gait * 2) -
        z.hit * 1.9 +
        fall * 0.78 +
        (spit ? swing * 0.6 : 0),
      0.1 * Math.sin(gait + 2) - 0.13 * stride,
      tilt * (0.115 + f * 0.21),
    )
    for (let k = 0; k < 2; k++) {
      const side = k * 2 - 1,
        start = 3 + k * 4,
        step = side * stride
      const lift = Math.max(0, -side * Math.sin(gait)) * z.moving
      const swingArm = run
        ? -0.74 + step * 1.07
        : -1.026 + step * 0.32 + 0.24 * side * tilt + 0.197 * Math.cos(z.id * 2)
      const reach = (spit ? -0.47 : swingArm) - impact * 0.84 - armDrop - stun * 0.2
      b[start].rotation.set(
        reach * (1 - fall) - 0.37 * fall + z.hit,
        side * (-0.21 + 0.14 * stride),
        side * (0.162 + Math.abs(step) * 0.16 + fall * 0.74 + armDrop * 0.22),
        'ZXY',
      )
      b[start + 1].rotation.set(
        -(run ? 0.99 : 0.51) - 0.15 * step + swing * 0.22 + impact * 0.36,
        0.22 * side,
        side * (-0.164 + 0.25 * step),
      )
      b[start + 2].rotation.set(
        (run ? 1.01 : 0.525) * step - 0.13 - 0.28 * lift + 0.14 * side * fall,
        0.068 * side,
        0.055 * side + fall * 0.23 * side,
      )
      b[start + 3].rotation.set(0.189 + lift * (run ? 1.07 : 0.69) + 0.13 * fall, 0, 0)
    }
    const flash = Math.min(0.56, z.hit * 5)
    const e = m.material.emissive
    e.setRGB(flash, flash * 0.3, flash * 0.16)
    if (z.ice > 0) e.add(new T.Color(0.025, 0.18, 0.49))
    if (z.burn > 0) e.add(new T.Color(0.44 + 0.11 * Math.sin(time * 32), 0.035, 0))
    if (z.wind > 0) e.add(new T.Color(swing * (spit ? 0.07 : 0.276), spit ? 0.27 * swing : 0.004, 0))
    m.material.color.setRGB(1, 1, 1).multiplyScalar(1 - fall * 0.64)
    this.shadow.position.set(z.x, 0.022, z.z)
    this.shadow.scale.set(1.53 * z.size, (1.1 + fall) * z.size, 1)
    this.shadow.material.opacity = shrink * 0.73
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
