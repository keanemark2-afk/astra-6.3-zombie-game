import { axles, hauler, haulerTire } from './hauler'
import { mountSentry } from './sentryView'
import { dentedBody, poseVehicle } from './bodyDamage'
import { finish, sport } from './coachwork'
import { bodyColor, isExotic } from './collection'
import * as T from 'three'
import { Car } from './driving'
import { glow, metal, neon, panel, paint, shade, Shapes, spot, weather, type XYZ } from './geometry'
import { clamp, dist, TAU, type Pt } from './math'

const chrome = 0xb3c5cd,
  rubber = 0x10141d,
  ink = 0x182432
const enamel = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.24,
  metalness: 0.32,
  flatShading: true,
})
weather(enamel, 0.36, 0.07)
enamel.onBeforeCompile = ((weatherShader) => (shader, renderer) => {
  weatherShader.call(enamel, shader, renderer)
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    vec3 reflected = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float rim = pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
    float highlight = smoothstep(.08,.16,reflected.y)*(1.-smoothstep(.16,.4,reflected.y));
    outgoingLight += (.06+.35*rim)*vec3(.56,.72,1.)*smoothstep(-.12,.6,reflected.y);
    outgoingLight += highlight*vec3(.28,.163,.108)*(.24+rim);
    #include <opaque_fragment>`,
  )
})(enamel.onBeforeCompile)
const glass = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.19,
  metalness: 0.38,
  side: T.DoubleSide,
})
// A tinted, view-dependent band of sunset across each pane.
glass.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float band=smoothstep(-.07,.08,r.y);
    float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
    vec3 sunset=mix(vec3(.251,.115,.084),vec3(.016,.066,.123),smoothstep(.02,.53,r.y));
    outgoingLight+=band*sunset*(.66+edge)+.037*smoothstep(.0,.08,r.x)*edge;
    #include <opaque_fragment>`,
  )
}
const wheel = new Shapes()
wheel.rod([-0.145, 0, 0], [0.145, 0, 0], 0.365, rubber, 0.365, 24)
for (const side of [-1, 1]) {
  const disc = (x: number, r: number, col: number, d = 0.013) =>
    wheel.rod([x * side, 0, 0], [(x + d) * side, 0, 0], r, col, r, 20)
  disc(0.142, 0.34, 0x24252a)
  disc(0.152, 0.269, chrome)
  disc(0.16, 0.233, 0x101723)
  for (let i = 0; i < 5; i++)
    wheel.at(
      0.181 * side,
      0,
      0,
      0,
      () => {
        wheel.box(0, 0.14, 0, 0.027, 0.185, 0.056, 0x8997a6)
        wheel.box(0, 0.156, 0.027, 0.03, 0.143, 0.012, chrome)
        wheel.rod([0, 0.081, 0], [0.029 * side, 0.081, 0], 0.013, ink)
      },
      (i * TAU) / 5,
    )
  disc(0.178, 0.099, chrome, 0.017)
  disc(0.195, 0.063, ink)
  disc(0.208, 0.033, 0xe99f49)
}
const tire = wheel.geometry()
const shadePlane = new T.PlaneGeometry(1, 1)
const occlusion = new T.MeshBasicMaterial({
  color: 0x060817,
  map: spot(true),
  transparent: true,
  opacity: 0.91,
  depthWrite: false,
})
const plates = new Map<string, T.Texture>()
function decal(label: string, taxi = false) {
  if (!plates.has(label))
    plates.set(
      label,
      paint(384, 112, (c) => {
        c.fillStyle = taxi ? '#ffdb7d' : '#ffd8a2'
        c.fillRect(0, 0, 384, 112)
        c.fillStyle = '#121924'
        c.font = '900 99px "Barlow Condensed",sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText(label, 192, 53, 336)
        c.lineWidth = 5
        c.strokeStyle = '#212135'
        c.strokeRect(5, 5, 374, 102)
      }),
    )
  return plates.get(label)!
}
export function buildVehicle(scene: T.Object3D, car: Car, index: number) {
  if (car.kind === 'marauder') return utility(scene, car, index)
  if (isExotic(car.kind) || car.kind === 'car') return sport(scene, car, index, car.kind)
  return utility(scene, car, index)
}
// Parked vehicles, traffic and the showroom can all use the same panel
// buffers. Each car still has its own paint, lamp state, wheels and dents.
const utilityCache = new Map<string, ReturnType<typeof buildUtility>>()
function buildUtility(car: Car) {
  if (car.kind === 'marauder') return hauler(glass, decal('MARAUDER'))
  const body = new T.Group()
  const s = new Shapes(),
    light = new Shapes(),
    windows = new Shapes(),
    rear = new Shapes()
  const { kind, w, l, h } = car,
    cab = kind === 'cab',
    van = kind === 'van',
    wagon = kind === 'wagon',
    patrol = kind === 'patrol',
    pickup = kind === 'pickup',
    rally = kind === 'rally'
  const color = 0xffffff,
    painted = new Shapes()
  const dark = shade(color, 0.41),
    highlight = shade(color, 1.32)
  const axle = l * 0.607,
    base = van ? 1.19 : 0.936
  s.shell(0, 0.435, 0, 1.76, 0.4, l * 1.94, 0.11, rubber)
  // Build a continuous waist and rounded front/rear corners, with open wheel wells.
  const widths = (z: number) => w - 0.126 * clamp((Math.abs(z) - l + 0.24) / 0.22, 0, 1)
  const belt = (z: number) => base - 0.053 * Math.pow(Math.abs(z / l), 5)
  const contour = [-l + 0.04, -l + 0.18]
  for (const pos of [-axle, axle])
    for (let j = -6; j <= 6; j++) contour.push(pos + 0.419 * Math.sin((j * Math.PI) / 12))
  contour.push(l - 0.18, l - 0.04)
  for (const side of [-1, 1]) {
    const profile = (z: number) => {
      const span = Math.abs(Math.abs(z) - axle),
        x = widths(z) * side,
        y = belt(z)
      const bottom = span <= 0.4191 ? 0.36 + Math.sqrt(Math.max(0, 0.419 ** 2 - span ** 2)) : 0.285
      return [
        [x * 0.937, bottom, z],
        [x, bottom + 0.019, z],
        [x, y - 0.055, z],
        [x * 0.953, y, z],
        [0, y + 0.025, z],
      ] as XYZ[]
    }
    for (let j = 1; j < contour.length; j++) {
      const a = profile(contour[j - 1]),
        b = profile(contour[j])
      for (let k = 0; k < 4; k++) {
        const face = [a[k], a[k + 1], b[k + 1], b[k]]
        painted.face(side > 0 ? face : face.reverse(), [dark, color, highlight, color][k], false)
      }
    }
    for (const end of [-1, 1]) {
      const z = axle * end
      const arch = (a: number, r: number): XYZ => [
        side * (widths(z + r * Math.sin(a)) + 0.006),
        0.36 + r * Math.cos(a),
        z + r * Math.sin(a),
      ]
      for (let j = -6; j < 6; j++) {
        const a = (j * Math.PI) / 12,
          b = a + Math.PI / 12
        s.face([arch(a, 0.394), arch(b, 0.394), arch(b, 0.431), arch(a, 0.431)], rubber)
        s.face([arch(a, 0.428), arch(b, 0.428), arch(b, 0.447), arch(a, 0.447)], chrome)
      }
    }
    s.box(w * side, 0.318, 0, 0.065, 0.123, 2 * axle - 0.8, ink)
    s.box((w + 0.04) * side, 0.368, 0, 0.02, 0.031, 2 * axle - 0.83, chrome)
    for (const z of [-0.93, 0.05, 1.01]) {
      painted.box(side * (w + 0.004), base * 0.5 + 0.17, z, 0.009, base - 0.413, 0.014, dark)
    }
    for (const z of [-0.14, 0.84]) s.box(side * (w + 0.022), base - 0.13, z, 0.047, 0.037, 0.218, chrome)
    if (cab)
      for (let i = 0; i < 22; i++)
        s.box((w + 0.01) * side, 0.56 + (i % 2) * 0.083, -0.88 + i * 0.083, 0.019, 0.083, 0.083, ink)
    if (wagon || van)
      for (const [y, height, col] of [
        [0.58, 0.19, van ? 0xcb3624 : 0x804530],
        [0.71, 0.053, van ? 0xff9f37 : 0xeab678],
      ])
        s.box(side * (w + 0.007), y, 0, 0.019, height, 2 * axle - 0.84, col)
    s.box(side * (w + 0.052), base + 0.083, -0.83, 0.267, 0.132, 0.186, ink, 0, 0.31 * side)
    painted.box(side * (w + 0.067), base + 0.104, -0.87, 0.25, 0.124, 0.151, color, 0, 0.31 * side)
    s.box(side * (w + 0.069), base + 0.083, -0.737, 0.204, 0.094, 0.014, chrome, 0, 0.31 * side)
  }
  const front = van ? -1.88 : -1.26,
    back = pickup ? 0.44 : van || wagon ? l - 0.19 : 1.48
  const roofA = front + (van ? 0.41 : 0.55),
    roofB = back - (pickup ? 0.11 : van ? 0.035 : wagon ? 0.22 : 0.49)
  const foot = w * 0.929,
    top = w * (van ? 0.889 : 0.78)
  const roofColor = wagon ? 0xe1ceaa : color
  for (const side of [-1, 1]) {
    const x = foot * side,
      X = top * side
    windows.face(
      [
        [x, base, front],
        [X, h, roofA],
        [X, h, roofB],
        [x, base, back],
      ],
      0x172637,
    )
    for (const [z, t, r] of [
      [front, roofA, 0.049],
      [0.09, 0.09, 0.052],
      [back, roofB, 0.067],
    ])
      if (z === front || z === back) painted.rod([x, base, z], [X, h, t], r, color, r, 6)
      else s.rod([x, base, z], [X, h, t], r, ink, r, 6)
    s.rod([x, base, front], [x, base, back], 0.026, chrome)
    if (van) {
      painted.box(side * (top + 0.021), 1.81, 1.047, 0.171, 1.29, 2.836, color)
      for (let j = 0; j < 3; j++)
        painted.box(side * (top + 0.115), 1.55 + j * 0.106, 1.048, 0.035, 0.047, 2.67, shade(color, 0.78))
      s.box(side * (top + 0.116), 2.09, 1.047, 0.04, 0.207, 2.78, 0xe25935)
    }
    if (wagon) {
      painted.rod([x, base, 1.19], [X, h, 1.13], 0.052, color)
      s.box(side * 0.72, h + 0.099, 0.59, 0.042, 0.058, 2.97, chrome)
      for (const z of [-0.6, 1.78]) s.box(side * 0.72, h + 0.064, z, 0.056, 0.105, 0.136, ink)
    }
    const end = side < 0 ? front : back,
      start = side < 0 ? roofA : roofB
    windows.face(
      [
        [-foot, base, end],
        [-top, h, start],
        [top, h, start],
        [foot, base, end],
      ],
      0x14283c,
    )
  }
  ;(wagon ? s : painted).shell(
    0,
    h - 0.021,
    (roofA + roofB) / 2,
    top * 2 + 0.11,
    0.131,
    roofB - roofA + 0.102,
    0.065,
    roofColor,
  )
  const beacons = new T.Group()
  if (patrol) {
    s.shell(0, h + 0.1, 0, 1.48, 0.093, 0.32, 0.04, rubber)
    body.add(beacons)
    for (const side of [-1, 1]) {
      const color = side === 1 ? 0x258aff : 0xff2025
      light.shell(side * 0.39, h + 0.168, 0, 0.69, 0.11, 0.289, 0.04, color)
      glow(beacons, [side * 0.39, h + 0.179, 0.09], color, 1.5, 0.72, 0.68)
      s.box(side * w, 0.598, 0, 0.052, 0.527, 1.94, 0xeeeeee)
      s.box(side * (w + 0.03), 0.55, 0, 0.018, 0.089, 1.94, 0x235885)
      panel(body, decal('PATROL'), side * (w + 0.045), 0.654, 0, 0.94, 0.21, (side * Math.PI) / 2)
      s.box(side * 0.49, 0.62, -l - 0.085, 0.108, 0.83, 0.151, rubber)
    }
    s.rod([-0.7, 0.79, -l - 0.14], [0.7, 0.79, -l - 0.14], 0.061, ink)
    s.rod([-0.79, 0.92, l - 0.56], [-0.79, 2.09, l - 0.38], 0.015, rubber, 0.01)
  }
  if (pickup) {
    const bed = l - 0.62
    s.box(0, 0.955, 0.49 + bed / 2, 1.89, 0.089, bed, ink)
    for (let i = -5; i <= 5; i++) s.box(i * 0.159, 1.009, 0.49 + bed / 2, 0.039, 0.033, bed, 0x344455)
    for (const side of [-1, 1]) {
      painted.box(side * 0.985, 1.095, 0.47 + bed / 2, 0.186, 0.49, bed, color)
      s.box(side * 0.985, 1.36, 0.47 + bed / 2, 0.19, 0.054, bed, rubber)
      s.rod([side * 0.87, 1.29, 1.6], [side * 0.87, 1.94, 0.53], 0.066, ink)
      s.rod([side * 0.87, 1.12, 0.53], [side * 0.87, 1.94, 0.53], 0.068, ink)
      rear.box(side * 0.957, 1.022, l + 0.02, 0.174, 0.482, 0.06, 0xff2a17)
    }
    s.rod([-0.9, 1.94, 0.53], [0.9, 1.94, 0.53], 0.068, ink)
    for (let i = -2; i <= 2; i++) {
      s.rod([i * 0.32, 2.08, 0.46], [i * 0.32, 2.08, 0.59], 0.14, rubber)
      light.rod([i * 0.32, 2.08, 0.445], [i * 0.32, 2.08, 0.46], 0.101, 0xfff1b1)
    }
    painted.shell(0, 1.049, l - 0.102, 2.1, 0.6, 0.19, 0.043, color)
    s.box(0, 1.273, l, 0.311, 0.075, 0.038, ink)
    panel(body, decal('B I S O N'), 0, 1.035, l + 0.008, 1.12, 0.227)
  }
  if (rally) {
    for (const side of [-1, 1]) {
      s.box(side * 0.77, 1.135, l - 0.32, 0.051, 0.47, 0.14, rubber, -0.31)
      s.box(side * 1.038, 1.354, l - 0.23, 0.061, 0.245, 0.432, 0xffae19)
      s.box(side * w, 0.537, 0, 0.08, 0.295, 1.84, ink)
      panel(body, decal('09', true), side * (w + 0.052), 0.57, 0, 0.436, 0.335, (side * Math.PI) / 2)
      for (let j = 0; j < 2; j++)
        light.rod(
          [side * (0.16 + j * 0.31), 0.718, -l - 0.034],
          [side * (0.16 + j * 0.31), 0.718, -l - 0.121],
          0.131,
          0xfff4c3,
        )
    }
    s.shell(0, 1.36, l - 0.23, 2.06, 0.093, 0.369, 0.044, ink)
    s.box(0, 1.407, l - 0.14, 1.97, 0.01, 0.069, 0xffa633)
    s.shell(0, h + 0.07, 0, 0.537, 0.123, 0.518, 0.056, ink)
    s.box(0, h + 0.064, -0.25, 0.427, 0.061, 0.044, rubber)
  }
  if (cab) {
    s.shell(0, h + 0.122, 0, 0.649, 0.2, 0.286, 0.044, ink)
    for (const k of [-1, 1])
      panel(body, decal('TAXI', true), 0, h + 0.137, 0.147 * k, 0.586, 0.15, k < 0 ? Math.PI : 0)
  }
  if (van) {
    for (const side of [-1, 1]) {
      for (const y of [1.17, 2.23]) s.box(side * 0.918, y, l - 0.08, 0.121, 0.133, 0.102, chrome)
      rear.box(side * 0.898, 1.189, l - 0.084, 0.103, 0.436, 0.078, 0xff2b18)
      s.box(side * 0.508, 2.32, l - 0.063, 0.62, 0.073, 0.088, ink)
      light.box(side * 0.508, 2.32, l - 0.014, 0.52, 0.051, 0.042, 0xff9416)
      painted.box(side * 0.48, 1.79, l - 0.16, 0.944, 1.36, 0.119, color)
      s.shell(side * 0.488, 1.922, l - 0.09, 0.777, 0.59, 0.054, 0.025, ink)
      s.box(side * 0.46, 1.385, l - 0.085, 0.204, 0.056, 0.057, rubber)
    }
  }
  if (wagon) {
    for (const z of [-0.51, 0.89, 1.68]) s.box(0, h + 0.113, z, 1.62, 0.048, 0.072, ink)
    s.shell(0, h + 0.238, 0.61, 1.17, 0.262, 1.91, 0.11, 0x273844)
    for (const z of [0.08, 1.11]) s.box(0, h + 0.25, z, 1.197, 0.279, 0.079, 0xd48a41)
    s.box(0, base + 0.203, l - 0.102, 0.813, 0.025, 0.051, rubber, 0, 0, 0.16)
  }
  if (cab) {
    for (const side of [-1, 1]) {
      s.rod([side * 0.75, 0.39, l], [side * 0.75, 0.39, l + 0.13], 0.088, chrome)
      s.box(side * 0.75, 0.43, l + 0.123, 0.087, 0.24, 0.064, rubber)
      light.box(side * 0.985, 0.719, l - 0.24, 0.052, 0.094, 0.21, 0xffbd26)
    }
    s.rod([-0.68, 0.9, l - 0.48], [-0.72, 1.83, l - 0.24], 0.014, ink, 0.006)
  }
  for (const k of [-1, 1]) {
    const z = k * (l - 0.039)
    painted.shell(0, (base + 0.23) * 0.5, z, 1.9, base - 0.31, 0.074, 0.034, color)
    s.shell(0, 0.393, k * (l - 0.04), 2.04, 0.16, 0.153, 0.052, chrome)
    s.box(0, 0.348, k * (l + 0.045), 1.92, 0.038, 0.022, ink)
    s.shell(0, 0.626, k * l, 1.856, 0.273, 0.058, 0.027, rubber)
    if (k < 0) {
      for (let j = 0; j < 5; j++) s.box(0, 0.528 + j * 0.049, -l - 0.032, 0.847, 0.015, 0.029, chrome)
      for (const side of [-1, 1])
        for (const x of [0.564, 0.802]) {
          s.rod([x * side, 0.634, -l], [x * side, 0.634, -l - 0.062], 0.119, chrome, 0.119, 16)
          light.rod([x * side, 0.634, -l - 0.059], [x * side, 0.634, -l - 0.07], 0.091, 0xffeac0, 0.091, 16)
        }
    } else {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const x = side * (0.494 + i * 0.154)
          if (cab) rear.rod([x, 0.629, l + 0.036], [x, 0.629, l + 0.072], 0.07, 0xff280d, 0.068, 14)
          else rear.box(x, 0.633, l + 0.043, 0.124, 0.168, 0.029, 0xff331b)
        }
        light.box(side * 0.884, 0.632, l + 0.042, 0.048, 0.166, 0.03, 0xff9b45)
      }
      s.box(0, 0.599, l + 0.039, 0.631, 0.226, 0.043, chrome)
      panel(
        body,
        decal(
          patrol
            ? 'UNIT 13'
            : pickup
              ? 'BISON'
              : rally
                ? 'RS  09'
                : van
                  ? 'HAUL  08'
                  : cab
                    ? 'CAB  27'
                    : 'VISTA',
        ),
        0,
        0.6,
        l + 0.064,
        0.571,
        0.179,
      )
    }
  }
  const kit = new Shapes()
  for (const side of [-1, 1]) {
    kit.rod([side * 0.67, 0.26, -l - 0.192], [side * 0.664, 0.832, -l - 0.116], 0.062, ink)
    kit.box(side * (w + 0.045), 0.26, 0, 0.097, 0.13, axle * 2 - 0.79, ink)
    kit.box(side * (w + 0.096), 0.298, 0, 0.018, 0.028, axle * 2 - 0.81, chrome)
    kit.box(side * 0.47, 0.497, -l - 0.176, 0.159, 0.062, 0.037, 0xffb33c)
    // Exhaust lines, crossmembers and axle details visible in a rollover.
    s.rod([side * 0.38, 0.197, -axle], [side * 0.57, 0.197, l - 0.16], 0.044, 0x414953)
    s.shell(side * 0.56, 0.179, axle + 0.272, 0.232, 0.161, 0.626, 0.055, 0x40454a)
    s.rod([side * 0.57, 0.21, l - 0.27], [side * 0.57, 0.21, l + 0.106], 0.084, chrome, 0.089, 12)
    s.rod([side * 0.57, 0.21, l + 0.107], [side * 0.57, 0.21, l + 0.12], 0.068, 0x060a11, 0.068, 12)
    s.rod([-w + 0.17, 0.235, side * axle], [w - 0.17, 0.235, side * axle], 0.083, 0x333e49)
  }
  for (let i = -4; i <= 4; i++) s.box(0, 0.223, i * 0.2, 0.773, 0.066, 0.048, 0x242b34)
  kit.rod([-0.96, 0.345, -l - 0.19], [0.96, 0.345, -l - 0.19], 0.069, ink)
  kit.rod([-0.86, 0.78, -l - 0.17], [0.86, 0.78, -l - 0.17], 0.031, chrome)
  s.mesh(body, enamel)
  windows.mesh(body, glass, false)
  light.mesh(body, neon, false, false)
  const white = new Shapes()
  for (const side of [-1, 1]) white.box(side * 0.494, 0.633, l + 0.094, 0.124, 0.168, 0.015, 0xe5f5ff)
  return {
    body,
    beaconIndex: body.children.indexOf(beacons),
    armor: kit.geometry(),
    paint: painted.geometry(),
    brake: rear.geometry(),
    reverse: white.geometry(),
  }
}

function utility(scene: T.Object3D, car: Car, index: number) {
  const { kind, w, l, h } = car
  const key = [kind, w, l, h].join(':')
  if (!utilityCache.has(key)) utilityCache.set(key, buildUtility(car))
  const model = utilityCache.get(key)!
  const root = new T.Group(),
    body = model.body.clone()
  const beacons = body.children[model.beaconIndex]
  const shadow = new T.Mesh(shadePlane, occlusion)
  shadow.scale.set(w * 3.23, l * 3.01, 1)
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.021
  scene.add(root, shadow)
  root.add(body)
  const wheels: T.Mesh[] = []
  const heavy = kind === 'marauder'
  for (const side of [-1, 1])
    for (const z of heavy ? axles : [-l * 0.607, l * 0.607]) {
      const wheel = new T.Mesh(heavy ? haulerTire : tire, metal)
      wheel.position.set(side * (w - (heavy ? 0.155 : 0.119)), heavy ? 0.471 : 0.36, z)
      wheel.castShadow = true
      root.add(wheel)
      wheels.push(wheel)
    }
  const lacquer = finish(),
    lamps = neon.clone()
  lacquer.vertexColors = true
  const protection = new T.Mesh(model.armor, metal)
  const painted = new T.Mesh(model.paint, lacquer)
  protection.castShadow = protection.receiveShadow = painted.castShadow = painted.receiveShadow = true
  const reverseLamps = new T.Mesh(model.reverse, neon)
  body.add(protection, painted, new T.Mesh(model.brake, lamps), reverseLamps)
  const flares = [-1, 1].map((side) => glow(body, [side * 0.68, 0.646, l + 0.106], 0xff2919, 1.56, 0.5, 0.88))
  const sentry = mountSentry(body, car)
  const damage = dentedBody(body)
  return (c?: Car, gore = true) => {
    root.visible = shadow.visible = !!c
    if (!c) return
    damage(c)
    sentry(c)
    protection.visible = !!c.tune.armor
    lacquer.color.setHex(bodyColor(kind, c.tune.paint, c.paintSeed ?? index))
    lacquer.userData.stain.value = gore && c.occupied ? Math.min(1, c.blood * 2) : 0
    if (beacons) beacons.visible = c.occupied
    poseVehicle(root, shadow, body, c)
    for (const wheel of wheels) {
      wheel.rotation.set(c.spin * (heavy ? 0.775 : 1), wheel.position.z > 0 ? 0 : -c.steer * 0.48, 0, 'YXZ')
    }
    lamps.color.setScalar(c.braking ? 2.6 : c.occupied || c.speed > 0 ? 1.15 : 0.28)
    reverseLamps.visible = c.occupied && c.gear < 0
    for (const f of flares) {
      f.visible = c.occupied || c.speed > 0
      f.material.opacity = c.braking ? 0.93 : 0.36
    }
  }
}

export function motorpool(scene: T.Scene, initial: Car[]) {
  // Town and county runs have different fleets. Only build vehicles that
  // enter view, keeping a stable paint job when they cross the pass.
  const render = new Map<string, ReturnType<typeof buildVehicle>>()
  const brake = new T.PointLight(0xff210e, 0, 4, 1.6)
  scene.add(brake)
  const exhaust = new T.Group(),
    flame = new Shapes()
  scene.add(exhaust)
  const underglow = new T.Mesh(
    new T.PlaneGeometry(6, 9),
    new T.MeshBasicMaterial({
      map: spot(true),
      color: 0x22e9fe,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  underglow.rotation.x = -Math.PI / 2
  scene.add(underglow)
  for (const side of [-1, 1]) {
    const x = side * 0.582
    flame.rod([x, 0, 0.02], [x, 0, 0.73], 0.089, 0x21caff, 0.001)
    flame.rod([x, 0, 0.015], [x, 0, 0.38], 0.102, 0xceffff, 0.003)
    glow(exhaust, [x, 0, 0.25], 0x39daff, 1.47, 0.9, 0.94)
  }
  const plasma = neon.clone()
  plasma.transparent = true
  plasma.blending = T.AdditiveBlending
  plasma.depthWrite = false
  flame.mesh(exhaust, plasma, false, false)
  return (eye: Pt, cars = initial, gore = true) => {
    exhaust.visible = underglow.visible = false
    brake.intensity = 0
    for (const hide of render.values()) hide()
    for (const [i, c] of cars.entries()) {
      if (!c.occupied && dist(c, eye) > 95) continue
      const key =
        (c.paintSeed ?? i) + ':' + c.kind + ':' + c.w + ':' + c.l + ':' + c.h + ':' + Number(c.personal)
      if (!render.has(key)) render.set(key, buildVehicle(scene, c, c.paintSeed ?? i))
      render.get(key)!(c, gore)
      if (!c.occupied) continue
      if (c.neonKit) {
        underglow.visible = true
        underglow.position.set(c.x, 0.052, c.z)
        underglow.rotation.set(-Math.PI / 2, c.yaw, 0, 'YXZ')
        underglow.material.color.setHex(c.boosting ? 0xff25a5 : 0x18e6ff)
        underglow.material.opacity = 0.83 / (1 + c.air)
      }
      const tail = c.point(0, c.l + 0.32)
      if (c.boosting) {
        const jet = c.point(0, c.l + 0.086)
        exhaust.visible = true
        exhaust.position.set(jet.x, c.air + 0.284 - c.pitch * c.l, jet.z)
        exhaust.rotation.y = c.yaw
        exhaust.scale.z = 1 + 0.31 * Math.sin(c.spin * 1.72)
      }
      brake.position.set(tail.x, c.air + 0.54, tail.z)
      brake.color.setHex(c.boosting ? 0x1acbff : c.gear < 0 && !c.braking ? 0xd9efff : 0xff210e)
      brake.intensity = c.boosting ? 28 : c.braking ? 13 : c.gear < 0 ? 9 : 3.4
    }
  }
}
