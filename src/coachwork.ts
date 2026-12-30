import { mountSentry } from './sentryView'
import { dentedBody, poseVehicle } from './bodyDamage'
import * as T from 'three'
import { isExotic, bodyColor, type Exotic } from './collection'
import type { Car } from './driving'
import { glow, metal, neon, paint, panel, Shapes, spot, type Color, type XYZ } from './geometry'
import { clamp, mix, TAU, rng } from './math'

type Shape = Exclude<Exotic, 'marauder'> | 'car'
const black = 0x090e17,
  basalt = 0x19212c,
  gray = 0x505967,
  chrome = 0xc5d1dd,
  red = 0xff190b,
  white = 0xfaffff
const sides = [-1, 1]
type Design = {
  // Hood, waist, rear deck, windshield foot, roof front/rear, back glass foot.
  line: number[]
  arch: number
  width: number
  blades: number
  rim: number
}
const profiles: Record<Shape, Design> = {
  rx7: {
    line: [0.498, 0.771, 0.758, -1.04, -0.332, 0.35, 1.576],
    arch: 0.576,
    width: 0.65,
    blades: 6,
    rim: 0xbc8231,
  },
  e30: {
    line: [0.797, 0.921, 0.87, -0.985, -0.41, 0.793, 1.395],
    arch: 0.598,
    width: 0.759,
    blades: 12,
    rim: 0xcca252,
  },
  supra: {
    line: [0.572, 0.821, 0.842, -1.029, -0.24, 0.554, 1.66],
    arch: 0.576,
    width: 0.673,
    blades: 5,
    rim: chrome,
  },
  mach1: {
    line: [0.783, 0.89, 0.854, -0.846, -0.179, 0.586, 1.846],
    arch: 0.58,
    width: 0.744,
    blades: 5,
    rim: basalt,
  },
  corvette: {
    line: [0.497, 0.774, 0.855, -1.347, -0.499, 0.242, 1.57],
    arch: 0.579,
    width: 0.677,
    blades: 7,
    rim: basalt,
  },
  fordgt: {
    line: [0.465, 0.743, 0.814, -1.472, -0.59, 0.157, 1.603],
    arch: 0.581,
    width: 0.596,
    blades: 10,
    rim: gray,
  },
  car: { line: [0.71, 0.875, 0.77, -1.21, -0.48, 0.51, 1.62], arch: 0.6, width: 0.71, blades: 5, rim: chrome },
  gtr: { line: [0.69, 0.9, 0.89, -1.27, -0.54, 0.41, 1.61], arch: 0.596, width: 0.71, blades: 10, rim: gray },
  hellcat: {
    line: [0.8, 0.925, 0.858, -0.99, -0.33, 0.65, 1.54],
    arch: 0.602,
    width: 0.74,
    blades: 5,
    rim: basalt,
  },
  countach: {
    line: [0.46, 0.738, 0.85, -1.45, -0.37, 0.47, 0.96],
    arch: 0.59,
    width: 0.68,
    blades: 5,
    rim: chrome,
  },
  porsche: {
    line: [0.482, 0.795, 0.814, -1.138, -0.47, 0.256, 1.69],
    arch: 0.556,
    width: 0.69,
    blades: 7,
    rim: basalt,
  },
  f40: {
    line: [0.505, 0.735, 0.851, -1.33, -0.49, 0.35, 1.77],
    arch: 0.58,
    width: 0.69,
    blades: 5,
    rim: chrome,
  },
  italia: {
    line: [0.5, 0.773, 0.765, -1.34, -0.42, 0.33, 1.54],
    arch: 0.584,
    width: 0.63,
    blades: 5,
    rim: gray,
  },
  mclaren: {
    line: [0.49, 0.737, 0.779, -1.36, -0.46, 0.28, 1.67],
    arch: 0.578,
    width: 0.615,
    blades: 7,
    rim: basalt,
  },
  aventador: {
    line: [0.485, 0.731, 0.796, -1.52, -0.484, 0.33, 1.69],
    arch: 0.574,
    width: 0.648,
    blades: 6,
    rim: basalt,
  },
  jesko: {
    line: [0.42, 0.703, 0.733, -1.36, -0.51, 0.32, 1.64],
    arch: 0.595,
    width: 0.637,
    blades: 5,
    rim: basalt,
  },
  chiron: {
    line: [0.583, 0.803, 0.779, -1.235, -0.41, 0.33, 1.61],
    arch: 0.587,
    width: 0.69,
    blades: 8,
    rim: chrome,
  },
}

// Indexed ribbons share normals across the compound curves. Separate strips
// retain crisp folds where a fender meets a door, a seam or the glass.
class Skin {
  vertices: number[] = []
  faces: number[] = []
  strip(cols: number, rows: number, point: (u: number, v: number) => XYZ) {
    const start = this.vertices.length / 3
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        this.vertices.push(...point(i / cols, j / rows))
        if (i && j) {
          const k = start + j * (cols + 1) + i
          this.faces.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1)
        }
      }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    g.setIndex(this.faces)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

let drops: T.Texture | undefined
function splashes() {
  return (drops ??= paint(384, 512, (c) => {
    const random = rng(1237)
    c.fillStyle = '#fff'
    for (let j = 0; j < 29; j++) {
      const x = random() * 384,
        y = random() ** 2 * 476
      for (let i = 0; i < 46; i++) {
        const a = random() * TAU,
          r = random() ** 1.65
        const w = (0.6 + random() ** 3 * 8) * (1 - r * 0.76)
        c.beginPath()
        c.ellipse(x + Math.cos(a) * r * 51, y + Math.sin(a) * r * 59, w, w * (1 + random()), 0, 0, TAU)
        c.fill()
      }
    }
  }))
}
export function finish(glass = false) {
  const m = new T.MeshStandardMaterial({
    roughness: glass ? 0.16 : 0.255,
    metalness: glass ? 0.24 : 0.33,
    side: T.DoubleSide,
  })
  m.customProgramCacheKey = () => (glass ? 'windows' : 'lacquer')
  m.userData.stain = { value: 0 }
  m.onBeforeCompile = (shader) => {
    if (!glass) {
      shader.uniforms.coachStain = m.userData.stain
      shader.uniforms.splatMap = { value: splashes() }
      shader.vertexShader =
        'varying vec2 vSplat;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
      #include <begin_vertex>
      vSplat=vec2(position.x*.411+.5,.52-position.z*.19);`,
        )
      shader.fragmentShader =
        'varying vec2 vSplat;uniform sampler2D splatMap;uniform float coachStain;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      if(coachStain>0.001){
        float wet=texture2D(splatMap,vSplat).a*coachStain;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.178,.005,.009),wet);
      }`,
        )
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float facing=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
      float rim=pow(1.-facing,2.);
      vec3 sky=mix(vec3(0.023,0.015,0.020), vec3(.18,.254,.363),smoothstep(-.2,.26,r.y));
      float sun=smoothstep(-.055,.02,r.y)*(1.-smoothstep(.04,.20,r.y));
      sky+=sun*mix(vec3(.97,.39,.178),vec3(.315,.58,1.),smoothstep(-.45,.65,r.x));
      float y=r.y+.13*r.z;
      sky+=vec3(.56,.81,1.)*smoothstep(.505,.524,y)*(1.-smoothstep(.542,.568,y));
      sky+=vec3(.86,.915,1.)*smoothstep(.71,.735,y)*(1.-smoothstep(.754,.784,y));
      outgoingLight+=sky*(${glass ? '.35' : '.16'}+rim*.64);
      #include <opaque_fragment>`,
    )
  }
  return m
}
const tint = finish(true)
tint.color.set(0x06111e)
tint.transparent = true
tint.opacity = 0.773
tint.depthWrite = false
tint.forceSinglePass = true
const graphite = new T.MeshStandardMaterial({
  color: 0x101624,
  side: T.DoubleSide,
  roughness: 0.33,
  metalness: 0.33,
})
const aluminum = new T.MeshStandardMaterial({
  vertexColors: true,
  metalness: 0.56,
  roughness: 0.26,
  flatShading: true,
  side: T.DoubleSide,
})
const ambient = new T.MeshBasicMaterial({
  map: spot(true),
  color: 0x02020a,
  transparent: true,
  depthWrite: false,
  opacity: 0.96,
})
const shadowPlane = new T.PlaneGeometry(1, 1)
const glassTire = new T.MeshStandardMaterial({ color: 0x15161e, roughness: 0.76, side: T.DoubleSide })
const tire = new Skin()
const section = [
  [0.243, 0.129],
  [0.288, 0.159],
  [0.321, 0.162],
  [0.343, 0.145],
  [0.355, 0.118],
  [0.356, 0.083],
  [0.353, 0.077],
  [0.354, 0.066],
  [0.356, 0.055],
  [0.356, 0.016],
  [0.351, 0.012],
  [0.351, 0.003],
  [0.356, -0.001],
  [0.356, -0.052],
  [0.349, -0.058],
  [0.351, -0.071],
  [0.356, -0.078],
  [0.354, -0.118],
  [0.344, -0.142],
  [0.319, -0.16],
  [0.245, -0.138],
]
tire.strip(52, section.length - 1, (u, v) => {
  const [r, x] = section[Math.round(v * (section.length - 1))]
  return [x, Math.cos(u * TAU) * r, Math.sin(u * TAU) * r]
})
const tireGeo = tire.geometry()
function alloy(id: Shape) {
  const profile = profiles[id],
    g = new Shapes()
  const disc = (x: number, d: number, r: number, c: Color) => g.rod([x, 0, 0], [x + d, 0, 0], r, c, r, 44)
  disc(0.053, 0.061, 0.279, black)
  disc(0.116, 0.008, 0.23, 0x6d7480)
  disc(0.124, 0.012, 0.125, basalt)
  disc(0.148, 0.03, 0.062, profile.rim)
  disc(0.178, 0.012, 0.039, black)
  disc(0.19, 0.002, 0.02, id === 'f40' || id === 'italia' ? 0xffbd14 : chrome)
  for (let j = 0; j < 48; j++) {
    const a = (j * TAU) / 48,
      b = ((j + 1) * TAU) / 48
    for (const r of [0.174, 0.207])
      g.rod(
        [0.125, Math.cos(a) * r, Math.sin(a) * r],
        [0.127, Math.cos(a) * r, Math.sin(a) * r],
        0.005,
        black,
        0.005,
        4,
      )
    for (const [x, r, w, c] of [
      [0.148, 0.266, 0.011, profile.rim],
      [0.145, 0.279, 0.004, chrome],
      [0.161, 0.3, 0.002, 0x3e4047],
    ]) {
      g.rod([x, r * Math.cos(a), r * Math.sin(a)], [x, r * Math.cos(b), r * Math.sin(b)], w, c, w, 6)
    }
  }
  for (let i = 0; i < profile.blades; i++)
    g.at(
      0,
      0,
      0,
      0,
      () => {
        for (const k of sides) {
          const wide = id === 'f40' || id === 'countach'
          g.face(
            [
              [0.181, 0.047, 0],
              [0.181, 0.048, k * 0.031],
              [0.159, 0.257, k * (wide ? 0.039 : 0.066)],
              [0.152, 0.271, k * (wide ? 0 : 0.04)],
            ],
            profile.rim,
          )
          g.rod(
            [0.169, 0.099, k * 0.014],
            [0.151, 0.261, k * (wide ? 0.02 : 0.054)],
            wide ? 0.025 : 0.012,
            profile.rim,
          )
          g.rod([0.177, 0.109, k * 0.024], [0.161, 0.258, k * (wide ? 0.041 : 0.064)], 0.004, chrome)
        }
        discBolt()
        function discBolt() {
          g.rod([0.176, 0.057, 0], [0.186, 0.057, 0], 0.008, chrome, 0.007, 6)
        }
      },
      (i * TAU) / profile.blades,
    )
  return g.geometry()
}
const curve = (v: number) => v * v * (3 - 2 * v)
const sat = (v: number) => clamp(v, 0, 1)
type Pair = [number, number]
function details(id: Shape, w: number, l: number, h: number) {
  const profile = profiles[id],
    axle = profile.arch * l
  const [nose, mid, tail, front, a, b, end] = profile.line
  const coupe = id === 'porsche'
  const classic = id === 'countach' || id === 'f40'
  const block = id === 'car' || id === 'hellcat' || id === 'gtr' || id === 'mach1' || id === 'e30'
  const wedge = classic || id === 'aventador'
  const enamel = new Skin(),
    window = new Skin(),
    carbon = new Skin()
  const trim = new Shapes(),
    lamps = new Shapes(),
    tailLights = new Shapes(),
    painted = new Shapes(),
    foil = new Shapes()
  const line = (s: Shapes, points: XYZ[], r: number, color: Color) => {
    for (let i = 1; i < points.length; i++) s.rod(points[i - 1], points[i], r, color, r, 6)
  }
  const cord = (s: Shapes, n: number, fn: (u: number) => XYZ, r: number, c: Color) =>
    line(
      s,
      Array.from({ length: n + 1 }, (_, i) => fn(i / n)),
      r,
      c,
    )
  const bulge = (z: number) => Math.exp(-Math.pow((Math.abs(z) - axle) / 0.57, 2))
  const width = (z: number) =>
    w * (0.936 + 0.064 * bulge(z) - (0.13 - (block ? 0.06 : 0)) * Math.pow(Math.abs(z / l), 9))
  const center = (z: number) =>
    mid + ((z < 0 ? nose : tail) - mid) * Math.pow(Math.abs(z / l), z < 0 ? 1.85 : 2.4)
  const haunch = (z: number) =>
    Math.max(mid - 0.07, mid + 0.023 + bulge(z) * (block ? 0.047 : 0.135)) -
    Math.pow(Math.abs(z / l), 8) * (z < 0 ? mid - nose + 0.11 : mid - tail + 0.067)
  const rise = (z: number) => Math.max(haunch(z), 0.825 - 0.49 * Math.pow((Math.abs(z) - axle) / 0.52, 2))
  // The round lamps sit in the leading edge of the raised 911 fenders.
  const shoulder = (x: number, z: number) =>
    coupe && z < 0 ? 0.066 * Math.exp(-(((Math.abs(x) - 0.697) / 0.195) ** 2 + ((z + 1.64) / 0.46) ** 2)) : 0
  const cap = (x: number, z: number) =>
    mix(center(z), rise(z), curve(sat((Math.abs(x) / width(z) - 0.22) / 0.65))) +
    0.012 * (1 - Math.pow(x / width(z), 2)) +
    shoulder(x, z)
  const tip = (x: number, z: number) =>
    z - Math.sign(z) * Math.pow(Math.abs(z / l), 8) * Math.pow(Math.abs(x / w), 2.6) * (block ? 0.115 : 0.256)
  const point = (x: number, z: number, y = 0): XYZ => [x, cap(x, z) + y, tip(x, z)]
  const lower = (z: number) => {
    const span = Math.abs(Math.abs(z) - axle)
    return span <= 0.39 ? 0.351 + Math.sqrt(Math.max(0, 0.39 ** 2 - span ** 2)) : 0.174
  }
  const contour = [-l, -l + 0.045, -l + 0.125, -l + 0.213]
  for (const k of sides) {
    contour.push(k * axle - 0.412)
    for (let i = -12; i <= 12; i++) contour.push(k * axle + 0.39 * Math.sin((i * Math.PI) / 24))
    contour.push(k * axle + 0.412)
  }
  for (let i = -16; i <= 16; i++) {
    const z = (i * l) / 17
    if (Math.abs(Math.abs(z) - axle) > 0.48) contour.push(z)
  }
  contour.push(l - 0.213, l - 0.125, l - 0.045, l)
  contour.sort((u, v) => u - v)
  const zAt = (v: number) => contour[Math.round(v * (contour.length - 1))]
  const n = contour.length - 1
  enamel.strip(32, n, (u, v) => {
    const z = zAt(v)
    return point((2 * u - 1) * width(z) * 0.92, z)
  })
  trim.shell(0, 0.263, 0, 1.39, 0.222, 2 * l - 0.12, 0.065, black)
  const roof = (u: number, v: number): XYZ => {
    const arc = Math.sin(v * Math.PI)
    const x = w * profile.width * u * (1 + 0.057 * arc)
    return [x, h - 0.068 * u * u + (coupe ? 0.056 : 0.019) * arc, mix(a, b, v) + u * u * mix(0.102, -0.112, v)]
  }
  const foot = (u: number, v: number): XYZ => {
    const z = mix(front, end, v) + u * u * mix(0.167, -0.218, v)
    return point(u * width(z) * 0.85, z, 0.002)
  }
  const sideGlass = (k: number, u: number, v: number): XYZ => {
    const lo = foot(k, u),
      hi = roof(k, u)
    return [
      mix(lo[0], hi[0], v) + k * 0.043 * Math.sin(v * Math.PI),
      mix(lo[1], hi[1], v) + (coupe ? 0.058 * Math.sin(v * Math.PI) : 0),
      mix(lo[2], hi[2], v),
    ]
  }
  const glass = (end: number, u: number, v: number): XYZ => {
    const x = 2 * u - 1,
      lo = foot(x, end),
      hi = roof(x, end)
    const arc = Math.sin(v * Math.PI) * (1 - x * x)
    return [
      mix(lo[0], hi[0], v),
      mix(lo[1], hi[1], v) + (coupe ? 0.058 * Math.sin(v * Math.PI) : 0) + (wedge ? 0.012 : 0.041) * arc,
      mix(lo[2], hi[2], v) + (end ? 0.055 : -0.07) * arc,
    ]
  }
  // Recess the cabin in dark trim, with bolstered seats, head restraints
  // and contrast piping visible through the smoked wraparound windshield.
  trim.shell(0, mid + 0.035, 0.015, w * 1.49, 0.064, Math.min(1.46, end - front), 0.028, 0x121923)
  for (const k of sides) {
    const x = k * w * 0.352,
      z = (a + b) * 0.5 + 0.224
    const y = mix(mid, h, 0.43),
      height = h - mid
    trim.at(x, y, z, 0, () => trim.shell(0, 0, 0, 0.396, 0.7 * height, 0.112, 0.036, basalt), -0.166)
    trim.at(x, h - 0.126, z + 0.028, 0, () => trim.shell(0, 0, 0, 0.262, 0.161, 0.131, 0.046, black), -0.14)
    for (const a of sides) {
      const side = x + a * 0.159
      trim.rod([side, mid + 0.076, z - 0.072], [side, h - 0.17, z - 0.031], 0.053, black, 0.035, 8)
      trim.rod([side, mid + 0.079, z - 0.128], [side, h - 0.17, z - 0.066], 0.008, 0xcd412e, 0.007, 6)
    }
  }
  const dashY = mix(mid, h, 0.21)
  trim.shell(0, dashY, front + 0.477, w * 1.23, 0.069, 0.201, 0.029, black)
  cord(
    trim,
    24,
    (t) => [
      -0.37 + 0.145 * Math.cos(TAU * t),
      dashY + 0.047 + 0.105 * Math.sin(TAU * t),
      front + 0.663 - 0.038 * Math.sin(TAU * t),
    ],
    0.019,
    basalt,
  )
  const pad = id === 'corvette' || id === 'mclaren' || id === 'chiron' || id === 'jesko'
  ;(pad ? carbon : enamel).strip(20, 10, (u, v) => roof(2 * u - 1, v))
  for (const j of [0, 1]) {
    window.strip(22, 10, (u, v) => glass(j, u, v))
    cord(trim, 18, (t) => glass(j, t, 0), 0.017, black)
    cord(pad ? trim : painted, 16, (t) => glass(j, t, 1), 0.025, pad ? black : white)
  }
  for (const k of sides) {
    const outline = (u: number, z: number): XYZ => {
      const y = lower(z),
        H = cap(width(z) * 0.92, z)
      const x = k * width(z)
      const pts: Pair[] = [
        [0.94, y],
        [0.994, y + 0.006],
        [0.984, mix(y, H, 0.32)],
        [1, mix(y, H, 0.73)],
        [0.989, mix(y, H, 0.915)],
        [0.97, H - 0.01],
        [0.92, H],
      ]
      const [f, Y] = pts[Math.round(u * (pts.length - 1))]
      return [x * f, Y, tip(x * f, z)]
    }
    enamel.strip(6, n, (u, v) => outline(u, zAt(v)))
    carbon.strip(2, n, (u, v) => {
      const z = zAt(v),
        x = k * (width(z) * 0.94 - 0.21 * u)
      return [x, lower(z) - 0.036 * u, tip(width(z) * 0.94, z)]
    })
    for (const dir of sides) {
      const arch = (t: number, delta: number): XYZ => {
        const a = Math.PI * (t - 0.5),
          r = 0.389 + delta,
          z = dir * axle + r * Math.sin(a)
        return [k * (width(z) + 0.003), 0.35 + r * Math.cos(a), z]
      }
      enamel.strip(3, 26, (u, v) => arch(v, u * 0.026))
      cord(trim, 23, (t) => arch(t, -0.005), 0.007, black)
    }
    const side = (z: number, y: number, off = 0.012): XYZ => [k * (width(z) + off), y, z]
    const profile = (layer: Shapes, pts: Pair[], color: Color, off = 0.012) =>
      layer.face(
        pts.map(([z, y]) => side(z, y, off)),
        color,
      )
    const span = axle - 0.38
    profile(
      trim,
      [
        [-span, 0.146],
        [span, 0.146],
        [span, 0.216],
        [-span, 0.203],
      ],
      black,
      0.022,
    )
    line(painted, [side(-span, 0.174, 0.03), side(span, 0.198, 0.035)], 0.012, white)
    window.strip(16, 7, (u, v) => sideGlass(k, u, v))
    cord(trim, 16, (t) => sideGlass(k, t, 0), 0.014, black)
    cord(pad ? trim : painted, 14, (t) => sideGlass(k, t, 1), 0.029, pad ? black : white)
    cord(pad ? trim : painted, 12, (t) => sideGlass(k, 0, t), 0.035, pad ? black : white)
    cord(painted, 13, (t) => sideGlass(k, 1, t), 0.045, white)
    const seam = block ? 0.61 : classic ? 0.57 : 0.66
    cord(trim, 7, (t) => sideGlass(k, seam, t), 0.019, black)
    if (coupe) {
      const pillar = (u: number, v: number) => {
        const start = 0.79 + 0.088 * Math.sin(Math.PI * v)
        const p = sideGlass(k, mix(start, 1, u), v)
        p[0] += k * 0.012
        return p
      }
      enamel.strip(8, 16, pillar)
      cord(trim, 16, (t) => pillar(0, t), 0.012, black)
    } else if (!block && id !== 'chiron') {
      enamel.strip(6, 9, (u, v) => {
        const lo = sideGlass(k, 0.8 + 0.2 * u, v)
        lo[0] += k * 0.012
        return lo
      })
    }
    const doorA = -span + 0.12,
      doorB = Math.min(0.67, span - 0.14)
    for (const z of [doorA, doorB]) {
      const u = (z + 0.075 - front) / (end - front)
      const p = sideGlass(k, u, 0)
      line(
        trim,
        [p, side(z, mid - 0.096, 0.004), side(z + 0.045, 0.31, 0.004), side(z + 0.1, 0.25, 0.004)],
        0.006,
        0x121626,
      )
    }
    trim.shell(k * (width(doorB - 0.16) + 0.012), mid - 0.104, doorB - 0.16, 0.021, 0.028, 0.17, 0.012, basalt)
    // Mirrors, carbon sill, inset air ducts and model-specific side blades.
    const footMirror = sideGlass(k, 0.18, 0.14)
    const mirrorZ = footMirror[2] - 0.074
    trim.rod(footMirror, [k * (w + 0.07), mid + 0.135, mirrorZ], 0.023, black)
    trim.oval(k * (w + 0.068), mid + 0.15, mirrorZ, 0.15, 0.059, 0.107, black)
    painted.oval(k * (w + 0.068), mid + 0.17, mirrorZ - 0.012, 0.145, 0.05, 0.097, white)
    trim.oval(k * (w + 0.068), mid + 0.15, mirrorZ + 0.072, 0.112, 0.043, 0.043, chrome)
    if (id === 'chiron') {
      const sweep = (t: number): XYZ => {
        const a = t * Math.PI
        const z = 0.27 + 0.715 * Math.sin(a)
        return [k * mix(width(z) + 0.048, 0.72, Math.pow(1 - t, 3)), 0.7 + 0.489 * Math.cos(a), z]
      }
      for (let j = 0; j < 20; j++) {
        const t = j / 20,
          t2 = (j + 1) / 20
        trim.face([sweep(t), sweep(t2), side(1.16, 0.76, 0.022)], black)
      }
      cord(trim, 26, sweep, 0.029, chrome)
      line(trim, [side(-0.88, 0.209, 0.028), sweep(1)], 0.025, chrome)
      trim.box(k * 0.948, 0.426, 0.72, 0.044, 0.297, 0.293, black)
    } else if (id === 'countach') {
      profile(
        trim,
        [
          [-0.28, 0.66],
          [0.82, 0.79],
          [0.61, 0.34],
          [0.35, 0.39],
          [0.27, 0.57],
        ],
        black,
      )
      line(trim, [side(-0.33, 0.66), side(0.81, 0.81), side(0.62, 0.332)], 0.019, chrome)
      trim.box(k * 0.843, 0.877, 0.972, 0.297, 0.17, 0.491, black)
      painted.box(k * 0.851, 0.96, 0.972, 0.31, 0.055, 0.52, white)
    } else if (id === 'f40') {
      for (const height of [0.316, 0.654])
        profile(
          trim,
          [
            [-0.043, height],
            [0.63, height + 0.092],
            [0.64, height - 0.046],
          ],
          black,
        )
      for (let j = 0; j < 3; j++)
        profile(
          trim,
          [
            [1.8 + j * 0.062, 0.71],
            [1.85 + j * 0.062, 0.72],
            [1.81 + j * 0.062, 0.53],
            [1.77 + j * 0.062, 0.54],
          ],
          black,
        )
    } else if (coupe) {
      // Sill strakes, upright front-wheel vanes and paired bonnet outlets.
      for (const z of [-span + 0.043, span - 0.054]) {
        const direction = Math.sign(z)
        profile(
          trim,
          [
            [z, 0.178],
            [z - direction * 0.106, 0.173],
            [z, 0.526],
          ],
          basalt,
          0.031,
        )
      }
      profile(
        trim,
        [
          [-span + 0.142, 0.264],
          [span - 0.11, 0.264],
          [span - 0.11, 0.34],
          [-span + 0.142, 0.34],
        ],
        basalt,
        0.018,
      )
      for (let j = 0; j < 4; j++)
        trim.box(...side(-span + 0.284 + j * 0.114, 0.303, 0.024), 0.017, 0.04, 0.079, chrome)
      const outlet = (u: number, v: number) =>
        point(k * mix(0.078 + 0.014 * v, 0.322 + 0.125 * v, u), -1.73 + v * 0.436 - 0.106 * u, 0.016)
      carbon.strip(7, 6, outlet)
      cord(painted, 10, (t) => outlet(t, 0.15), 0.015, white)
      cord(trim, 10, (t) => outlet(t, 0.58), 0.016, basalt)
    } else if (id === 'italia') {
      // A swept crease flows from the front wheel into the rear haunch.
      // Keep the sides clean below the belt line.
      cord(
        painted,
        22,
        (t) => side(mix(-span + 0.12, span - 0.05, t), 0.435 + 0.267 * t * t, 0.016),
        0.012,
        white,
      )
      const sill = (t: number) => side(mix(-span + 0.16, span - 0.03, t), 0.206 + 0.181 * t ** 5, 0.028)
      cord(trim, 24, sill, 0.029, basalt)
      enamel.strip(22, 4, (u, v) => {
        const p = sill(u)
        p[0] += k * (0.008 + 0.023 * Math.sin(Math.PI * v))
        p[1] += 0.088 * v
        return p
      })
      profile(
        trim,
        [
          [span - 0.155, 0.32],
          [span - 0.01, 0.489],
          [span - 0.01, 0.229],
        ],
        black,
        0.04,
      )
    } else if (id === 'mclaren') {
      // The painted outer door blade wraps around a dark air channel.
      const blade = (u: number, v: number) => {
        const z = mix(-0.759, 0.917, u)
        const y = mix(0.23 + 0.48 * u ** 3, 0.34 + 0.403 * u, v)
        return side(z, y, 0.027 + 0.076 * Math.sin(Math.PI * u) * v)
      }
      carbon.strip(22, 5, blade)
      cord(painted, 20, (t) => blade(t, 0.81), 0.026, white)
      cord(foil, 20, (t) => blade(t, 0.045), 0.016, chrome)
      cord(painted, 20, (t) => blade(t, 1), 0.029, white)
    } else if (id === 'jesko') {
      profile(
        trim,
        [
          [-0.99, 0.334],
          [-0.277, 0.29],
          [0.795, 0.71],
          [0.886, 0.647],
          [0.71, 0.187],
          [-0.588, 0.188],
        ],
        basalt,
        0.032,
      )
      const carve = (u: number) => side(0.841 - 0.169 * Math.sin(u * Math.PI), 0.194 + u * 0.486, 0.071)
      cord(foil, 19, carve, 0.019, chrome)
      cord(painted, 20, (t) => side(mix(-0.8, 0.825, t), 0.265 + 0.483 * t ** 2, 0.054), 0.027, white)
      profile(
        trim,
        [
          [-0.962, 0.193],
          [-0.782, 0.39],
          [-0.785, 0.21],
        ],
        black,
        0.075,
      )
      cord(trim, 8, (t) => side(mix(-0.88, 0.9, t), 0.175, 0.085), 0.023, black)
    } else if (id === 'aventador') {
      const start = -0.39
      profile(
        trim,
        [
          [start, 0.426],
          [0.84, 0.731],
          [0.67, 0.274],
          [0.46, 0.243],
        ],
        black,
      )
      line(
        painted,
        [side(start, 0.415, 0.026), side(0.87, 0.751, 0.036), side(0.7, 0.258, 0.031)],
        0.021,
        white,
      )
    } else if (id === 'gtr') {
      profile(
        trim,
        [
          [-0.945, 0.793],
          [-0.695, 0.683],
          [-0.84, 0.37],
        ],
        basalt,
      )
      line(trim, [side(-0.94, 0.79), side(-0.69, 0.69), side(-0.835, 0.37)], 0.016, chrome)
    }
    if (id === 'e30') {
      // Raised belt trim, boxed arches and the three touring-car stripes.
      for (const [lo, hi] of [
        [-l + 0.12, -axle - 0.38],
        [-span, span],
        [axle + 0.38, l - 0.12],
      ])
        cord(trim, 12, (t) => side(mix(lo, hi, t), 0.49, 0.018), 0.029, black)
      for (const dir of sides) {
        const flare = (z: number, y: number): XYZ => [k * (w + 0.006), y, z + axle * dir]
        const edges = [
          flare(-0.53, 0.34),
          flare(-0.49, 0.638),
          flare(-0.27, 0.81),
          flare(0.27, 0.81),
          flare(0.49, 0.638),
          flare(0.53, 0.34),
        ]
        line(painted, edges, 0.027, white)
      }
      ;[0x218cf5, 0x162b7d, 0xd4222d].forEach((color, i) => {
        const d = i * 0.132 - 0.27
        profile(
          foil,
          [
            [d - 0.163, 0.226],
            [d + 0.239, 0.83],
            [d + 0.362, 0.83],
            [d - 0.04, 0.226],
          ],
          color,
          0.022,
        )
      })
      cord(trim, 8, (t) => sideGlass(k, 0.625, t), 0.03, basalt)
    } else if (id === 'mach1') {
      for (let i = 0; i < 2; i++) {
        const c = i ? 0xf8bb53 : black
        const h = 0.847 - i * 0.104
        cord(
          foil,
          32,
          (t) => side(mix(-l + 0.6, l - 0.33, t), h - 0.01 * Math.cos(3 * t), 0.02),
          i ? 0.008 : 0.043,
          c,
        )
      }
      // Tapered blackout panel and the rear window sunshade.
      carbon.strip(8, 16, (u, v) => point(k * u * (0.405 - 0.146 * v), mix(-l + 0.034, front, v), 0.008))
      cord(foil, 16, (t) => point(k * (0.424 - 0.146 * t), mix(-l + 0.033, front, t), 0.012), 0.007, black)
      profile(
        trim,
        [
          [0.57, 0.34],
          [0.742, 0.683],
          [0.98, 0.694],
          [0.91, 0.48],
        ],
        basalt,
      )
      for (let j = 0; j < 3; j++)
        line(
          foil,
          [side(0.696 + j * 0.045, 0.471, 0.025), side(0.766 + j * 0.045, 0.648, 0.025)],
          0.011,
          chrome,
        )
    } else if (id === 'rx7') {
      profile(
        trim,
        [
          [-span, 0.259],
          [-span + 0.035, 0.698],
          [-0.51, 0.647],
          [-0.776, 0.31],
        ],
        black,
      )
      line(
        painted,
        [side(-span, 0.26, 0.033), side(-0.753, 0.357, 0.034), side(-0.49, 0.674, 0.029)],
        0.023,
        white,
      )
      for (let i = 0; i < 3; i++)
        line(trim, [side(-0.772, 0.436 + i * 0.068, 0.026), side(-0.656, 0.45 + i * 0.068, 0.023)], 0.007, gray)
    } else if (id === 'supra') {
      profile(
        trim,
        [
          [0.196, 0.226],
          [0.463, 0.366],
          [0.795, 0.42],
          [0.874, 0.256],
        ],
        black,
      )
      line(
        painted,
        [side(0.069, 0.204, 0.021), side(0.482, 0.361, 0.039), side(0.798, 0.435, 0.019)],
        0.02,
        white,
      )
      line(trim, [side(0.274, 0.263, 0.037), side(0.823, 0.336, 0.035)], 0.012, gray)
      for (let j = 0; j < 2; j++)
        line(
          trim,
          [point(k * (0.22 + 0.16 * j), -1.37, 0.012), point(k * (0.27 + 0.16 * j), -1.51, 0.012)],
          0.01,
          basalt,
        )
    } else if (id === 'corvette') {
      const blade = [
        side(-0.615, 0.387, 0.032),
        side(0.815, 0.765, 0.048),
        side(1.026, 0.68, 0.029),
        side(0.658, 0.245, 0.036),
      ]
      trim.face(blade, black)
      line(trim, blade, 0.026, basalt)
      line(painted, [blade[0], side(0.269, 0.576, 0.059), side(0.518, 0.28, 0.053)], 0.018, white)
      for (let j = 0; j < 4; j++)
        line(
          trim,
          [
            side(0.744 - 0.025 * j, 0.342 + j * 0.068, 0.062),
            side(0.911 - 0.025 * j, 0.476 + j * 0.059, 0.047),
          ],
          0.008,
          gray,
        )
      carbon.strip(6, 6, (u, v) => point(k * (0.145 + u * 0.215 + v * 0.18), mix(-1.91, -1.424, v), 0.011))
      cord(foil, 20, (t) => side(mix(-span, span, t), 0.14, 0.066), 0.025, basalt)
    } else if (id === 'fordgt') {
      // Flying buttresses leave a channel over each rear intake.
      const arch = (u: number, v: number): XYZ => {
        const a = sideGlass(k, 0.693 + u * 0.293, 1),
          b = point(k * (0.789 + 0.126 * u), 1.62 - 0.54 * u, 0.018)
        return [
          mix(a[0], b[0], v) + 0.083 * k * Math.sin(Math.PI * v),
          mix(a[1], b[1], v) + 0.087 * Math.sin(Math.PI * v),
          mix(a[2], b[2], v),
        ]
      }
      enamel.strip(6, 16, arch)
      cord(painted, 12, (t) => arch(1, t), 0.033, white)
      cord(painted, 12, (t) => arch(0, t), 0.021, white)
      profile(
        trim,
        [
          [-0.603, 0.245],
          [0.766, 0.783],
          [0.927, 0.606],
          [0.751, 0.26],
        ],
        black,
      )
      line(
        painted,
        [side(-0.563, 0.253, 0.021), side(0.265, 0.489, 0.054), side(0.846, 0.809, 0.034)],
        0.038,
        white,
      )
      carbon.strip(8, 11, (u, v) =>
        point(k * (0.236 + u * (0.258 - 0.132 * v) + v * 0.081), mix(-1.992, -1.528, v), 0.012),
      )
      const bands = (fn: (u: number, v: number) => XYZ) => {
        for (let i = 0; i < 18; i++) {
          const a = i / 18,
            b = (i + 1) / 18
          foil.face([fn(0, a), fn(1, a), fn(1, b), fn(0, b)], white)
        }
      }
      for (const [lo, hi] of [
        [-l, front],
        [end, l],
      ])
        bands((u, v) => point(k * (0.034 + 0.171 * u), mix(lo, hi, v), 0.009))
      bands((u, v) => {
        const p = roof((k * (0.034 + 0.171 * u)) / (w * 0.6), v)
        p[1] += 0.01
        return p
      })
    }
    if (classic || id === 'car') {
      for (const [u, v] of [
        [-l + 0.12, -axle - 0.392],
        [-axle + 0.392, axle - 0.392],
        [axle + 0.392, l - 0.18],
      ])
        cord(trim, 14, (t) => side(mix(u, v, t), 0.485, 0.016), 0.015, black)
    }
    if (id === 'car' || id === 'hellcat' || id === 'jesko') {
      for (const [lo, hi] of [
        [-l, front],
        [end, l],
      ]) {
        carbon.strip(3, 10, (u, v) => point(k * (0.022 + u * 0.162), mix(lo, hi, v), 0.008))
      }
      carbon.strip(2, 9, (u, v) => {
        const p = roof(k * (0.04 + 0.215 * u), v)
        p[1] += 0.009
        return p
      })
    }
    if (id === 'gtr') {
      carbon.strip(6, 10, (u, v) =>
        point(k * (0.33 + 0.068 * v + u * (0.171 - 0.091 * v)), -1.687 + v * 0.334, 0.013),
      )
      cord(foil, 12, (t) => side(mix(-span, span, t), 0.137, 0.045), 0.015, red)
    }
    if (classic || id === 'porsche' || id === 'hellcat' || id === 'car') {
      const count = id === 'porsche' ? 5 : 3
      for (let i = 0; i < count; i++) {
        const z = -1.4 - i * 0.061
        cord(
          trim,
          5,
          (t) =>
            point(k * (id === 'porsche' ? 0.73 : 0.28) + k * (id === 'porsche' ? 0.141 : 0.187) * t, z, 0.009),
          0.015,
          black,
        )
      }
    }
  }
  if (id === 'mach1') {
    trim.shell(0, 0.936, -1.366, 0.481, 0.116, 0.571, 0.047, basalt)
    trim.shell(0, 0.93, -1.653, 0.403, 0.064, 0.034, 0.017, black)
    for (const k of sides) trim.box(k * 0.152, 0.937, -1.67, 0.025, 0.046, 0.023, chrome)
  }
  if (id === 'hellcat') {
    const hood = (u: number, v: number) =>
      point(
        (u * 2 - 1) * (0.282 + 0.073 * v),
        -1.79 + v * 0.698,
        0.091 * (1 - v ** 2) * Math.sin(Math.PI * u) ** 0.41,
      )
    enamel.strip(20, 10, hood)
    carbon.strip(20, 4, (u, v) =>
      point((u * 2 - 1) * 0.272, -1.796, 0.081 * v * Math.sin(Math.PI * u) ** 0.41 + 0.006),
    )
    cord(trim, 16, (t) => hood(t, 0), 0.008, basalt)
  }
  if (classic || id === 'mach1' || id === 'aventador' || id === 'car' || id === 'jesko') {
    for (let j = 0; j < 7; j++) {
      const p = glass(1, 0.5, 0.07 + j * 0.115)
      const r = 0.754 - 0.013 * j
      trim.shell(0, p[1] + 0.052, p[2], r * 2, 0.03, 0.097, 0.01, basalt)
    }
  }
  // Curved fascias carry recessed grilles, individual headlight signatures,
  // brake lenses and the diffuser. Negative Z is the nose of the car.
  for (const face of sides) {
    const front = face === -1,
      Z = face * l,
      W = width(Z),
      top = front ? nose : tail
    function at(x: number, y: number, d = 0): XYZ {
      return [x * w, y, tip(x * w, Z) + face * d]
    }
    enamel.strip(30, 8, (u, v) => {
      const x = (2 * u - 1) * W
      return [x, mix(0.166, cap(x, Z), v), tip(x, Z)]
    })
    carbon.strip(24, 3, (u, v) => {
      const x = 2 * u - 1
      return at(x * (W / w + 0.054 - 0.058 * v), 0.128 + 0.054 * u * (1 - u) + 0.06 * v, 0.067 - 0.11 * v)
    })
    const strip = (layer: Shapes, pts: Pair[], size: number, c: Color, depth = 0.059) =>
      line(
        layer,
        pts.map(([x, y]) => at(x, y, depth)),
        size,
        c,
      )
    const cut = (pts: Pair[], color: Color = black, d = 0.022) => {
      // Split intakes into narrow bands matching the curvature of the
      // bumper. A flat polygon would vanish behind the nose at its centre.
      const xs = [...new Set(pts.map((p) => p[0]))].sort((u, v) => u - v)
      const height = (x: number) => {
        let bottom = Infinity,
          top = -Infinity
        for (let i = 0; i < pts.length; i++) {
          const [a, b] = pts[i],
            [c, e] = pts[(i + 1) % pts.length]
          if (a === c || x < Math.min(a, c) - 1e-7 || x > Math.max(a, c) + 1e-7) continue
          const y = mix(b, e, (x - a) / (c - a))
          bottom = Math.min(y, bottom)
          top = Math.max(y, top)
        }
        return [bottom, top]
      }
      for (let i = 1; i < xs.length; i++) {
        const left = xs[i - 1],
          right = xs[i],
          n = Math.ceil((right - left) / 0.085)
        for (let j = 0; j < n; j++) {
          const a = mix(left, right, j / n),
            b = mix(left, right, (j + 1) / n)
          const [lo, hi] = height(a),
            [lo2, hi2] = height(b)
          trim.face([at(a, lo, d), at(b, lo2, d), at(b, hi2, d), at(a, hi, d)], color)
        }
      }
    }
    const bar = (layer: Shapes, x1: number, x2: number, y: number, r: number, c: Color, d = 0.055) => {
      cord(layer, 14, (t) => at(mix(x1, x2, t), y, d), r, c)
    }
    const circle = (
      layer: Shapes,
      x: number,
      y: number,
      r: number,
      c: Color,
      d = 0.067,
      start = 0,
      end = TAU,
    ) => {
      cord(
        layer,
        28,
        (t) => at(x + (r * Math.cos(mix(start, end, t))) / w, y + r * Math.sin(mix(start, end, t)), d),
        0.014,
        c,
      )
    }
    const lamp = (x: number, y: number, r: number, rear = false) => {
      const lens = rear ? tailLights : lamps
      trim.rod(at(x, y, -0.113), at(x, y, 0.069), r + 0.025, black, r + 0.025, 24)
      trim.rod(at(x, y, 0.068), at(x, y, 0.081), r, rear ? 0x740e19 : 0x424959, r, 24)
      circle(lens, x, y, r * 0.82, rear ? red : white, 0.092)
      circle(lens, x, y, r * 0.58, rear ? 0xff471e : 0xace4ff, 0.094)
      if (!rear) lens.rod(at(x, y, 0.084), at(x, y, 0.101), r * 0.37, white, r * 0.37, 14)
    }
    if (front) {
      if (id === 'chiron') {
        const grill: Pair[] = []
        for (let i = 0; i <= 18; i++) {
          const a = (i * Math.PI) / 18
          grill.push([0.183 * Math.cos(a), 0.394 + 0.161 * Math.sin(a)])
        }
        grill.push([-0.14, 0.188], [0.14, 0.188], grill[0])
        cut(grill, black, 0.053)
        strip(trim, grill, 0.016, chrome, 0.059)
        trim.oval(...at(0, 0.482, 0.082), 0.047, 0.025, 0.015, red)
      } else {
        const ww = id === 'gtr' ? 0.43 : block ? 0.51 : id === 'aventador' ? 0.465 : 0.397
        const lip = Math.max(0.345, nose - 0.174)
        const intake: Pair[] = [
          [-ww, 0.214],
          [-ww + 0.114, lip],
          [ww - 0.114, lip],
          [ww, 0.214],
        ]
        cut(intake)
        strip(trim, intake, 0.011, basalt, 0.039)
        for (let i = 0; i < (block ? 5 : 3); i++)
          bar(trim, -ww + 0.113, ww - 0.113, 0.239 + i * 0.041, 0.0054, gray, 0.035)
      }
      if (block) {
        for (let j = 0; j < 12; j++) {
          const left = (j - 6) * 0.143,
            right = left + 0.144
          cut([
            [left, nose - 0.273],
            [right, nose - 0.273],
            [right, nose - 0.05],
            [left, nose - 0.05],
          ])
        }
      }
      for (const k of sides) {
        const facePts = (pairs: Pair[]) => pairs.map(([x, y]): Pair => [k * x, y])
        const mouth = id === 'chiron' ? 0.226 : block ? 0.542 : 0.446
        cut(
          facePts([
            [mouth, 0.213],
            [mouth + 0.102, Math.max(0.304, nose - 0.248)],
            [0.773, Math.max(0.32, nose - 0.205)],
            [0.829, 0.245],
            [0.796, 0.197],
          ]),
        )
        strip(
          trim,
          facePts([
            [mouth, 0.202],
            [0.799, 0.193],
            [0.832, 0.24],
          ]),
          0.012,
          gray,
        )
        if (!classic && id !== 'chiron' && id !== 'aventador') {
          for (const y of [0.248, 0.289]) bar(trim, 0.656 * k, 0.784 * k, y, 0.009, 0x465261, 0.041)
          bar(lamps, 0.665 * k, 0.779 * k, 0.329, 0.0085, white)
        }
        if (id === 'e30') {
          for (const x of [0.49, 0.729]) lamp(k * x, 0.64, 0.089)
          const grill = facePts([
            [0.013, 0.733],
            [0.144, 0.733],
            [0.125, 0.547],
            [0.023, 0.547],
            [0.013, 0.733],
          ])
          cut(grill, black, 0.079)
          strip(trim, grill, 0.012, chrome, 0.088)
          for (let j = 1; j < 6; j++)
            strip(
              trim,
              [
                [k * j * 0.021, 0.553],
                [k * j * 0.022, 0.714],
              ],
              0.004,
              gray,
              0.091,
            )
          for (let j = 0; j < 7; j++) bar(trim, k * 0.16, k * 0.37, 0.554 + j * 0.027, 0.006, gray)
          bar(lamps, 0.727 * k, 0.837 * k, 0.467, 0.022, 0xff9800)
          bar(trim, 0, k * 0.887, 0.432, 0.031, basalt, 0.072)
        } else if (id === 'mach1') {
          lamp(k * 0.735, 0.626, 0.112)
          lamp(k * 0.398, 0.623, 0.071)
          for (let j = 0; j < 5; j++) bar(trim, 0.03 * k, k * 0.28, 0.544 + j * 0.04, 0.005, gray, 0.055)
          strip(
            trim,
            facePts([
              [0, 0.744],
              [0.858, 0.744],
              [0.809, 0.492],
              [0, 0.492],
            ]),
            0.02,
            chrome,
            0.088,
          )
          strip(
            trim,
            facePts([
              [0, 0.441],
              [0.772, 0.441],
              [0.887, 0.467],
            ]),
            0.04,
            chrome,
            0.086,
          )
          bar(lamps, k * 0.532, k * 0.676, 0.3, 0.021, 0xffb023)
        } else if (id === 'rx7') {
          // Raised lamp pods fold into the shallow curves of the nose.
          const x = k * 0.637,
            z = -l + 0.365,
            y = cap(x, z) - 0.044
          trim.shell(x, y - 0.015, z, 0.346, 0.327, 0.307, 0.034, black)
          painted.box(x, y + 0.136, z + 0.059, 0.36, 0.042, 0.428, white, 0.205)
          trim.shell(x, y + 0.048, z - 0.146, 0.307, 0.141, 0.028, 0.012, chrome)
          lamps.box(x, y + 0.055, z - 0.163, 0.261, 0.108, 0.021, 0xfff5cc)
          for (const dx of [-0.076, 0, 0.076]) trim.box(x + dx, y + 0.055, z - 0.177, 0.005, 0.106, 0.004, gray)
          bar(lamps, 0.48 * k, 0.723 * k, 0.37, 0.011, 0xffb424, 0.022)
        } else if (id === 'supra') {
          const glass = (u: number, v: number) =>
            point(k * (0.325 + u * 0.49 + v * (0.169 - 0.131 * u)), -l + 0.091 + u * 0.108 + v * 0.319, 0.021)
          carbon.strip(12, 9, glass)
          for (const u of [0.18, 0.494, 0.795]) {
            const [x, y, z] = glass(u, 0.473)
            trim.oval(x, y, z, 0.063, 0.057, 0.076, chrome)
            lamps.oval(x, y + 0.023, z - 0.033, 0.05, 0.046, 0.053, 0xfff8d9)
          }
          cord(foil, 13, (t) => glass(t, 0.025), 0.009, chrome)
          bar(lamps, k * 0.637, k * 0.761, 0.423, 0.019, 0xffb419)
        } else if (id === 'corvette' || id === 'fordgt') {
          const aero = id === 'corvette'
          const led = (u: number, v: number) =>
            point(
              k * (0.441 + 0.351 * u + (aero ? 0.295 : 0.174) * v * (1 - 0.68 * u)),
              -l + 0.116 + 0.09 * u + v * (aero ? 0.481 : 0.383),
              0.02,
            )
          carbon.strip(8, 11, led)
          cord(lamps, 10, (t) => led(0.093, t), 0.014, white)
          cord(lamps, 10, (t) => led(t, aero ? 0.88 - 0.707 * t : 0.064 + 0.023 * t), 0.019, white)
          if (!aero) cord(lamps, 10, (t) => led(0.903, t), 0.011, 0xb6efff)
          for (const t of [0.38, 0.654]) {
            const [x, y, z] = led(t, aero ? 0.236 : 0.447)
            trim.oval(x, y, z, 0.049, 0.041, 0.055, gray)
            lamps.oval(x, y + 0.017, z - 0.027, 0.038, 0.03, 0.032, white)
          }
          if (aero)
            strip(
              trim,
              facePts([
                [0.39, 0.205],
                [0.822, 0.345],
                [0.849, 0.219],
              ]),
              0.021,
              basalt,
            )
          else
            foil.face(
              [
                point(k * 0.034, -l, 0.009),
                point(k * 0.205, -l, 0.009),
                at(k * 0.193, 0.346, 0.009),
                at(k * 0.032, 0.346, 0.009),
              ],
              white,
            )
        } else if (id === 'hellcat' || id === 'car') {
          for (const x of [0.57, 0.776]) lamp(x * k, nose - 0.157, 0.082)
          bar(trim, 0, k * 0.432, nose - 0.102, 0.012, gray)
          bar(trim, 0, k * 0.432, nose - 0.21, 0.012, gray)
        } else if (id === 'gtr') {
          const v = facePts([
            [0.39, nose - 0.048],
            [0.234, nose - 0.227],
            [0, nose - 0.227],
          ])
          strip(trim, v, 0.022, chrome, 0.072)
          for (let j = 0; j < 3; j++)
            bar(trim, k * 0.068, k * 0.264, nose - 0.107 - j * 0.036, 0.007, gray, 0.073)
          trim.box(...at(0, nose - 0.15, 0.088), 0.063, 0.048, 0.015, red)
          const border = (u: number, v: number) =>
            point(k * mix(0.43 + 0.21 * v, 0.788 + 0.077 * v, u), -l + 0.111 + 0.53 * v + 0.05 * u, 0.017)
          carbon.strip(6, 8, border)
          cord(lamps, 10, (t) => border(t, 0.13 + 0.203 * t), 0.021, white)
          for (const i of [0.39, 0.68]) {
            const p = border(i, 0.47)
            trim.oval(p[0], p[1], p[2], 0.041, 0.044, 0.054, chrome)
          }
        } else if (id === 'chiron') {
          cut(
            facePts([
              [0.295, 0.421],
              [0.356, 0.545],
              [0.79, 0.553],
              [0.822, 0.43],
            ]),
            black,
            0.04,
          )
          for (let i = 0; i < 4; i++) {
            const x = 0.405 + 0.105 * i
            lamps.shell(...at(k * x, 0.481 + 0.005 * i, 0.073), 0.077, 0.043, 0.022, 0.01, white)
          }
          for (const y of [0.262, 0.335]) bar(trim, 0.25 * k, 0.793 * k, y, 0.016, basalt)
        } else if (id === 'countach' || id === 'f40') {
          bar(lamps, 0.511 * k, 0.78 * k, 0.379, 0.024, white)
          bar(lamps, 0.79 * k, 0.856 * k, 0.379, 0.024, 0xff6c09)
          const head = (u: number, v: number) => point(k * (0.52 + u * 0.286), -l + 0.055 + v * 0.33, 0.014)
          carbon.strip(6, 5, head)
          if (id === 'countach')
            enamel.strip(4, 6, (u, v) => {
              const p = head(0.05 + u * 0.9, 0.055 + v * 0.88)
              p[1] += 0.009
              return p
            })
          else
            for (const i of [0.26, 0.72]) {
              const spot = head(i, 0.38)
              trim.oval(spot[0], spot[1], spot[2], 0.047, 0.043, 0.047, chrome)
            }
        } else if (id === 'porsche') {
          // Build the lens directly on the curved paintwork. Every ring and
          // projector follows the same surface as the fender beneath it.
          const lens = (u: number, v: number, height = 0.014) =>
            point(k * (0.682 + 0.15 * u), -l + 0.336 + 0.177 * v + 0.041 * u, height)
          const ring = (t: number, r: number, height: number) =>
            lens(Math.cos(TAU * t) * r, Math.sin(TAU * t) * r, height)
          carbon.strip(32, 6, (u, v) => ring(u, 0.001 + v, 0.014 + 0.013 * (1 - v * v)))
          cord(trim, 34, (t) => ring(t, 1.028, 0.019), 0.012, basalt)
          cord(lamps, 36, (t) => ring(t, 0.89, 0.031), 0.009, white)
          for (const i of sides)
            for (const j of sides) {
              const p = lens(0.33 * i, 0.35 * j, 0.035)
              trim.oval(...p, 0.032, 0.026, 0.03, gray)
              lamps.oval(...lens(0.33 * i, 0.35 * j, 0.06), 0.022, 0.019, 0.019, white)
            }
          bar(lamps, 0.576 * k, 0.772 * k, 0.389, 0.014, white)
        } else {
          const eye = (u: number, v: number) =>
            point(k * mix(0.418 + 0.231 * v, 0.813 + 0.052 * v, u), -l + 0.052 + 0.451 * v + u * 0.093, 0.018)
          if (id === 'mclaren') {
            const tear = (u: number, v: number) => {
              const s = Math.sin(u * Math.PI)
              return point(
                k * (0.39 + 0.455 * u),
                -l + 0.04 + 0.085 * u + 0.056 * s + v * (0.034 + 0.324 * s),
                0.022,
              )
            }
            carbon.strip(18, 6, tear)
            cord(lamps, 19, (t) => tear(t, 0.74), 0.015, white)
            for (let n = 0; n < 3; n++) trim.oval(...tear(0.57 + n * 0.088, 0.24), 0.021, 0.019, 0.019, chrome)
          } else if (id === 'jesko') {
            const blade = (u: number, v: number) =>
              point(
                k * (0.526 + 0.283 * u + 0.06 * v),
                -l + 0.206 + 0.074 * u + 0.131 * v + 0.157 * u * v,
                0.018,
              )
            carbon.strip(12, 6, blade)
            cord(lamps, 13, (t) => blade(t, 0.086), 0.013, white)
            for (let n = 0; n < 5; n++)
              line(lamps, [blade(n * 0.18 + 0.04, 0.33), blade(n * 0.18 + 0.151, 0.43)], 0.009, white)
            cord(trim, 12, (t) => point(k * (0.507 + 0.227 * t), -l + 0.533 + 0.366 * t, 0.026), 0.018, black)
          } else carbon.strip(8, 7, eye)
          if (id === 'aventador') {
            const middle = eye(0.62, 0.45)
            for (const xy of [
              [0, 0.07],
              [0.89, 0.05],
              [0.92, 0.95],
            ])
              line(lamps, [middle, eye(xy[0], xy[1])], 0.018, white)
            cut(
              facePts([
                [0.399, 0.208],
                [0.499, 0.401],
                [0.532, 0.412],
                [0.787, 0.368],
                [0.83, 0.209],
              ]),
              black,
              0.043,
            )
            strip(
              trim,
              facePts([
                [0.31, 0.196],
                [0.478, 0.363],
                [0.62, 0.194],
                [0.837, 0.233],
              ]),
              0.024,
              basalt,
              0.062,
            )
          } else if (id === 'italia') {
            cord(lamps, 9, (t) => eye(0.76, t), 0.016, white)
            for (let j = 0; j < 6; j++) line(lamps, [eye(0.39, j * 0.142), eye(0.52, j * 0.142)], 0.011, white)
            cut(
              facePts([
                [0, 0.213],
                [0, 0.351],
                [0.584, 0.416],
                [0.772, 0.351],
                [0.808, 0.232],
                [0.733, 0.197],
              ]),
              black,
              0.062,
            )
            cord(trim, 20, (t) => at(k * (0.382 + 0.394 * t), 0.338 - 0.067 * t * t, 0.085), 0.021, basalt)
            cord(foil, 16, (t) => at(k * (0.084 + 0.636 * t), 0.22 + 0.019 * t, 0.079), 0.011, chrome)
          } else if (id === 'mclaren') {
            cut(
              facePts([
                [0.366, 0.213],
                [0.613, 0.392],
                [0.812, 0.401],
                [0.754, 0.198],
              ]),
              black,
              0.046,
            )
            cord(
              painted,
              18,
              (t) => at(k * (0.423 + 0.376 * t), 0.216 + 0.183 * Math.sqrt(t), 0.064),
              0.019,
              white,
            )
          } else if (id === 'jesko') {
            strip(
              trim,
              facePts([
                [0, 0.148],
                [0.59, 0.148],
                [0.911, 0.129],
                [0.89, 0.352],
              ]),
              0.026,
              black,
              0.127,
            )
            strip(
              foil,
              facePts([
                [0, 0.136],
                [0.59, 0.136],
                [0.918, 0.12],
              ]),
              0.008,
              chrome,
              0.147,
            )
            strip(
              trim,
              facePts([
                [0.388, 0.192],
                [0.468, 0.317],
                [0.824, 0.37],
              ]),
              0.019,
              basalt,
              0.065,
            )
          }
        }
      }
    } else {
      for (let j = 0; j < 16; j++) {
        const x = (j - 8) * 0.109,
          y = x + 0.11
        cut(
          [
            [x, tail - 0.293],
            [y, tail - 0.293],
            [y, tail - 0.052],
            [x, tail - 0.052],
          ],
          black,
          0.026,
        )
      }
      const valance: Pair[] = [
        [-0.828, 0.152],
        [-0.81, 0.303],
        [-0.67, 0.431],
        [-0.38, 0.414],
        [0, 0.365],
        [0.38, 0.414],
        [0.67, 0.431],
        [0.81, 0.303],
        [0.828, 0.152],
      ]
      cut(valance, black, 0.046)
      strip(trim, valance, 0.014, gray, 0.057)
      bar(trim, -0.774, 0.774, 0.183, 0.029, basalt, 0.052)
      for (const k of sides)
        for (const j of [0, 1, 2]) {
          const x = k * (0.264 + j * 0.128)
          trim.box(...at(x, 0.205, 0.058), 0.021, 0.139, 0.181, 0x28313c, 0.32)
        }
      for (let i = -14; i <= 14; i++) {
        const x = 0.058 * i
        trim.rod(at(x, tail - 0.266, 0.044), at(x + 0.032, tail - 0.104, 0.044), 0.0038, 0x354049, 0.0038, 4)
      }
      if (id === 'chiron' || id === 'porsche' || id === 'hellcat') {
        const lens = (u: number): XYZ => {
          const t = 2 * u - 1
          return at(
            t * 0.857,
            tail - 0.119 + (id === 'chiron' ? 0 : id === 'hellcat' ? -0.04 : 0.05) * t * t,
            0.061,
          )
        }
        cord(tailLights, 48, lens, 0.018, red)
        if (id === 'hellcat') bar(tailLights, -0.795, 0.795, tail - 0.237, 0.012, red)
      }
      const exhaust = (x: number, y: number, r: number) => {
        trim.rod(at(x, y, -0.092), at(x, y, 0.106), r, chrome, r, 24)
        trim.rod(at(x, y, 0.105), at(x, y, 0.115), r * 0.8, black, r * 0.8, 20)
      }
      for (const k of sides) {
        const y = top - 0.166
        if (id === 'e30') {
          for (let j = 0; j < 3; j++) bar(tailLights, k * 0.377, k * 0.833, y - 0.091 + j * 0.055, 0.023, red)
          bar(tailLights, k * 0.375, k * 0.676, y + 0.067, 0.023, red)
          bar(lamps, k * 0.687, k * 0.837, y + 0.067, 0.023, 0xff8d10)
          bar(trim, 0, k * 0.895, 0.53, 0.03, gray)
        } else if (id === 'mach1') {
          for (let j = 0; j < 3; j++) {
            const x = 0.441 + j * 0.148
            strip(
              trim,
              [
                [k * x, y - 0.102],
                [k * (x + 0.037), y + 0.098],
              ],
              0.055,
              chrome,
            )
            strip(
              tailLights,
              [
                [k * x, y - 0.096],
                [k * (x + 0.037), y + 0.093],
              ],
              0.041,
              red,
              0.08,
            )
          }
          bar(trim, 0, k * 0.84, 0.501, 0.032, chrome)
        } else if (id === 'rx7') {
          lamp(k * 0.632, y, 0.071, true)
          lamp(k * 0.43, y, 0.069, true)
          bar(tailLights, k * 0.252, k * 0.779, y + 0.104, 0.01, red)
        } else if (id === 'supra') {
          for (let j = 0; j < 4; j++) lamp((0.336 + j * 0.154) * k, y, 0.054, true)
        } else if (id === 'corvette') {
          for (let j = 0; j < 2; j++) {
            const x = 0.36 + j * 0.257
            strip(
              tailLights,
              [
                [k * x, y + 0.052],
                [k * (x + 0.183), y + 0.072],
                [k * (x + 0.173), y - 0.045],
                [k * (x + 0.062), y - 0.058],
                [k * x, y + 0.052],
              ],
              0.019,
              red,
              0.076,
            )
          }
          exhaust(k * 0.244, 0.284, 0.057)
        } else if (id === 'fordgt') {
          lamp(k * 0.695, y, 0.126, true)
          trim.rod(at(k * 0.695, y, 0.094), at(k * 0.695, y, 0.121), 0.064, black, 0.068, 24)
          bar(tailLights, k * 0.351, k * 0.598, y + 0.096, 0.017, red)
        } else if (id === 'f40' || id === 'gtr') {
          lamp(0.737 * k, y, 0.089, true)
          lamp(0.518 * k, y, id === 'gtr' ? 0.064 : 0.087, true)
        } else if (id === 'italia') {
          lamp(0.725 * k, top - 0.086, 0.117, true)
        } else if (id === 'aventador') {
          for (let i = 0; i < 3; i++) {
            const x = 0.425 + i * 0.143
            strip(
              tailLights,
              [
                [k * x, y - 0.052],
                [k * (x + 0.046), y],
                [k * x, y + 0.05],
              ],
              0.014,
              red,
            )
            strip(
              tailLights,
              [
                [k * (x + 0.046), y],
                [k * (x + 0.122), y],
              ],
              0.011,
              0xff491f,
            )
          }
        } else if (id === 'countach') {
          const p: Pair[] = [
            [0.342, y],
            [0.427, y - 0.084],
            [0.793, y - 0.084],
            [0.849, y + 0.07],
            [0.413, y + 0.066],
            [0.342, y],
          ]
          strip(
            tailLights,
            p.map(([x, y]) => [x * k, y]),
            0.019,
            red,
          )
          bar(lamps, k * 0.64, k * 0.791, y, 0.022, 0xff8e1b)
        } else if (id === 'car') {
          for (let j = 0; j < 3; j++) {
            const x = k * (0.482 + j * 0.146)
            strip(
              tailLights,
              [
                [x, y - 0.079],
                [x + k * 0.035, y + 0.076],
              ],
              0.035,
              red,
            )
          }
        } else if (id === 'mclaren') {
          const tailLamp = (t: number) =>
            at(k * (0.365 + 0.482 * Math.sin(t * 2.23)), tail - 0.079 - 0.148 * t ** 2, 0.085)
          cord(tailLights, 29, tailLamp, 0.016, red)
        } else if (id === 'jesko') {
          for (let j = 0; j < 5; j++)
            bar(tailLights, k * (0.446 + j * 0.077), k * (0.502 + j * 0.077), y + 0.067, 0.021, red)
          strip(
            trim,
            [
              [k * 0.18, 0.23],
              [k * 0.24, 0.359],
              [k * 0.742, 0.357],
            ],
            0.019,
            chrome,
            0.082,
          )
        } else if (id !== 'chiron') {
          bar(tailLights, k * 0.51, k * 0.805, y - 0.016, 0.016, red)
        }
        const center =
          coupe ||
          classic ||
          id === 'corvette' ||
          id === 'fordgt' ||
          id === 'chiron' ||
          id === 'italia' ||
          id === 'aventador' ||
          id === 'jesko'
        const high = id === 'mclaren' || id === 'fordgt'
        const x = high ? 0.316 : center ? (id === 'f40' || id === 'italia' ? 0.151 : 0.109) : 0.699
        if (id !== 'jesko') exhaust(x * k, high ? 0.586 : 0.301, high ? 0.081 : 0.069)
        if (!high && !center) exhaust((x - 0.156) * k, 0.301, 0.069)
        if (id !== 'chiron') bar(tailLights, 0.633 * k, 0.79 * k, 0.435, 0.009, red)
      }
      if (id === 'jesko') exhaust(0, 0.327, 0.111)
      if (id === 'f40' || id === 'italia') exhaust(0, 0.298, 0.061)
      bar(tailLights, -0.223, 0.223, tail - 0.032, 0.01, red)
    }
  }
  const highWing = id === 'corvette' || id === 'jesko' || id === 'porsche'
  const wing = new Shapes(),
    edge = new Shapes()
  const y =
    id === 'f40'
      ? 1.127
      : id === 'countach'
        ? 1.13
        : highWing
          ? 1.276
          : id === 'aventador'
            ? 1.065
            : tail + 0.138
  const span = highWing ? 1.108 : 0.97
  if (id === 'supra') {
    // A continuous, high arched rear foil on two broad, faired supports.
    const gt = (u: number, v: number): XYZ => {
      const x = 2 * u - 1
      return [0.879 * x, 1.19 - 0.181 * Math.abs(x) ** 5 - 0.035 * v, l - 0.36 + 0.204 * v - 0.086 * x * x]
    }
    enamel.strip(36, 6, gt)
    for (const v of [0, 1]) cord(painted, 36, (t) => gt(t, v), 0.022, white)
    for (const k of sides) {
      const u = k < 0 ? 0 : 1
      const side = (s: number, v: number): XYZ => {
        const high = gt(u, s),
          low = point(k * (0.708 + s * 0.093), l - 0.691 + s * 0.441)
        return [mix(low[0], high[0], v), mix(low[1], high[1], v), mix(low[2], high[2], v)]
      }
      enamel.strip(6, 8, side)
      for (const i of [0, 1]) cord(painted, 6, (t) => side(i, t), 0.028, white)
    }
    cord(tailLights, 12, (t) => gt(0.298 + t * 0.404, 1.168), 0.011, red)
  } else if (id !== 'italia' && id !== 'hellcat' && id !== 'mach1') {
    const bodyWing = classic || id === 'e30' || id === 'rx7' || id === 'car'
    for (const k of sides) {
      const base = classic ? 0.897 : highWing ? 0.492 : 0.606
      const dz = l - 0.213
      const low = point(k * base, dz)
      const up: XYZ = [base * k, y, dz]
      if (id === 'f40') {
        painted.face(
          [
            point(k * 0.873, l - 0.567),
            [k * 0.926, y, l - 0.328],
            [k * 0.936, y, l - 0.056],
            point(k * 0.876, l - 0.073),
          ],
          white,
        )
        painted.box(k * 0.916, (y + tail) * 0.5, dz, 0.072, y - tail, 0.281, white)
      } else {
        const brace = id === 'chiron' || id === 'mclaren' ? wing : trim
        brace.rod(low, up, 0.027, basalt)
        brace.rod(point(k * base, dz - 0.228), up, 0.023, basalt)
        if (highWing) brace.rod(up, [k * base, y + 0.09, dz - 0.106], 0.032, black)
      }
      if (highWing || id === 'aventador') wing.shell(k * span, y, dz, 0.035, 0.172, 0.387, 0.017, black)
    }
    const plate = bodyWing ? edge : wing
    plate.shell(0, y, l - 0.221, 2 * span, 0.069, id === 'f40' ? 0.307 : 0.251, 0.029, bodyWing ? white : black)
    plate.box(0, y + 0.035, l - 0.101, 2 * span, 0.028, 0.036, bodyWing ? white : basalt)
  }
  const geometry = (g: Shapes) => (g.size ? g.geometry() : undefined)
  return {
    axle,
    body: enamel.geometry(),
    trim: trim.geometry(),
    glass: window.geometry(),
    carbon: carbon.geometry(),
    painted: painted.geometry(),
    foil: geometry(foil),
    light: lamps.geometry(),
    rear: tailLights.geometry(),
    wing: geometry(wing),
    edge: geometry(edge),
    rim: alloy(id),
  }
}
const templates = new Map<Shape, ReturnType<typeof details>>()
const plates = new Map<Shape, T.Texture>()
const caliper = new T.MeshStandardMaterial({ color: 0xe02a14 })
const pinch = new T.BoxGeometry(0.06, 0.206, 0.076)
export function sport(scene: T.Object3D, car: Car, index: number, id: Shape) {
  const root = new T.Group(),
    body = new T.Group(),
    wing = new T.Group()
  root.add(body)
  body.add(wing)
  scene.add(root)
  const [w, l, h] = isExotic(id) ? [car.w, car.l, car.h] : [1.06, 2.325, 1.34]
  if (!templates.has(id)) templates.set(id, details(id, w, l, h))
  const g = templates.get(id)!
  const enamel = finish()
  const lamps = neon.clone()
  const add = (geometry: T.BufferGeometry | undefined, m: T.Material, parent: T.Object3D = body) => {
    if (!geometry) return
    const mesh = new T.Mesh(geometry, m)
    mesh.castShadow = m === enamel || m === graphite || m === tint
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  add(g.body, enamel)
  add(g.painted, enamel)
  add(g.glass, tint)
  add(g.carbon, graphite)
  add(g.trim, aluminum)
  add(g.foil, aluminum)
  add(g.light, neon)
  add(g.rear, lamps)
  add(g.wing, metal, wing)
  add(g.edge, enamel, wing)
  const wheels: T.Group[] = []
  for (const side of sides)
    for (const k of sides) {
      const arm = new T.Group(),
        rolling = new T.Group()
      arm.position.set(side * (w - 0.149), 0.355, k * g.axle)
      arm.add(rolling)
      root.add(arm)
      const tire = add(tireGeo, glassTire, rolling)!
      const rim = add(g.rim, aluminum, rolling)!
      if (side < 0) tire.rotation.y = rim.rotation.y = Math.PI
      const brake = add(pinch, caliper, arm)!
      brake.position.set(side * 0.133, 0, -0.192 * k)
      wheels.push(rolling)
    }
  if (!plates.has(id))
    plates.set(
      id,
      paint(400, 105, (c) => {
        c.fillStyle = '#09111c'
        c.fillRect(0, 0, 400, 105)
        c.textAlign = 'center'
        c.fillStyle = '#ffdf9b'
        c.font = '900 82px "Barlow Condensed", sans-serif'
        c.fillText(car.model.name.split(' ').slice(1).join(' ').toUpperCase(), 200, 80, 364)
        c.strokeStyle = '#fee8bc'
        c.lineWidth = 5
        c.strokeRect(3, 3, 394, 99)
      }),
    )
  const backY = profiles[id].line[2] - 0.219
  panel(body, plates.get(id)!, 0, backY, l + 0.07, 0.473, 0.127)
  const flares = sides.map((k) => glow(body, [k * 0.712, backY + 0.064, l + 0.055], red, 1.53, 0.38, 0.62))
  const shadow = new T.Mesh(shadowPlane, ambient)
  shadow.scale.set(w * 3.32, l * 2.9, 1)
  scene.add(shadow)
  const kit = new Shapes()
  for (const k of sides) {
    kit.box(k * (w + 0.028), 0.219, 0, 0.056, 0.094, 1.89, basalt)
    kit.rod([k * 0.62, 0.208, -l - 0.116], [k * 0.67, 0.463, -l - 0.068], 0.043, basalt)
  }
  kit.rod([-0.89, 0.273, -l - 0.148], [0.89, 0.273, -l - 0.148], 0.049, basalt)
  kit.rod([-0.81, 0.42, -l - 0.104], [0.81, 0.42, -l - 0.104], 0.029, gray)
  const protection = kit.mesh(body, metal)
  const reverse = new Shapes()
  for (const k of sides) reverse.box(k * 0.314, backY, l + 0.055, 0.083, 0.039, 0.051, 0xfaffff)
  const reversing = reverse.mesh(body, neon, false, false)
  const carPaint = (c: Car) => bodyColor(id, c.tune.paint, c.paintSeed ?? index)
  const sentry = mountSentry(body, car)
  const damage = dentedBody(body)
  const draw = (c?: Car, gore = true) => {
    root.visible = shadow.visible = !!c
    if (!c) return
    damage(c)
    sentry(c)
    enamel.userData.stain.value = gore && c.occupied ? Math.min(1, c.blood * 2) : 0
    enamel.color.setHex(carPaint(c))
    const active = c.occupied || c.speed > 0
    poseVehicle(root, shadow, body, c)
    if (id === 'chiron' || id === 'mclaren' || id === 'car' || id === 'fordgt')
      wing.position.y = clamp((Math.abs(c.speed) - 14) / 42, 0, 1) * 0.12 + (c.braking ? 0.052 : 0)
    wheels.forEach((rotor, i) => {
      rotor.rotation.x = c.spin
      rotor.parent!.rotation.y = i % 2 ? 0 : -0.49 * c.steer
    })
    protection.visible = !!c.tune.armor
    reversing.visible = active && c.gear < 0
    lamps.color.setScalar(c.braking ? 2.7 : active ? 1.19 : 0.54)
    for (const s of flares) {
      s.visible = active
      s.material.opacity = c.braking ? 0.99 : 0.37
    }
  }
  draw(car)
  return draw
}
