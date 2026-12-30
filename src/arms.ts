import { handTools } from './handtools'
import * as T from 'three'
import { GUNS, type Gun, type GunID } from './content'
import type { Game } from './game'
import { weather, glow, metal, neon, shade, Shapes, type XYZ, type Color } from './geometry'
import { mix, TAU, clamp, approach } from './math'
const coal = 0x121b23,
  gunmetal = 0x344650,
  steel = 0x637781,
  shine = 0xa8b2af,
  ivory = 0xe3d7b8,
  rubber = 0x14151b,
  brass = 0xf89e36
type Model = { base: T.Group; spinner: T.Group; tip: T.Vector3; top: number }
const finish = metal.clone()
weather(finish, 2.43, 0.29)

const compactGun = (id: GunID) => ['ace', 'buzz', 'service', 'leech', 'eagle', 'magnum', 'swift'].includes(id)
const lengths: Record<GunID, number> = {
  coyote: 0.78,
  swift: 0.272,
  glacier: 0.59,
  halo: 0.45,
  lance: 0.81,
  volta: 0.53,
  breach: 0.51,
  rattler: 0.55,
  ace: 0.205,
  riot: 0.63,
  buzz: 0.293,
  trident: 0.477,
  needle: 0.75,
  gale: 0.611,
  arc: 0.466,
  frost: 0.514,
  flare: 0.46,
  nova: 0.44,
  razor: 0.475,
  service: 0.192,
  twin: 0.49,
  drum: 0.55,
  ember: 0.64,
  rocket: 0.67,
  swarm: 0.49,
  leech: 0.265,
  echo: 0.35,
  comet: 0.62,
  storm: 0.54,
  void: 0.52,
  prism: 0.61,
  pump: 0.736,
  whiteout: 0.665,
  eagle: 0.294,
  magnum: 0.352,
}

export function rackModel(id: GunID) {
  return forge(GUNS.find((g) => g.id === id)!).base
}
// A separate near-field camera keeps the player's equipment clear of the environment.
function forge(g: Gun): Model {
  const base = new T.Group(),
    spinner = new T.Group(),
    s = new Shapes(),
    e = new Shapes(),
    wheel = new Shapes(),
    lit = new Shapes()
  const color = g.color,
    ink = shade(color, 0.65),
    light = shade(color, 1.7)
  const id = g.id,
    compact = compactGun(id),
    energy = ['arc', 'frost', 'flare', 'nova', 'razor', 'leech', 'storm', 'void', 'prism'].includes(id)
  const length = lengths[id]
  const thick = ['gale', 'nova', 'razor', 'rocket', 'swarm', 'void'].includes(id)
  let top = 0.134
  const width = compact ? 0.107 : thick ? 0.185 : 0.143
  const wb = width / 2
  const shells = (x: number, y: number, z: number, w: number, h: number, d: number, b: number, c: Color) =>
    s.shell(x, y, z, w, h, d, b, c)
  const tube = (x: number, y: number, a: number, b: number, r: number, c: Color, sides = 12) =>
    s.rod([x, y, a], [x, y, b], r, c, r, sides)
  function accents(z: number, n: number, c: Color, offset = wb, y = 0.022, thick = 0.02) {
    for (const k of [-1, 1])
      for (let i = 0; i < n; i++) s.box(k * offset, y, z - i * 0.034, 0.012, 0.071, thick, c, -0.41)
  }
  function ribs(z: number, n: number, y = 0.092, w = 0.09, space = 0.028) {
    for (let i = 0; i < n; i++) {
      shells(0, y, z - i * space, w, 0.016, 0.017, 0.006, coal)
      s.box(0, y + 0.008, z - i * space, w * 0.87, 0.002, 0.011, steel)
    }
  }
  function sight(at: number, level = 0.091) {
    const h = 0.076
    top = level + 0.023
    shells(0, level, at, 0.091, 0.024, 0.103, 0.007, rubber)
    for (let k of [-1, 1]) {
      s.rod([k * 0.039, level, at], [k * 0.029, level + h, at], 0.009, gunmetal, 0.006, 6)
      e.box(k * 0.034, level + 0.031, at + 0.008, 0.004, 0.027, 0.004, light, 0, 0, k * 0.12)
    }
    s.box(0, level + h, at, 0.062, 0.011, 0.019, steel)
    e.oval(0, level + 0.04, at, 0.0033, 0.0033, 0.0033, light)
  }
  function fins(n: number, r: number, a: number, b: number, c: Color) {
    for (let j = 0; j < n; j++) {
      const t = (j * TAU) / n
      s.box(Math.sin(t) * r, Math.cos(t) * r, (a + b) / 2, 0.026, 0.014, Math.abs(b - a), c, 0, 0, -t)
    }
  }
  // Common wrist grip and receiver.
  s.box(0, -0.123, 0.059, 0.084, 0.186, 0.093, coal, -0.243)
  for (let j = 0; j < 5; j++)
    s.box(0, -0.152 + j * 0.023, 0.063 - j * 0.004, 0.092, 0.016, 0.098, rubber, -0.22)
  s.box(0, -0.108, -0.021, 0.02, 0.016, 0.106, steel)
  s.box(0, -0.081, -0.069, 0.021, 0.068, 0.014, gunmetal)
  if (!compact) {
    shells(0, -0.034, 0.152, width * 0.79, 0.112, 0.28, 0.019, coal)
    shells(0, 0.018, 0.171, width * 0.926, 0.086, 0.267, 0.018, gunmetal)
    shells(0, 0.014, 0.264, width, 0.103, 0.069, 0.019, rubber)
    for (let j = 0; j < 3; j++) shells(0, 0.008, 0.25 + j * 0.022, width + 0.006, 0.102, 0.012, 0.019, gunmetal)
    s.box(0, 0.063, 0.181, width * 0.54, 0.013, 0.143, coal)
  }
  shells(0, 0, -0.027, width, compact ? 0.094 : 0.149, compact ? 0.243 : 0.326, 0.022, coal)
  shells(
    0,
    0.017,
    -0.021,
    width + 0.005,
    compact ? 0.088 : 0.114,
    compact ? 0.221 : 0.28,
    0.022,
    energy ? 0x43576a : gunmetal,
  )
  if (!compact && !g.pump) {
    s.box(0, -0.113, -0.129, 0.086, 0.163, 0.085, gunmetal, 0.24)
    for (let j = 0; j < 4; j++) s.box(0, -0.17 + j * 0.019, -0.145 + 0.004 * j, 0.095, 0.012, 0.093, coal, 0.24)
    shells(0, -0.08, -0.12, 0.108, 0.04, 0.109, 0.014, steel)
  }
  for (const side of [-1, 1]) {
    const x = (wb + 0.004) * side
    s.box(x, -0.009, -0.029, 0.011, 0.063, 0.204, steel)
    s.box(x * 1.028, -0.01, -0.033, 0.013, 0.047, 0.189, coal)
    s.box(x * 1.053, -0.009, -0.005, 0.014, 0.036, 0.085, ink)
    s.box(x * 1.066, 0.008, 0.077, 0.013, 0.08, 0.046, coal, 0.096)
    for (let i = 0; i < 4; i++) {
      const z = 0.069 - 0.058 * i
      s.rod([x, 0.008, z], [x * 1.19, 0.008, z], 0.0095, steel, 0.0095, 6)
      s.rod([x * 1.19, 0.008, z], [x * 1.206, 0.008, z], 0.004, rubber, 0.004, 6)
    }
  }
  if (id === 'swift') {
    shells(0, 0.037, -0.069, 0.122, 0.102, 0.34, 0.022, brass)
    shells(0, 0.045, -0.056, 0.128, 0.061, 0.22, 0.013, gunmetal)
    tube(0, 0.034, -0.203, -length, 0.035, coal)
    accents(0.033, 5, ivory, 0.069, 0.038, 0.012)
    for (const k of [-1, 1]) e.box(k * 0.043, 0.097, 0.089, 0.013, 0.02, 0.022, color)
    e.box(0, 0.099, -0.201, 0.012, 0.027, 0.027, light)
    top = 0.092
  } else if (id === 'glacier') {
    shells(0, 0.032, -0.14, 0.237, 0.14, 0.31, 0.04, ivory)
    for (const k of [-1, 0, 1]) {
      tube(k * 0.076, 0.025, -0.25, -length, 0.038, steel, 8)
      for (let i = 0; i < 6; i++) {
        const z = -0.31 - i * 0.045
        e.rod([k * 0.076, 0.025, z], [k * 0.076, 0.025, z - 0.018], 0.043, light, 0.043, 8)
      }
    }
    shells(0, 0.017, -0.55, 0.264, 0.134, 0.061, 0.021, ink)
    ribs(-0.07, 7, 0.113, 0.14)
    sight(0.023, 0.125)
  } else if (id === 'halo') {
    shells(0, 0.032, -0.125, 0.154, 0.134, 0.424, 0.026, 0x1e5e52)
    tube(0, 0.02, -0.29, -length, 0.061, coal)
    for (const k of [-1, 1]) {
      const x = k * 0.09
      s.rod([x, -0.091, -0.149], [x * 1.5, -0.091, -0.149], 0.116, steel, 0.116, 20)
      s.rod([x * 1.5, -0.091, -0.149], [x * 1.59, -0.091, -0.149], 0.098, ink, 0.098, 20)
      e.rod([x * 1.59, -0.091, -0.149], [x * 1.63, -0.091, -0.149], 0.066, color, 0.066, 20)
      e.box(x, 0.052, -0.099, 0.016, 0.016, 0.327, color)
    }
    for (const z of [-0.35, -0.39, -0.43]) tube(0, 0.02, z, z - 0.016, 0.071, brass)
    sight(0.04, 0.108)
  } else if (id === 'lance') {
    shells(0, 0.013, -0.098, 0.168, 0.18, 0.36, 0.032, 0x79203a)
    for (const k of [-1, 1]) {
      shells(k * 0.067, 0.018, -0.494, 0.065, 0.101, 0.625, 0.014, steel)
      e.box(k * 0.044, 0.032, -0.51, 0.026, 0.094, 0.586, color)
      for (let j = 0; j < 7; j++) s.box(k * 0.094, 0.037, -0.242 - j * 0.069, 0.027, 0.134, 0.037, coal, -0.32)
    }
    e.rod([0, 0.021, -0.21], [0, 0.021, -length], 0.028, light)
    shells(0, 0.011, -0.743, 0.241, 0.156, 0.074, 0.02, ink)
    ribs(-0.04, 8, 0.109, 0.11)
    sight(0.044, 0.136)
  } else if (id === 'coyote') {
    const walnut = 0x85462c
    shells(0, 0.026, -0.064, 0.132, 0.128, 0.39, 0.018, walnut)
    tube(0, 0.05, -0.18, -length, 0.032, gunmetal)
    tube(0, -0.018, -0.2, -0.675, 0.029, steel)
    shells(0, -0.019, -0.361, 0.112, 0.091, 0.25, 0.014, walnut)
    for (const z of [-0.21, -0.48, -0.653]) shells(0, 0.015, z, 0.116, 0.139, 0.022, 0.014, brass)
    for (const x of [-0.072, 0.072]) {
      s.box(x, 0.02, -0.044, 0.017, 0.096, 0.315, brass)
      for (let j = 0; j < 6; j++) tube(x, -0.018, -0.27 - 0.037 * j, -0.295 - 0.037 * j, 0.014, brass)
    }
    s.rod([0, -0.133, 0.036], [0, -0.117, -0.084], 0.012, brass)
    sight(0.051, 0.104)
    e.box(0, 0.107, -0.721, 0.009, 0.056, 0.016, light)
  } else if (id === 'breach') {
    shells(0, 0.012, -0.06, 0.192, 0.165, 0.32, 0.027, 0x97270e)
    for (const k of [-1, 1]) {
      tube(k * 0.046, 0.023, -0.16, -length, 0.045, gunmetal)
      for (let j = 0; j < 6; j++) {
        const z = -0.212 - j * 0.051
        tube(k * 0.046, 0.023, z, z - 0.018, 0.05, coal)
        e.rod([k * 0.046, 0.023, z], [k * 0.046, 0.023, z + 0.006], 0.049, color)
      }
      for (let j = 0; j < 4; j++) {
        const z = 0.059 - j * 0.067
        s.rod([k * 0.1, -0.061, z], [k * 0.1, 0.049, z], 0.025, 0xc53515)
        s.rod([k * 0.1, 0.049, z], [k * 0.1, 0.074, z], 0.026, brass)
      }
    }
    shells(0, -0.049, -0.303, 0.169, 0.075, 0.189, 0.024, rubber)
    ribs(0.062, 8, 0.102)
    sight(0.015, 0.116)
  } else if (id === 'volta') {
    shells(0, 0.025, -0.084, 0.158, 0.129, 0.347, 0.028, 0x453672)
    for (const side of [-1, 1]) {
      const x = side * 0.081
      tube(x, 0.029, -0.015, -length, 0.039, coal, 6)
      e.rod([x, 0.029, -0.025], [x, 0.029, -length + 0.045], 0.033, light, 0.05, 6)
      for (let j = 0; j < 7; j++) {
        const z = -0.095 - j * 0.059
        tube(x, 0.029, z, z - 0.026, 0.056, j % 2 ? ivory : gunmetal, 6)
      }
      e.box(x, 0.064, 0.079, 0.009, 0.024, 0.064, color)
    }
    tube(0, 0.02, -0.11, -length, 0.041, steel)
    ribs(0.075, 9, 0.098)
    sight(0.028, 0.127)
  } else if (id === 'rattler') {
    shells(0, 0.028, -0.035, 0.158, 0.121, 0.299, 0.022, color)
    shells(0, 0.029, -0.049, 0.159, 0.12, 0.196, 0.02, ink)
    shells(0, 0.021, -0.25, 0.134, 0.115, 0.216, 0.018, gunmetal)
    shells(0, 0.013, -0.328, 0.123, 0.133, 0.126, 0.026, color)
    shells(0, 0.037, -0.125, 0.099, 0.122, 0.339, 0.023, coal)
    for (let j = 0; j < 3; j++) shells(0, 0.015, -0.283 - j * 0.032, 0.131, 0.139, 0.017, 0.026, coal)
    for (const side of [-1, 1]) {
      s.box(side * 0.081, 0.036, -0.059, 0.009, 0.054, 0.192, coal)
      s.box(side * 0.086, 0.036, -0.077, 0.009, 0.035, 0.141, steel)
      s.box(side * 0.088, 0.037, -0.063, 0.012, 0.026, 0.121, gunmetal)
      s.box(side * 0.083, 0.034, 0.079, 0.008, 0.063, 0.024, ivory, -0.1)
    }
    accents(-0.169, 3, coal, 0.066)
    tube(0, 0.018, -0.361, -length, 0.042, steel)
    tube(0, 0.018, -0.441, -length, 0.054, coal)
    tube(0, 0.018, -0.466, -0.478, 0.055, brass)
    fins(9, 0.05, -0.491, -length, gunmetal)
    ribs(0.099, 5, 0.099)
    ribs(-0.165, 6, 0.099)
    sight(-0.076, 0.107)
    s.box(0, 0.116, -0.406, 0.02, 0.092, 0.024, gunmetal)
    e.box(0, 0.149, -0.392, 0.008, 0.015, 0.008, light)
  } else if (id === 'ace') {
    top = 0.114
    shells(0, 0.026, -0.052, 0.112, 0.108, 0.298, 0.018, ivory)
    shells(0, 0.064, -0.062, 0.08, 0.056, 0.329, 0.012, steel)
    shells(0, 0.069, -0.038, 0.062, 0.052, 0.151, 0.007, coal)
    shells(0, 0.041, 0.063, 0.116, 0.106, 0.075, 0.016, gunmetal)
    for (const side of [-1, 1]) {
      s.box(0.049 * side, 0.01, -0.03, 0.031, 0.066, 0.124, ink)
      s.box(side * 0.026, 0.105, 0.085, 0.016, 0.031, 0.018, coal)
      e.oval(side * 0.026, 0.108, 0.095, 0.005, 0.004, 0.003, light)
    }
    s.box(0, 0.101, -0.181, 0.012, 0.024, 0.02, coal)
    e.box(0, 0.107, -0.17, 0.009, 0.012, 0.004, light)
    accents(-0.101, 3, coal, 0.056, 0.039, 0.016)
    tube(0, 0.025, -0.17, -0.231, 0.045, coal)
    tube(0, 0.025, -0.196, -0.214, 0.049, color)
  } else if (id === 'eagle') {
    top = 0.118
    const gold = 0xe4a132
    shells(0, 0.031, -0.096, 0.127, 0.099, 0.391, 0.021, gold)
    shells(0, 0.086, -0.114, 0.086, 0.041, 0.357, 0.015, 0xffce63)
    shells(0, 0.086, -0.079, 0.063, 0.043, 0.127, 0.009, coal)
    shells(0, -0.016, -0.196, 0.105, 0.048, 0.17, 0.012, rubber)
    accents(0.063, 4, coal, 0.064, 0.032, 0.013)
    for (const k of [-1, 1]) {
      s.box(k * 0.063, 0.033, -0.198, 0.006, 0.019, 0.156, 0x643916)
      s.box(k * 0.029, 0.106, 0.066, 0.024, 0.032, 0.049, coal)
      e.box(k * 0.029, 0.114, 0.092, 0.009, 0.009, 0.005, 0xff9143)
      s.box(k * 0.049, -0.132, 0.063, 0.013, 0.116, 0.063, 0x4a2121, -0.23)
    }
    s.box(0, 0.115, -0.264, 0.017, 0.024, 0.025, coal)
    e.box(0, 0.119, -0.25, 0.01, 0.01, 0.004, ivory)
    tube(0, 0.038, -0.28, -length - 0.006, 0.037, rubber)
  } else if (id === 'magnum') {
    top = 0.126
    shells(0, 0.053, -0.129, 0.095, 0.091, 0.436, 0.018, shine)
    tube(0, 0.049, -0.145, -length, 0.05, steel)
    shells(0, -0.006, -0.245, 0.068, 0.055, 0.18, 0.009, gunmetal)
    shells(0, 0.099, -0.182, 0.054, 0.023, 0.318, 0.008, gunmetal)
    wheel.rod([0, 0, 0.058], [0, 0, -0.111], 0.092, 0x43354d, 0.092, 18)
    for (let j = 0; j < 6; j++) {
      const a = (TAU * j) / 6,
        x = Math.cos(a) * 0.084,
        y = Math.sin(a) * 0.084
      wheel.rod([x, y, 0.027], [x, y, -0.101], 0.018, steel, 0.018, 8)
      lit.rod([x, y, 0.035], [x, y, 0.048], 0.015, color)
    }
    spinner.position.set(0, 0.006, -0.046)
    for (const k of [-1, 1]) {
      s.box(k * 0.031, 0.107, 0.057, 0.025, 0.043, 0.043, coal)
      e.oval(k * 0.031, 0.117, 0.08, 0.006, 0.006, 0.004, color)
      s.box(k * 0.051, -0.13, 0.077, 0.018, 0.167, 0.083, 0x80452f, -0.31)
    }
    s.box(0, 0.119, -0.311, 0.018, 0.029, 0.041, coal)
    e.box(0, 0.122, -0.289, 0.012, 0.015, 0.006, light)
    tube(0, 0.049, -length + 0.043, -length + 0.021, 0.054, ink)
  } else if (g.pump) {
    const cold = id === 'whiteout'
    const casing = cold ? 0xd4f2f5 : 0x72422c
    top = 0.126
    shells(0, 0.016, -0.025, 0.165, 0.153, 0.339, 0.029, cold ? 0x356489 : gunmetal)
    shells(0, 0.068, -0.035, 0.135, 0.061, 0.353, 0.019, casing)
    shells(0, 0.017, 0.214, 0.141, 0.117, 0.122, 0.018, casing)
    tube(0, 0.054, -0.178, -length, 0.042, cold ? steel : coal)
    tube(0, -0.036, -0.181, -length + 0.079, 0.037, steel)
    tube(0, 0.054, -length + 0.085, -length, 0.047, gunmetal)
    tube(0, 0.054, -length + 0.058, -length + 0.036, 0.049, ink)
    wheel.shell(0, -0.027, -0.345, 0.158, 0.113, 0.238, 0.029, casing)
    for (let i = 0; i < 8; i++) {
      const at = -0.241 - i * 0.03
      wheel.shell(0, -0.023, at, 0.163, 0.117, 0.013, 0.027, cold ? coal : 0x3f2722)
      if (cold) lit.box(0, 0.022, at, 0.13, 0.021, 0.016, color)
    }
    for (let j = 0; j < 4; j++) {
      const at = 0.065 - j * 0.055
      s.rod([-0.091, -0.036, at], [-0.091, 0.078, at], 0.023, cold ? 0x287aad : 0xc62b22)
      s.rod([-0.091, 0.056, at], [-0.091, 0.084, at], 0.024, cold ? shine : brass)
    }
    if (cold) {
      for (let i = 0; i < 4; i++) {
        const at = -0.482 - 0.028 * i
        shells(0, 0.004, at, 0.123, 0.192, 0.015, 0.019, casing)
      }
      e.box(0, 0.099, -0.028, 0.022, 0.006, 0.289, color)
    } else ribs(0.089, 6, 0.108)
    s.box(0, 0.106, -length + 0.075, 0.023, 0.046, 0.041, coal)
    e.box(0, 0.12, -length + 0.097, 0.016, 0.014, 0.009, light)
  } else if (id === 'riot') {
    top = 0.15
    shells(0, 0.041, -0.08, 0.158, 0.11, 0.438, 0.024, steel)
    shells(0, 0.038, -0.039, 0.162, 0.114, 0.267, 0.023, 0x533226)
    shells(0, 0.067, -0.04, 0.119, 0.073, 0.287, 0.02, gunmetal)
    for (const side of [-1, 1]) {
      tube(0.042 * side, 0.04, -0.17, -length, 0.046, coal)
      tube(0.042 * side, 0.04, -0.573, -length, 0.05, steel)
      tube(0.042 * side, 0.04, -0.59, -0.611, 0.051, coal)
    }
    for (let i = 0; i < 5; i++) {
      const z = 0.078 - i * 0.043
      s.rod([-0.091, -0.012, z], [-0.091, 0.074, z], 0.019, 0xcd3418)
      s.rod([-0.091, 0.056, z], [-0.091, 0.078, z], 0.02, brass)
    }
    shells(0, -0.036, -0.319, 0.143, 0.109, 0.196, 0.026, 0x955036)
    for (let j = 0; j < 6; j++) shells(0, -0.035, -0.245 - j * 0.031, 0.149, 0.111, 0.017, 0.024, 0x6c3428)
    ribs(0.129, 5, 0.111)
    s.box(0, 0.083, -0.589, 0.025, 0.051, 0.032, coal)
    e.oval(0, 0.11, -0.569, 0.008, 0.008, 0.006, light)
  } else if (id === 'buzz') {
    top = 0.126
    shells(0, 0.047, -0.069, 0.128, 0.096, 0.299, 0.017, 0xe9ac1b)
    shells(0, 0.082, -0.069, 0.083, 0.044, 0.291, 0.009, gunmetal)
    shells(0, 0.035, -0.166, 0.138, 0.127, 0.102, 0.019, rubber)
    tube(0, 0.025, -0.151, -length, 0.051, coal)
    for (let i = 0; i < 4; i++) tube(0, 0.025, -0.221 - 0.019 * i, -0.232 - 0.019 * i, 0.056, steel)
    s.box(0, -0.117, -0.156, 0.059, 0.23, 0.064, coal, 0.136)
    accents(0.052, 4, rubber, 0.065, 0.049, 0.014)
    ribs(0.054, 7, 0.109, 0.089)
    for (const k of [-1, 1]) e.box(k * 0.031, 0.129, 0.068, 0.011, 0.016, 0.013, light)
    e.box(0, 0.114, -0.203, 0.009, 0.018, 0.012, light)
  } else if (id === 'trident') {
    shells(0, 0.011, -0.106, 0.166, 0.127, 0.396, 0.029, 0xbcc4b5)
    shells(0, 0.011, -0.07, 0.169, 0.132, 0.178, 0.029, 0x246a73)
    shells(0, 0.024, -0.104, 0.117, 0.148, 0.417, 0.029, gunmetal)
    accents(-0.052, 3, color, 0.088)
    for (let j = 0; j < 3; j++) {
      const a = (j * TAU) / 3,
        x = Math.sin(a) * 0.046,
        y = Math.cos(a) * 0.046
      tube(x, y, -0.28, -length, 0.035, coal)
      e.rod([x, y, -0.416], [x, y, -0.437], 0.036, light)
    }
    ribs(0.076, 9, 0.113)
    sight(0.026, 0.12)
    s.box(0, 0.133, -0.171, 0.05, 0.024, 0.127, shine)
  } else if (id === 'needle') {
    top = 0.163
    shells(0, 0.016, -0.156, 0.133, 0.131, 0.531, 0.016, steel)
    shells(0, 0.018, -0.12, 0.139, 0.127, 0.311, 0.014, 0x405b69)
    tube(0, 0.013, -0.346, -length, 0.04, coal)
    for (const side of [-1, 1]) {
      s.box(0.058 * side, 0.011, -0.491, 0.04, 0.104, 0.384, 0x9fb1b7)
      e.box(0.051 * side, 0.064, -0.49, 0.013, 0.008, 0.344, light)
      accents(-0.254, 4, coal, 0.069, 0.023)
    }
    s.box(0, 0.101, -0.043, 0.078, 0.102, 0.213, coal)
    tube(0, 0.176, 0.122, -0.265, 0.061, 0x171f28)
    for (const z of [0.12, 0.048, -0.159, -0.25]) tube(0, 0.176, z, z + 0.024, 0.07, gunmetal)
    tube(0, 0.176, 0.139, 0.148, 0.053, coal)
    e.rod([0, 0.176, 0.148], [0, 0.176, 0.149], 0.045, 0x18395b)
    e.rod([0, 0.176, 0.15], [0, 0.176, 0.151], 0.031, 0x1f5373)
    s.rod([0, 0.211, 0], [0, 0.26, 0], 0.034, coal)
    s.rod([-0.06, 0.171, -0.04], [-0.117, 0.171, -0.04], 0.032, gunmetal)
    e.rod([-0.105, 0.171, -0.04], [-0.11, 0.171, -0.04], 0.034, color)
  } else if (id === 'gale') {
    top = 0.174
    tube(0, 0, -0.215, 0.084, 0.141, coal, 16)
    tube(0, 0, -0.196, 0.04, 0.146, 0x444d4d, 16)
    fins(13, 0.148, -0.149, 0.014, steel)
    tube(0, 0, -0.207, -0.17, 0.151, brass, 16)
    for (let j = 0; j < 6; j++) {
      const a = (j * TAU) / 6,
        x = Math.sin(a) * 0.082,
        y = Math.cos(a) * 0.082
      wheel.rod([x, y, -0.182], [x, y, -length], 0.035, gunmetal)
      for (const z of [-0.439, -0.579]) wheel.rod([x, y, z], [x, y, z - 0.018], 0.039, steel)
      lit.rod([x, y, -0.594], [x, y, -0.601], 0.037, light)
    }
    for (const z of [-0.274, -0.505]) wheel.rod([0, 0, z], [0, 0, z + 0.046], 0.134, coal, 0.134, 16)
    for (let j = 0; j < 5; j++)
      s.rod([-0.134, 0.003 - j * 0.043, 0.06], [-0.134, 0.003 - j * 0.043, -0.073], 0.021, 0xc48b45)
    s.box(0.135, -0.016, -0.172, 0.149, 0.081, 0.052, coal)
    s.box(0.192, -0.016, -0.069, 0.049, 0.061, 0.232, rubber)
  } else if (id === 'arc') {
    tube(0, 0.009, -0.339, 0.002, 0.081, coal)
    for (let i = 0; i < 10; i++) {
      const z = -0.075 - i * 0.028
      tube(0, 0.009, z, z + 0.021, 0.092, 0xad6946)
      e.rod([0, 0.009, z], [0, 0.009, z - 0.007], 0.085, light)
    }
    for (const k of [-1, 1]) {
      s.box(k * 0.097, 0.015, -0.28, 0.036, 0.096, 0.318, gunmetal, 0, k * -0.07)
      s.rod([k * 0.109, 0.013, -0.398], [k * 0.068, 0.051, -0.527], 0.023, shine, 0.018)
      e.oval(k * 0.067, 0.051, -0.526, 0.024, 0.024, 0.024, light)
      e.box(k * 0.117, 0.023, -0.262, 0.004, 0.018, 0.247, color, 0, k * -0.07)
    }
    shells(0, 0.045, 0.026, 0.154, 0.14, 0.112, 0.035, 0x376474)
    e.shell(0, 0.045, 0.09, 0.118, 0.092, 0.014, 0.025, light)
  } else if (id === 'frost') {
    shells(0, 0.033, -0.101, 0.162, 0.166, 0.356, 0.034, 0xecf9fe)
    shells(0, 0.012, -0.169, 0.183, 0.163, 0.191, 0.042, 0x395979)
    tube(0, 0.023, -0.269, -length, 0.087, steel)
    for (let i = 0; i < 7; i++)
      tube(0, 0.023, -0.293 - i * 0.032, -0.305 - i * 0.032, 0.099, i % 2 ? coal : 0xdbeafa)
    for (const k of [-1, 1]) {
      const x = k * 0.091
      s.rod([x, -0.004, 0.018], [x, -0.004, -0.228], 0.042, 0xe7ffff)
      e.rod([x, -0.004, -0.015], [x, -0.004, -0.196], 0.043, light)
      for (const z of [-0.014, -0.187]) tube(x, -0.004, z, z - 0.026, 0.046, coal)
    }
    accents(0.04, 3, 0x3274cd, 0.078, 0.026)
    sight(-0.064, 0.12)
  } else if (id === 'flare') {
    top = 0.201
    shells(0, 0.009, -0.082, 0.191, 0.15, 0.322, 0.025, 0x8e3321)
    tube(0, 0.013, -0.224, -length, 0.061, coal)
    for (const a of [-1, 1]) {
      const x = 0.092 * a
      tube(x, 0.012, 0.082, -0.217, 0.055, 0xd8421c)
      s.oval(x, 0.012, 0.083, 0.054, 0.05, 0.043, 0xb53114)
      for (const z of [0.039, -0.174]) tube(x, 0.012, z, z - 0.028, 0.06, gunmetal)
      s.rod([x, 0.012, -0.216], [x * 0.39, 0.012, -0.364], 0.021, brass)
    }
    for (let i = 0; i < 4; i++) tube(0, 0.013, -0.321 - i * 0.037, -0.34 - i * 0.037, 0.082 + i * 0.007, steel)
    e.rod([0, 0.013, -0.397], [0, 0.013, -0.456], 0.083, 0xff6111)
    s.rod([0, 0.11, 0.036], [0, 0.11, 0.074], 0.054, coal)
    e.rod([0, 0.11, 0.074], [0, 0.11, 0.077], 0.044, 0xffda8f)
    s.rod([0, 0.11, 0.078], [0.028, 0.134, 0.078], 0.004, 0x9c2807)
  } else if (id === 'nova') {
    top = 0.166
    tube(0, 0.013, 0.076, -length, 0.133, 0x4b364e, 16)
    for (let j = 0; j < 5; j++) {
      const z = -j * 0.104
      tube(0, 0.013, z, z - 0.029, 0.143, coal, 16)
      e.rod([0, 0.013, z], [0, 0.013, z - 0.008], 0.144, light, 0.144, 16)
    }
    fins(10, 0.139, -0.37, -0.089, 0x916681)
    tube(0, 0.013, -0.408, -0.47, 0.155, 0x342a3d, 16)
    tube(0, 0.013, -0.463, -0.485, 0.149, steel, 16)
    sight(-0.021, 0.169)
  } else if (id === 'razor') {
    top = 0.149
    shells(0, 0.02, -0.103, 0.191, 0.151, 0.299, 0.031, 0x667453)
    for (const k of [-1, 1]) {
      shells(k * 0.114, -0.01, -0.27, 0.076, 0.128, 0.378, 0.024, 0x475548)
      e.box(k * 0.114, 0.057, -0.298, 0.023, 0.009, 0.269, color)
      shells(k * 0.109, 0.021, -0.453, 0.088, 0.159, 0.087, 0.014, coal)
      s.rod([k * 0.118, 0.08, -0.359], [k * 0.118, 0.103, -0.359], 0.028, steel)
    }
    wheel.rod([0, 0.014, 0], [0, 0.03, 0], 0.174, shine, 0.174, 28)
    lit.rod([0, 0.031, 0], [0, 0.038, 0], 0.138, light, 0.138, 22)
    wheel.rod([0, 0.032, 0], [0, 0.047, 0], 0.108, gunmetal, 0.108, 18)
    for (let i = 0; i < 18; i++)
      wheel.at(0, 0.022, 0, (TAU * i) / 18, () =>
        wheel.face(
          [
            [-0.033, 0, 0.159],
            [0.026, 0, 0.199],
            [0.034, 0, 0.165],
          ],
          ivory,
        ),
      )
    spinner.position.set(0, 0, -0.378)
    ribs(0.074, 4, 0.106)
  } else if (id === 'service' || id === 'leech') {
    const vamp = id === 'leech'
    shells(0, 0.044, -0.043, 0.107, 0.074, 0.294, 0.014, vamp ? 0x592442 : steel)
    tube(0, 0.039, -0.178, -length, 0.032, coal)
    for (const k of [-1, 1]) {
      s.box(k * 0.029, 0.089, 0.079, 0.023, 0.023, 0.038, coal)
      e.box(k * 0.029, 0.09, 0.1, 0.009, 0.009, 0.006, vamp ? color : ivory)
      if (vamp) {
        shells(k * 0.053, 0.018, -0.154, 0.028, 0.069, 0.175, 0.013, ink)
        e.box(k * 0.066, 0.038, -0.17, 0.009, 0.011, 0.141, light)
      }
    }
    accents(0.074, 4, coal, 0.053, 0.05, 0.014)
    if (vamp)
      for (let i = 0; i < 3; i++)
        tube(0, 0.037, -0.203 - i * 0.022, -0.214 - i * 0.022, 0.048, i === 1 ? color : coal)
    s.box(0, 0.09, -0.162, 0.014, 0.027, 0.022, coal)
    e.box(0, 0.094, -0.15, 0.009, 0.012, 0.006, vamp ? color : 0xff953a)
    top = 0.085
  } else if (id === 'twin' || id === 'drum' || id === 'ember' || id === 'storm') {
    const twin = id === 'twin',
      arc = id === 'storm'
    const trim = twin ? 0x994422 : arc ? 0x395671 : ink
    shells(0, 0.02, -0.091, 0.166, 0.136, 0.33, 0.024, twin ? 0x836346 : gunmetal)
    shells(0, -0.021, -0.314, 0.146, 0.095, 0.25, 0.018, trim)
    for (const x of twin || arc ? [-0.042, 0.042] : [0]) {
      tube(x, 0.052, -0.17, -length, 0.041, steel)
      tube(x, 0.052, -length + 0.077, -length, 0.046, coal)
      if (arc) e.rod([x, 0.052, -0.25], [x, 0.052, -0.49], 0.042, light)
    }
    for (let i = 0; i < 6; i++)
      shells(0, -0.02, -0.224 - i * 0.034, 0.154, 0.1, 0.013, 0.015, twin ? 0x502a23 : coal)
    if (id === 'drum') {
      for (const side of [-1, 1]) {
        s.rod([0, -0.163, -0.162], [side * 0.127, -0.163, -0.162], 0.114, coal, 0.114, 18)
        s.rod([side * 0.127, -0.163, -0.162], [side * 0.136, -0.163, -0.162], 0.088, trim)
      }
    } else if (id === 'ember') {
      tube(0, -0.025, -0.32, -0.59, 0.034, coal)
      for (let i = 0; i < 6; i++) {
        const x = -0.088,
          z = 0.046 - i * 0.042
        s.rod([x, -0.056, z], [x, 0.059, z], 0.019, 0xc84418)
        s.rod([x, 0.042, z], [x, 0.074, z], 0.02, brass)
      }
      for (let j = 0; j < 4; j++) tube(0, 0.052, -0.5 - j * 0.03, -0.522 - j * 0.03, 0.054, j % 2 ? ink : brass)
    } else if (arc) {
      for (let i = 0; i < 5; i++) shells(0, 0.053, -0.26 - i * 0.051, 0.198, 0.123, 0.02, 0.026, ivory)
      e.box(0, 0.089, -0.11, 0.022, 0.007, 0.27, color)
    }
    if (twin) {
      ribs(0.069, 4)
      top = 0.107
    } else sight(0.015, arc ? 0.12 : 0.099)
    accents(0.038, 3, trim, 0.086, 0.023)
  } else if (id === 'rocket' || id === 'swarm') {
    const salvo = id === 'swarm'
    if (salvo) {
      shells(0, 0.012, -0.18, 0.309, 0.252, 0.529, 0.046, 0x662e42)
      for (const [x, y] of [
        [-0.076, -0.04],
        [0.076, -0.04],
        [0, 0.078],
      ]) {
        tube(x, y, -0.11, -length, 0.073, coal)
        tube(x, y, -length + 0.046, -length, 0.077, steel)
        e.rod([x, y, 0.087], [x, y, 0.092], 0.036, color)
      }
      for (const k of [-1, 1]) e.box(k * 0.156, 0.018, -0.181, 0.009, 0.023, 0.345, color)
      sight(-0.14, 0.163)
    } else {
      tube(0, 0.029, 0.221, -length, 0.124, 0x576046, 18)
      for (const z of [0.181, 0.089, -0.139, -0.42, -0.55, -0.625]) {
        tube(0, 0.029, z, z - 0.045, 0.143, coal, 18)
        tube(0, 0.029, z - 0.005, z - 0.017, 0.145, z < -0.41 ? brass : steel, 18)
      }
      shells(0, 0.151, -0.066, 0.104, 0.07, 0.317, 0.02, gunmetal)
      sight(-0.018, 0.184)
      for (const k of [-1, 1]) shells(k * 0.127, 0.032, -0.273, 0.026, 0.113, 0.223, 0.012, ink)
      accents(-0.192, 6, coal, 0.141, 0.031, 0.016)
    }
  } else if (id === 'comet' || id === 'echo') {
    const long = id === 'comet'
    shells(0, 0.02, -0.106, 0.161, 0.136, 0.374, 0.024, long ? 0x954924 : 0x226461)
    tube(0, 0.021, -0.18, -length, 0.04, gunmetal)
    if (long) {
      shells(0, 0.012, -0.343, 0.119, 0.1, 0.257, 0.026, coal)
      for (let j = 0; j < 5; j++)
        tube(0, 0.023, -0.482 - j * 0.028, -0.501 - j * 0.028, 0.049, j % 2 ? brass : coal)
      shells(0, 0.108, -0.071, 0.094, 0.032, 0.19, 0.01, steel)
      sight(-0.018, 0.132)
    } else {
      shells(0, -0.086, -0.221, 0.116, 0.15, 0.117, 0.019, coal)
      for (let i = 0; i < 4; i++)
        tube(0, 0.021, -0.253 - i * 0.026, -0.268 - i * 0.026, 0.07, i % 2 ? ink : coal)
      sight(0.035, 0.103)
    }
    ribs(-0.047, 8, 0.092)
    accents(0.047, 6, coal, 0.081)
    for (const k of [-1, 1]) e.box(k * 0.083, 0.068, -0.118, 0.01, 0.012, 0.272, color)
  } else if (id === 'prism' || id === 'void') {
    const gravity = id === 'void'
    const r = gravity ? 0.126 : 0.075
    tube(0, 0.02, 0.079, -0.22, r + 0.008, gravity ? 0x392746 : 0x528a89, 8)
    e.rod([0, 0.021, -0.162], [0, 0.021, -length + 0.05], r * 0.79, light)
    for (let i = 0; i < 5; i++) {
      const z = -0.191 - (i * (length - 0.216)) / 4
      tube(0, 0.022, z, z - 0.022, r + 0.023, i % 2 ? coal : gravity ? 0x7e509e : ivory, gravity ? 12 : 6)
    }
    fins(gravity ? 6 : 3, r + 0.024, -length, -0.13, gravity ? gunmetal : steel)
    if (gravity) {
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8
        lit.box(0.153 * Math.sin(a), 0.153 * Math.cos(a), 0, 0.081, 0.015, 0.042, color, 0, 0, -a)
      }
      spinner.position.set(0, 0.02, -0.272)
    }
    sight(-0.048, r + 0.05)
  }
  s.mesh(base, finish, false, false)
  e.mesh(base, neon, false, false)
  if (wheel.size) wheel.mesh(spinner, finish, false, false)
  if (lit.size) lit.mesh(spinner, neon, false, false)
  base.add(spinner)
  return { base, spinner, tip: new T.Vector3(0, 0.024, -length - 0.019), top }
}

function hands(short: boolean) {
  const rig = new T.Group()
  let s = new Shapes()
  const glove = 0x242326,
    leather = 0x47372e,
    stitch = 0xa5784f,
    shirt = 0x35454a
  const arm = (a: XYZ, b: XYZ, k: number) => {
    const start = new T.Vector3(...a)
    const cut = (t: number) =>
      start
        .clone()
        .lerp(new T.Vector3(...b), t)
        .toArray() as XYZ
    s.rod(a, b, 0.089, shirt, 0.056, 10)
    s.rod(cut(0.26), cut(0.7), 0.082, 0x263640, 0.07, 10)
    for (const [i, c] of [0, 1, 2].map((i) => [0.29 + i * 0.127, i === 2 ? 0x805238 : 0x394448]))
      s.rod(cut(i), cut(i + 0.079), 0.083, c, 0.081, 9)
    s.rod(cut(0.66), cut(0.839), 0.078, rubber, 0.068, 12)
    s.rod(cut(0.76), cut(0.789), 0.075, stitch, 0.075, 12)
    s.rod(cut(0.823), b, 0.068, glove, 0.057, 9)
    if (k < 0) {
      const [x, y, z] = cut(0.707)
      s.rod([x, y + 0.047, z], [x + 0.012, y + 0.078, z + 0.008], 0.046, rubber, 0.046, 12)
      s.rod([x + 0.012, y + 0.078, z + 0.008], [x + 0.015, y + 0.082, z + 0.009], 0.035, 0x7bafa2, 0.035, 8)
    }
  }
  arm([0.34, -0.393, 0.364], [0.042, -0.127, 0.067], 1)
  s.oval(0.011, -0.114, 0.065, 0.074, 0.085, 0.091, glove)
  for (let i = 0; i < 4; i++)
    s.rod([0.038, -0.071 - i * 0.023, 0.035], [-0.043, -0.074 - i * 0.023, 0.024], 0.019, leather)
  s.mesh(rig, finish, false, false)
  const support = new T.Group()
  rig.add(support)
  if (!short) {
    s = new Shapes()
    arm([-0.401, -0.365, 0.095], [-0.086, -0.105, -0.277], -1)
    s.oval(-0.058, -0.091, -0.292, 0.076, 0.064, 0.081, glove)
    s.rod([-0.093, -0.084, -0.236], [-0.082, 0.002, -0.291], 0.031, leather, 0.025)
    s.oval(-0.084, -0.008, -0.287, 0.027, 0.036, 0.039, rubber)
    for (let i = 0; i < 4; i++) {
      const z = -0.339 + i * 0.034
      s.rod([-0.061, -0.08, z], [0.041, -0.088, z - 0.011], 0.021, leather)
      s.rod([0.041, -0.088, z - 0.011], [0.069, -0.048, z - 0.012], 0.02, glove, 0.016)
      s.oval(-0.086, -0.08, z, 0.025, 0.021, 0.016, 0x574538)
    }
    s.mesh(support, finish, false, false)
  }
  return { rig, support }
}
export function setupLight(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xffefd7, 0xffdccb, 1.48))
  const key = new T.DirectionalLight(0xffb585, 3.2)
  key.position.set(-1, 3, -3)
  scene.add(key)
  const rim = new T.DirectionalLight(0x73d5ff, 2.14)
  rim.position.set(-2, 1, 1.28)
  scene.add(rim)
  const fill = new T.DirectionalLight(0xff5b32, 2.4)
  fill.position.set(3, 1, 2.1)
  scene.add(fill)
}
export class Arms {
  scene = new T.Scene()
  cam = new T.PerspectiveCamera(59, 16 / 9, 0.013, 4)
  private tools = handTools(this.scene)
  private holder = new T.Group()
  private models = new Map<number, Model>()
  private gloves = [hands(false), hands(true)]
  private bulb = glow(this.holder, [0, 0, 0], 0xff9144, 0.42, 1)
  private light = new T.PointLight(0xff985a, 0, 0.95, 1.6)
  private equipped = -1
  private tip = new T.Vector3()
  private spin = 0
  private lowered = 0
  constructor() {
    setupLight(this.scene)
    this.holder.add(this.light, ...this.gloves.map(({ rig }) => rig))
    this.scene.add(this.holder)
  }
  private model(i: number) {
    if (!this.models.has(i)) this.models.set(i, forge(GUNS[i]))
    return this.models.get(i)!
  }
  pose(g: Game, aspect: number, motion: boolean, dt: number) {
    const p = g.player,
      a = p.aim,
      slot = g.slot,
      model = this.model(slot)
    const compact = compactGun(g.gun.id)
    if (this.equipped !== slot) {
      if (this.equipped >= 0) this.holder.remove(this.model(this.equipped).base)
      this.equipped = slot
      this.holder.add(model.base)
      this.gloves[0].rig.visible = !compact
      this.gloves[1].rig.visible = compact
      this.bulb.position.copy(model.tip)
      this.bulb.material.color.set(slot >= 7 ? g.gun.color : 0xffb755)
      this.light.position.copy(model.tip)
      this.light.position.y += 0.12
      this.light.color.copy(this.bulb.material.color)
    }
    this.cam.aspect = aspect
    this.cam.fov = aspect > 1.33 ? 59 : Math.min(82, 59 * Math.pow(1.33 / aspect, 0.52))
    this.cam.updateProjectionMatrix()
    this.holder.visible = !g.melee && !g.fighting
    this.tools(g, aspect, motion)
    const reload = Math.sin((Math.PI * g.reloadLeft) / g.reloadTime) * (g.gun.pump ? 0.35 : 1)
    const cycle = clamp(1 - (g.cooldown * g.rate) / g.gun.interval, 0, 1)
    const pump = g.gun.pump ? Math.sin(Math.PI * clamp((cycle - 0.18) / 0.62, 0, 1)) : 0
    this.gloves[0].support.position.z = pump * 0.113
    if (g.gun.pump) model.spinner.position.z = pump * 0.113
    if (g.gun.id === 'magnum')
      model.spinner.rotation.z = ((g.gun.capacity - g.ammo.rounds - 1 + Math.min(1, cycle * 3)) * TAU) / 6
    const high = ['nova', 'gale', 'needle', 'rocket', 'swarm', 'void'].includes(g.gun.id)
    const swap = clamp(g.swapLeft / 0.255, 0, 1)
    const talking = g.world?.here.neighbours.speech && a < 0.02 && !g.flash && g.cooldown <= 0
    this.lowered = approach(this.lowered, talking ? 1 : 0, talking ? 10 : 27, dt)
    const bob = motion ? p.move * (1 - a * 0.8) * (0.61 + 0.47 * p.run) : 0
    const kick = p.kick * (motion ? 0.97 : 0.22)
    const trip = motion && g.trip ? g.trip.elapsed / g.trip.duration : 0
    const travel = Math.sin(Math.PI * trip) * (1 - a)
    const climb = g.trip?.action !== 'jump' ? travel : 0
    const x =
      mix(Math.min(0.222, Math.max(0.122, aspect * 0.158)), 0, a) +
      Math.cos(p.bob - 0.21) * (0.012 + 0.017 * p.run) * bob -
      0.12 * reload +
      0.024 * climb * Math.sin(trip * Math.PI * 9)
    const y =
      mix(compact ? -0.187 : high ? -0.27 : -0.23, -model.top - 0.018, a) +
      Math.cos(p.bob * 2 - 0.63) * (0.009 + 0.009 * p.run) * bob -
      0.106 * reload -
      0.278 * swap -
      0.046 * p.run -
      0.081 * this.lowered -
      0.04 * travel -
      0.107 * climb
    const z = mix(compact ? -0.422 : high ? -0.581 : -0.52, -0.509, a) + 0.071 * kick + 0.048 * reload
    this.holder.position.set(x, y, z)
    this.holder.rotation.set(
      0.055 * (1 - a) +
        kick * 0.109 +
        reload * 0.67 -
        swap * 0.64 -
        0.12 * p.run -
        0.31 * this.lowered -
        pump * 0.092,
      0.166 * (1 - a) * Math.min(1, aspect) - reload * 0.39 + Math.cos(p.bob) * 0.017 * bob + p.run * 0.19,
      -0.055 * (1 - a) +
        reload * 0.74 -
        0.15 * p.run -
        0.059 * bob * Math.sin(p.bob) * p.run -
        0.05 * swap -
        0.16 * travel -
        0.17 * climb,
      'YXZ',
    )
    this.spin += dt * (3 + g.spin * 40)
    if (g.gun.id === 'gale' || g.gun.id === 'void') model.spinner.rotation.z = this.spin
    if (g.gun.id === 'razor') model.spinner.rotation.y = this.spin
    this.light.intensity = g.flash * 14
    this.bulb.visible = g.flash > 0.012
    this.bulb.material.opacity = g.flash * 20
    this.bulb.scale.setScalar(0.26 + g.gun.recoil * 0.27)
    this.holder.updateMatrixWorld(true)
    this.tip.copy(model.tip).applyMatrix4(this.holder.matrixWorld).project(this.cam)
    this.scene.visible = !(g.gun.id === 'needle' && a > 0.83)
  }
  muzzle(camera: T.PerspectiveCamera) {
    return new T.Vector3(clamp(this.tip.x, -0.88, 0.88), clamp(this.tip.y, -0.88, 0.88), 0.12)
      .unproject(camera)
      .sub(camera.position)
      .normalize()
      .multiplyScalar(0.86)
      .add(camera.position)
  }
  render(renderer: T.WebGLRenderer) {
    if (!this.scene.visible) return
    renderer.clearDepth()
    renderer.render(this.scene, this.cam)
  }
}
