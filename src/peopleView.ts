import * as T from 'three'
import { Shapes, shade, spot, type XYZ } from './geometry'
import { clamp, dist, rng } from './math'
import { trades, type Person } from './people'
import type { Game } from './game'

const skinTones = [
  0x623828, 0x80482f, 0x9d5d40, 0xb66c47, 0xc9855c, 0xd49c72, 0xeba978, 0xe6b28a, 0xf4c19e, 0xffc9a2,
]
const dye = [
  0x38252b, 0x171826, 0x1d181a, 0x572c23, 0x18131a, 0x935334, 0xd4944c, 0x2f1e1b, 0xb5a6a0, 0x722948, 0x163c50,
]
const colors = [
  0x275981, 0xe44a4c, 0xffb033, 0x27595d, 0x944c93, 0x892a38, 0x387857, 0x85cede, 0x8e97c8, 0xd26439, 0xbfe397,
  0x307e94,
]
const ivory = 0xffefd5,
  ink = 0x192331,
  gold = 0xffb137,
  white = 0xfff6ee
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })
const shadowGeo = new T.PlaneGeometry(1.25, 0.83)
const shadowMat = new T.MeshBasicMaterial({
  color: 0x0b0916,
  transparent: true,
  opacity: 0.64,
  map: spot(true),
  depthWrite: false,
})

// A single skinned draw per person. Each wardrobe piece is attached to the
// joint that carries it, including the sleeves, trouser cuffs and footwear.
type Walker = Pick<Person, 'id' | 'x' | 'z' | 'seed' | 'yaw' | 'phase' | 'stride'> &
  Partial<Pick<Person, 'job' | 'weapon' | 'panic' | 'wave' | 'surrender' | 'impact' | 'calling'>> & {
    officer?: boolean
  }

function tailor(a: Walker) {
  const r = rng(a.seed),
    pick = (list: number[]) => list[Math.floor(r() * list.length)]
  const skin = pick(skinTones),
    hair = pick(dye),
    cut = Math.floor(8 * r()),
    slim = r() < 0.52
  const style = a.job ? trades[a.job][0] : 'police'
  const uniform = style === 'rescue' || style === 'vest'
  const shirt = a.officer
    ? 0x234169
    : a.weapon
      ? 0x20567a
      : style === 'scrubs'
        ? pick([0x388eb3, 0x248677, 0x7e71ad])
        : style === 'suit'
          ? 0x2d394a
          : style === 'chef'
            ? ivory
            : style === 'rescue'
              ? 0x363849
              : style === 'ranger'
                ? 0x7a8651
                : pick(colors)
  const accent = a.officer ? 0x639bcc : uniform ? 0xffcb3c : pick(colors)
  const denim = a.officer
    ? 0x192b43
    : style === 'scrubs' || style === 'coveralls'
      ? shirt
      : pick([0x253248, 0x405d79, 0x472f49, 0x332932, 0x77614c, 0x454f33])
  const boots = a.officer || uniform || style === 'ranger' || style === 'coveralls'
  const foot = a.officer ? ink : boots ? 0x51372c : pick([ivory, denim, accent, ink])
  const hat = a.officer || uniform || ['chef', 'beret', 'hood', 'pack', 'ranger', 'coveralls'].includes(style)
  const longSleeve = boots || style === 'suit' || style === 'jacket' || style === 'coat' || style === 'hood'
  const skirt = slim && ['coat', 'phones', 'camera', 'suit', 'beret'].includes(style)
  const scarf = !hat && cut === 7
  const skinHighlight = shade(skin, 1.1)
  const s = new Shapes(true)
  const bones: T.Bone[] = [],
    locations: XYZ[] = [],
    indices: number[] = [],
    weights: number[] = []
  function part(parent: number, offset: XYZ, fn: () => void) {
    const id = bones.length,
      bone = new T.Bone(),
      base = locations[parent] ?? [0, 0, 0]
    const pos: XYZ = [base[0] + offset[0], base[1] + offset[1], base[2] + offset[2]]
    locations.push(pos)
    bone.position.set(...offset)
    bones.push(bone)
    bones[parent]?.add(bone)
    s.at(...pos, 0, fn)
    while (indices.length < s.vertices * 4) {
      indices.push(id, 0, 0, 0)
      weights.push(255, 0, 0, 0)
    }
    return { id, bone }
  }
  const hips = part(-1, [0, 0.884, 0], () => {
    s.round(
      [
        [-0.078, 0.166, 0.107],
        [0.003, 0.212, 0.145],
        [0.1, 0.186, 0.138],
      ],
      denim,
    )
    if (skirt) {
      s.round(
        [
          [-0.266, 0.257, 0.213],
          [-0.06, 0.213, 0.155],
          [0.099, 0.193, 0.155],
        ],
        denim,
      )
      s.round(
        [
          [-0.265, 0.262, 0.219],
          [-0.24, 0.258, 0.213],
        ],
        accent,
      )
    }
    s.round(
      [
        [0.059, 0.199, 0.155],
        [0.11, 0.197, 0.154],
      ],
      ink,
    )
    s.box(0, 0.088, 0.156, 0.084, 0.046, 0.014, gold)
  })
  const chest = part(hips.id, [0, 0.095, 0], () => {
    const waist = slim ? 0.161 : 0.19
    s.round(
      [
        [0, 0.186, 0.143],
        [0.16, waist, 0.126],
        [0.36, 0.209, 0.148],
        [0.44, 0.224, 0.123],
        [0.493, 0.106, 0.089],
      ],
      shirt,
    )
    if (style === 'hood' || style === 'phones') {
      s.box(0, 0.132, 0.131, 0.216, 0.077, 0.015, shade(shirt, 0.72))
      for (const k of [-1, 1]) s.rod([0.065 * k, 0.473, 0.127], [0.048 * k, 0.347, 0.156], 0.007, ivory)
      s.box(0, 0.247, 0.146, 0.083, 0.083, 0.014, accent, 0, 0, 0.785)
    }
    s.rod([0, 0.44, 0], [0, 0.569, 0], 0.073, skin)
    s.rod([0, 0.466, 0], [0, 0.493, 0], 0.13, style === 'suit' ? ivory : shade(shirt, 0.7), 0.107)
    if (style === 'suit' || style === 'jacket' || style === 'coat') {
      s.face(
        [
          [-0.103, 0.46, 0.12],
          [0.103, 0.46, 0.12],
          [0, 0.082, 0.147],
        ],
        ivory,
      )
      for (const k of [-1, 1])
        s.face(
          [
            [k * 0.102, 0.457, 0.132],
            [k * 0.148, 0.347, 0.118],
            [0, 0.052, 0.15],
          ],
          shade(shirt, 1.6),
        )
      if (style === 'suit') s.box(0, 0.332, 0.162, 0.042, 0.25, 0.027, 0xda4940)
      if (style === 'coat')
        s.round(
          [
            [-0.23, 0.262, 0.192],
            [0.13, 0.18, 0.153],
          ],
          shirt,
        )
    }
    if (a.officer) {
      s.shell(0, 0.265, 0, 0.377, 0.31, 0.317, 0.05, 0x101c30)
      for (const k of [-1, 1]) {
        s.box(k * 0.126, 0.411, 0.119, 0.079, 0.125, 0.044, ink)
        s.box(k * 0.111, 0.195, 0.157, 0.109, 0.093, 0.044, 0x2b4053)
        s.box(k * 0.194, 0.019, 0, 0.059, 0.126, 0.152, ink)
      }
      s.box(0.09, 0.347, 0.162, 0.067, 0.075, 0.015, gold, 0, 0, 0.785)
      s.box(-0.088, 0.333, 0.165, 0.091, 0.024, 0.014, ivory)
      s.box(-0.142, 0.423, 0.156, 0.062, 0.091, 0.039, ink)
      s.rod([-0.152, 0.437, 0.145], [-0.17, 0.555, 0.155], 0.008, ink)
      s.box(0, 0.289, -0.162, 0.277, 0.051, 0.014, ivory)
    }
    if (style === 'stripe' || uniform) {
      for (let i = 0; i < (uniform ? 2 : 5); i++) {
        const y = 0.032 + i * (uniform ? 0.25 : 0.071)
        const rx = (h: number) =>
          h < 0.16 ? 0.186 + ((waist - 0.186) * h) / 0.16 : waist + ((0.209 - waist) * (h - 0.16)) / 0.2
        s.round(
          [
            [y, rx(y) + 0.004, 0.137 + 0.115 * Math.abs(y - 0.16)],
            [y + 0.032, rx(y + 0.032) + 0.004, 0.14 + 0.115 * Math.abs(y - 0.16)],
          ],
          uniform ? gold : ivory,
        )
      }
      if (uniform) for (const k of [-1, 1]) s.box(k * 0.114, 0.319, 0.124, 0.052, 0.286, 0.021, 0xff853c)
    }
    if (style === 'hood' || style === 'pack') {
      s.oval(0, 0.411, -0.125, 0.218, 0.17, 0.103, shade(shirt, 0.68))
      s.shell(0, 0.237, -0.182, 0.351, 0.412, 0.181, 0.077, accent)
      s.shell(0, 0.181, -0.278, 0.273, 0.172, 0.045, 0.036, ink)
      for (const k of [-1, 1]) s.box(k * 0.145, 0.291, 0.099, 0.042, 0.355, 0.03, ink, 0, 0, k * -0.206)
      if (a.weapon) {
        s.box(0, 0.274, 0.155, 0.131, 0.131, 0.022, gold, 0, 0, Math.PI / 4)
        s.box(0, 0.274, 0.17, 0.063, 0.063, 0.015, ink, 0, 0, Math.PI / 4)
        for (const k of [-1, 1]) s.box(k * 0.125, 0.33, 0.133, 0.056, 0.05, 0.028, gold, 0, 0, -k * 0.206)
      }
    }
    if (style === 'chef' || style === 'apron' || style === 'coveralls') {
      const apron = style === 'coveralls' ? denim : style === 'chef' ? 0x97313f : 0x804732
      s.box(0, 0.19, 0.139, 0.258, 0.363, 0.031, apron)
      s.box(0, -0.055, 0.151, 0.389, 0.234, 0.023, apron)
      s.box(0, 0.12, 0.16, 0.176, 0.086, 0.014, shade(apron, 0.65))
      for (const k of [-1, 1]) s.box(k * 0.11, 0.405, 0.112, 0.045, 0.127, 0.047, apron)
    }
    if (style === 'scrubs') {
      s.box(-0.096, 0.311, 0.139, 0.082, 0.104, 0.013, ivory)
      for (const k of [-1, 1])
        s.box(-0.096, 0.31, 0.149, k > 0 ? 0.021 : 0.066, k > 0 ? 0.066 : 0.021, 0.012, 0xdb3238)
    }
    if (style === 'camera') {
      for (const k of [-1, 1]) s.rod([0.12 * k, 0.46, 0.071], [0.083 * k, 0.208, 0.182], 0.011, ink)
      s.box(0, 0.18, 0.192, 0.215, 0.132, 0.095, ink)
      s.rod([0, 0.18, 0.226], [0, 0.18, 0.333], 0.06, 0x515363)
      s.rod([0, 0.18, 0.331], [0, 0.18, 0.343], 0.044, 0x163455)
    }
    if (style === 'beret' || style === 'ranger') {
      s.rod([0, 0.441, 0], [0, 0.516, 0], 0.139, accent)
      s.box(0.087, 0.355, 0.146, 0.079, 0.23, 0.034, accent, 0, 0, -0.37)
    }
  })
  const head = part(chest.id, [0, 0.656, 0.01], () => {
    s.round(
      [
        [-0.15, 0.052, 0.066, 0, 0.043],
        [-0.11, 0.101, 0.105, 0, 0.018],
        [-0.035, 0.129, 0.131],
        [0.052, 0.134, 0.135],
        [0.134, 0.111, 0.11],
        [0.169, 0.054, 0.061],
      ],
      skin,
      14,
    )
    const glasses = style === 'coat' || r() < 0.17
    for (const k of [-1, 1]) {
      s.oval(k * 0.131, -0.021, 0, 0.026, 0.044, 0.024, skin)
      if (slim) s.oval(k * 0.136, -0.059, 0.013, 0.011, 0.018, 0.011, gold)
      const x = 0.051 * k
      s.oval(x, -0.008, 0.121, 0.029, 0.014, 0.009, 0xffe5c6)
      s.oval(x, -0.007, 0.129, 0.013, 0.015, 0.006, 0x302323)
      s.oval(x - 0.004, -0.002, 0.135, 0.0035, 0.0035, 0.002, white, true)
      if (glasses) {
        s.box(x, 0.014, 0.148, 0.096, 0.011, 0.012, ink)
        s.box(x, -0.033, 0.147, 0.083, 0.009, 0.011, ink)
        for (const j of [-1, 1]) s.box(x + j * 0.044, -0.009, 0.148, 0.008, 0.051, 0.011, ink)
        s.box(k * 0.114, 0.009, 0.074, 0.01, 0.013, 0.153, ink, 0, -k * 0.28)
      }
    }
    if (glasses) s.box(0, 0, 0.145, 0.026, 0.009, 0.011, ink)
    s.oval(0, -0.038, 0.133, 0.016, 0.026, 0.019, skinHighlight)
    s.oval(0, 0.101, -0.026, 0.148, 0.103, 0.148, hair)
    s.oval(0, 0.039, -0.072, 0.138, 0.123, 0.09, hair)
    if (scarf) {
      s.oval(0, 0.062, -0.046, 0.161, 0.165, 0.181, accent)
      for (const k of [-1, 1]) s.oval(k * 0.131, -0.045, 0.014, 0.046, 0.157, 0.095, accent)
      s.round(
        [
          [-0.216, 0.201, 0.177],
          [-0.156, 0.166, 0.148],
          [-0.121, 0.14, 0.131],
        ],
        accent,
      )
    } else if (hat) {
      if (slim) s.oval(0, -0.046, -0.106, 0.144, 0.136, 0.067, hair)
    } else if (cut === 0 || cut === 1) {
      for (let j = 0; j < 13; j++)
        s.oval(
          0.12 * Math.sin(2.4 * j),
          0.119 + r() * 0.066,
          0.116 * Math.cos(2.4 * j),
          0.071,
          0.074,
          0.068,
          hair,
        )
      if (cut === 1) for (const k of [-1, 1]) s.oval(k * 0.151, 0.051, -0.045, 0.073, 0.146, 0.116, hair)
    } else if (cut === 2 || cut === 3) {
      s.oval(0, 0.147, -0.14, 0.084, 0.094, 0.095, hair)
      if (cut === 3) s.oval(0, -0.048, -0.174, 0.075, 0.23, 0.074, hair)
    } else if (cut === 4) {
      for (const k of [-1, 1])
        for (let i = -1; i < 2; i++)
          s.rod([k * 0.129, 0.081, i * 0.055], [k * 0.15, -0.209 + r() * 0.066, i * 0.069], 0.029, hair, 0.019)
    } else if (cut === 5 && !slim) {
      s.oval(0, -0.12, 0.033, 0.11, 0.071, 0.087, hair)
      for (const k of [-1, 1]) s.oval(k * 0.097, -0.077, 0.052, 0.026, 0.063, 0.037, hair)
    } else s.oval(-0.041, 0.107, 0.067, 0.111, 0.067, 0.091, hair, false, 0, 0, 0.24)
    if (a.officer) {
      s.rod([0, 0.079, 0], [0, 0.158, 0], 0.159, ink, 0.18, 14)
      s.oval(0, 0.157, 0, 0.184, 0.066, 0.186, shirt)
      s.oval(0, 0.087, 0.142, 0.148, 0.019, 0.102, ink)
      s.box(0, 0.146, 0.18, 0.044, 0.046, 0.018, gold, 0, 0, 0.785)
    } else if (style === 'chef') {
      s.rod([0, 0.08, 0], [0, 0.27, 0], 0.152, ivory, 0.16)
      for (let j = 0; j < 6; j++)
        s.oval(Math.sin(j) * 0.111, 0.277, Math.cos(j) * 0.111, 0.084, 0.088, 0.084, white)
    } else if (style === 'beret' || style === 'hood') {
      s.oval(0.019, 0.17, 0, 0.191, 0.112, 0.172, accent, false, 0, 0, 0.18)
      s.rod([0, 0.076, 0], [0, 0.114, 0], 0.153, ink)
    } else if (style === 'ranger' || uniform || style === 'pack' || style === 'coveralls') {
      const c = uniform || a.weapon ? gold : style === 'ranger' ? 0xb88449 : shirt
      s.oval(0, 0.12, 0, 0.168, 0.119, 0.174, c)
      if (style === 'ranger' || uniform) s.rod([0, 0.092, 0], [0, 0.113, 0], uniform ? 0.205 : 0.241, c)
      else s.oval(0, 0.087, 0.133, 0.133, 0.017, 0.112, c)
      s.box(0, 0.142, 0.157, 0.052, 0.048, 0.011, ink)
    } else if (style === 'phones') {
      for (const k of [-1, 1]) {
        s.oval(k * 0.153, 0, 0, 0.042, 0.078, 0.068, ink)
        s.oval(k * 0.182, 0, 0, 0.018, 0.052, 0.049, accent)
        s.rod([k * 0.155, 0.01, 0], [k * 0.126, 0.17, 0], 0.024, ink)
      }
    }
  })
  const expression = [-1, 1].map((k) => {
    const brow = part(head.id, [k * 0.051, 0.022, 0.124], () => s.oval(0, 0, 0, 0.033, 0.007, 0.01, hair))
    const lip = part(head.id, [0, -0.084, 0.133], () =>
      s.rod([0, 0, 0], [k * 0.038, 0.007, -0.01], 0.0065, shade(skin, 0.24), 0.004, 7),
    )
    return { k, brow: brow.bone, lip: lip.bone }
  })
  const limbs = [-1, 1].map((k) => {
    const arm = part(chest.id, [k * 0.224, 0.404, 0], () => {
      s.oval(0, 0, 0, 0.085, 0.081, 0.093, shirt)
      s.rod([0, 0, 0], [0, -0.293, 0], 0.078, shirt, 0.068)
      s.rod([0, -0.182, 0], [0, -0.224, 0], 0.074, uniform ? gold : accent)
    })
    const elbow = part(arm.id, [0, -0.289, 0], () => {
      s.oval(0, 0, 0, 0.061, 0.069, 0.061, longSleeve ? shirt : skin)
      s.rod([0, 0, 0], [0, -0.254, 0], 0.062, longSleeve ? shirt : skin, 0.041)
      s.rod([0, -0.193, 0], [0, -0.219, 0], 0.051, ink)
      s.oval(0, -0.29, 0, 0.04, 0.069, 0.052, skin)
      for (let i = 0; i < 4; i++)
        s.oval(0, -0.351 + Math.abs(i - 1) * 0.006, (i - 1.5) * 0.021, 0.017, 0.046, 0.013, skin)
      s.oval(-k * 0.029, -0.276, 0.032, 0.027, 0.042, 0.022, skin)
    })
    const phone =
      k === 1 && !a.officer
        ? part(elbow.id, [-0.043, -0.304, 0], () => {
            s.shell(0, 0, 0, 0.022, 0.164, 0.081, 0.008, ink)
            s.box(0.011, 0, 0, 0.004, 0.135, 0.067, 0x85dcff)
          }).bone
        : undefined
    const thigh = part(hips.id, [k * 0.103, 0, 0], () => {
      s.rod([0, 0, 0], [0, -0.397, 0], 0.103, denim, 0.079, 10)
      if (boots) s.box(k * 0.089, -0.246, 0, 0.053, 0.152, 0.147, shade(denim, 0.7))
      s.oval(0, -0.394, 0, 0.081, 0.096, 0.082, denim)
    })
    const shin = part(thigh.id, [0, -0.394, 0], () => {
      s.rod([0, 0, 0], [0, -0.391, 0], 0.079, denim, 0.064)
      s.rod([0, -0.29, 0], [0, -0.327, 0], 0.074, uniform ? gold : shade(denim, 1.45))
      s.shell(0, -0.394, 0.046, 0.153, 0.129, 0.27, 0.032, foot)
      s.box(0, -0.459, 0.046, 0.158, 0.038, 0.28, boots ? ink : ivory)
      s.box(0, -0.329, 0.091, 0.092, 0.013, 0.057, boots ? gold : accent)
    })
    return { k, phone, arm: arm.bone, elbow: elbow.bone, thigh: thigh.bone, shin: shin.bone }
  })
  const geometry = s.geometry()
  geometry.setAttribute('skinIndex', new T.Uint8BufferAttribute(indices, 4))
  geometry.setAttribute('skinWeight', new T.Uint8BufferAttribute(weights, 4, true))
  const body = new T.SkinnedMesh(geometry, material)
  body.add(hips.bone)
  body.bind(new T.Skeleton(bones))
  body.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1.36)
  const height = 0.9 + r() * 0.19,
    width = (slim ? 0.91 : 1.02) + r() * 0.19
  body.scale.set(width, height, width)
  const shadow = new T.Mesh(shadowGeo, shadowMat)
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.065
  body.add(shadow)
  body.receiveShadow = true
  return {
    body,
    pose(time: number) {
      const m = a.stride,
        run = a.panic || a.officer ? 1 : 0
      const sway = Math.sin(a.phase) * m
      const breath = Math.sin(time * 2.3 + a.id)
      const hit = a.impact
      const progress = hit ? hit.elapsed / hit.duration : 0
      const flinch = Math.sin(Math.PI * Math.min(1, progress * 2.4))
      // Fold the knees on a heavy impact, then brace to stand back up.
      const drop = hit?.fall ? Math.min(1, progress * 4, (1 - progress) * 3.1) : 0
      const hands = a.surrender ? (hit ? clamp(progress * 4 - 3, 0, 1) : 1) : 0
      const wave = run || hit || hands || !a.wave ? 0 : clamp(Math.min(a.wave, 1.44 - a.wave) * 4, 0, 1)
      body.position.set(a.x, 0, a.z)
      body.rotation.y = a.yaw
      hips.bone.position.y = 0.881 + 0.006 * breath - 0.03 * m * Math.cos(a.phase * 2) - 0.044 * m * run
      hips.bone.position.y -= 0.48 * drop
      chest.bone.rotation.set(
        0.035 + m * (0.04 + run * 0.21) + 0.72 * drop - 0.47 * flinch,
        -0.125 * sway - 0.27 * flinch,
        0.032 * sway + 0.14 * drop,
      )
      head.bone.rotation.set(
        0.041 * breath - 0.09 * run + 0.19 * hands - 0.24 * flinch,
        0.101 * sway + 0.114 * Math.sin(time + a.id),
        0.06 * wave,
      )
      const alarm = a.officer ? 0.46 : Math.max(hands, run, flinch, drop)
      for (const { k, brow, lip } of expression) {
        brow.position.y = 0.022 + alarm * 0.009
        brow.rotation.z = a.officer ? k * 0.155 : -k * (0.093 + 0.29 * alarm)
        lip.position.y = -0.084 + alarm * 0.007
        lip.rotation.z = -k * 0.46 * alarm
      }
      for (const { k, phone, arm, elbow, thigh, shin } of limbs) {
        const saluting = k === 1 ? wave : 0
        arm.rotation.z = k * (0.119 + saluting * 1.087 + 1.06 * hands + 0.55 * flinch)
        arm.rotation.x = (0.47 + 0.2 * run) * sway * k - 0.21 * saluting + 0.44 * hands + 0.65 * drop
        elbow.rotation.x = -0.2 - 0.84 * m * run - 0.77 * flinch
        elbow.rotation.z = k * 1.59 * hands + saluting * (1.634 + 0.36 * Math.sin(time * 14 + a.id))
        if (phone) {
          const calling = a.calling && !hit && !hands
          phone.scale.setScalar(calling ? 1 : 0)
          if (calling) {
            arm.rotation.set(-1.55, 0, 0.08)
            elbow.rotation.set(-2.48, 0, -0.1)
          }
        }
        const lift = m * Math.max(0, k * Math.cos(a.phase))
        shin.rotation.x = 0.095 + 2.18 * drop + lift * (0.59 + 0.78 * run)
        thigh.rotation.x = -sway * k * (0.42 + 0.29 * run) - shin.rotation.x * 0.56
      }
    },
  }
}

export class PeopleView {
  private models = new Map<Walker, ReturnType<typeof tailor>>()
  private frustum = new T.Frustum()
  private projection = new T.Matrix4()
  private box = new T.Sphere(new T.Vector3(), 1.26)
  constructor(private parent: T.Group) {}
  draw(g: Game, cam: T.PerspectiveCamera, quality: number) {
    for (const m of this.models.values()) m.body.visible = false
    const locals = g.world?.here.neighbours
    if (!locals) return
    this.frustum.setFromProjectionMatrix(
      this.projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
    const p = cam.position
    const actors: Walker[] = [...locals.active]
    for (const u of g.world!.police.units) if (u.officer) actors.push(u.officer)
    const visible = actors
      .filter((a) => {
        const d = dist(a, p)
        if (d > (quality ? 48 : 34) || d < 0.41) return false
        this.box.center.set(a.x, 1, a.z)
        return this.frustum.intersectsSphere(this.box) && g.arena.visible(p, { x: a.x, y: 1.46, z: a.z })
      })
      .sort((a, b) => dist(a, p) - dist(b, p))
    for (const a of visible.slice(0, quality ? 34 : 19)) {
      let model = this.models.get(a)
      if (!model) {
        model = tailor(a)
        this.models.set(a, model)
        this.parent.add(model.body)
      }
      model.body.visible = true
      model.body.castShadow = quality > 0 && dist(a, p) < 17
      model.pose(g.time)
    }
    // Bound GPU memory during a long drive. Re-visiting reuses the same seed.
    for (const [person, m] of this.models) {
      if (this.models.size <= 54) break
      if (!m.body.visible) {
        this.parent.remove(m.body)
        m.body.skeleton.dispose()
        m.body.geometry.dispose()
        this.models.delete(person)
      }
    }
  }
}
