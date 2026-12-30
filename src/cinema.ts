import { SOUTH } from './district'
import * as T from 'three'
import movie from '../art/cicada.png'
import { Shapes, paint, panel, glow, neon, matte, shade, type XYZ } from './geometry'
import { TAU, rng } from './math'
import { WEST } from './west'

const magenta = 0xff1460,
  ice = 0x44ffec,
  amber = 0xffc566,
  iron = 0x1d1d2f
function neonSign(text: string, accent: string = '#ff1377', width = 1024) {
  return paint(width, 236, (c) => {
    c.font = 'italic 900 187px "Barlow Condensed",sans-serif'
    c.textAlign = 'center'
    c.lineJoin = 'round'
    c.lineWidth = 12
    c.strokeStyle = accent
    c.shadowColor = accent
    c.shadowBlur = 26
    for (let j = 0; j < 3; j++) c.strokeText(text, width / 2, 187, width - 82)
    c.lineWidth = 3
    c.strokeStyle = '#fff7c5'
    c.strokeText(text, width / 2, 187, width - 82)
  })
}
function star(s: Shapes, x: number, y: number, z: number, radius: number) {
  const point = (i: number): XYZ => [
    x + radius * (i % 2 ? 0.43 : 1) * Math.sin((i * TAU) / 10),
    y + radius * (i % 2 ? 0.43 : 1) * Math.cos((i * TAU) / 10),
    z,
  ]
  for (let i = 0; i < 10; i++) {
    s.rod(point(i), point(i + 1), 0.073, magenta, 0.073, 6)
    const a = point(i),
      b = point(i + 1)
    a[2] += 0.071
    b[2] += 0.071
    s.rod(a, b, 0.027, 0xffedd6, 0.027, 5)
  }
}
export function ticketBooth(group: T.Group, s: Shapes, t: Shapes) {
  for (const k of [-1, 1]) {
    s.box(k * 2.03, 1.5, 0, 0.2, 3, 4.14, iron)
    for (const end of [-1, 1]) {
      s.box(k * 1.64, 1.5, end * 1.97, 0.98, 3, 0.2, 0xd94431)
      t.box(k * 1.15, 1.5, end * 2.06, 0.074, 3, 0.12, amber)
    }
    t.box(k * 1.91, 1.8, 0, 0.05, 1.23, 2, 0x277590)
    for (let j = 0; j < 4; j++) t.box(k * 1.875, 1.49 + j * 0.19, 0, 0.04, 0.066, 1.48, amber)
  }
  s.shell(0, 3.3, 0, 4.62, 0.51, 4.52, 0.087, 0x812431)
  t.box(0, 3, 0, 1, 0.08, 1, amber)
  t.box(0, 3.46, 0, 4.69, 0.065, 4.59, magenta)
  t.box(0, 3.22, 0, 4.69, 0.074, 4.59, amber)
  const sign = neonSign('TICKETS', '#ff8a19', 680)
  for (let j = 0; j < 4; j++) {
    const a = (TAU * j) / 4
    s.at(0, 0, 0, a, () => {
      if (j % 2) {
        for (let i = -4; i <= 4; i++) s.box(0.45 * i, 0.58, 2.08, 0.198, 1.1, 0.044, 0xeacf9f)
        for (let i = -1; i <= 1; i++) s.box(2.071 * i, 2.16, 2, 0.107, 1.877, 0.201, 0xac7967)
        s.box(0, 1.76, 2.068, 4.03, 0.112, 0.098, 0x6b4951)
        for (const x of [-1, 1])
          for (const k of [-1, 1])
            s.box(x, 1.98 + k * 0.32, 2.137, 2.14, 0.207, 0.061, 0x91614c, 0, 0, k * 0.38)
      }
      s.box(0, 2.78, 2.129, 2.8, 0.722, 0.053, iron)
    })
    panel(group, sign, Math.sin(a) * 2.17, 2.78, Math.cos(a) * 2.17, 2.74, 0.766, a, true)
  }
}
function movieScreen(scene: T.Scene, s: Shapes, t: Shapes) {
  const y = 8.37,
    z = -19.42
  s.box(0, y, z - 0.265, 23.69, 11.58, 0.5, iron)
  s.box(0, y, z + 0.047, 23.13, 10.96, 0.074, 0x45203a)
  for (const sign of [-1, 1]) {
    s.box(sign * 11.93, y, z, 0.352, 11.91, 0.661, 0x344053)
    t.box(sign * 11.936, y, z + 0.357, 0.093, 11.73, 0.085, magenta)
    t.box(0, y + sign * 5.87, z, 24.2, 0.092, 0.39, 0xef2060)
    for (let i = 0; i < 20; i++) t.oval(sign * 12.26, 3 + i * 0.557, z, 0.069, 0.069, 0.069, amber, true)
    star(t, sign * 9.1, 15.37, z, 1.057)
    glow(scene, [sign * 9.1, 15.34, z + 0.43], magenta, 3.85, 0.67)
  }
  const frame = new T.TextureLoader().load(movie)
  frame.colorSpace = T.SRGBColorSpace
  frame.anisotropy = 4
  const screen = new T.Mesh(
    new T.PlaneGeometry(22.53, 10.51),
    new T.ShaderMaterial({
      uniforms: { poster: { value: frame }, elapsed: { value: 0 } },
      vertexShader: `varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
      uniform float elapsed; uniform sampler2D poster;
      varying vec2 st;
      float dice(float a){return fract(sin(a*123.71)*8139.1);}
      void main(){
        float f=floor(elapsed*19.);
        vec3 ink=texture2D(poster,st).rgb;
        float bleed=1.-.46*length(st-.5);
        float dirt=step(.98,dice(f+floor(st.x*210.)))*.037;
        float scratch=(1.-smoothstep(.0003,.0013,abs(st.x-dice(f))))*.244;
        vec3 col=(ink*vec3(.85,.948,1.06)+vec3(.026,.029,.065)+scratch+dirt)*bleed*(.8+.149*dice(f));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  screen.position.set(0, y, z + 0.096)
  scene.add(screen)
  s.box(0, 15.26, z, 15.95, 2.58, 0.518, 0x190f21)
  t.box(0, 16.57, z + 0.276, 15.96, 0.084, 0.12, magenta)
  panel(scene, neonSign('DRIVE-IN'), 0, 15.41, z + 0.291, 15.15, 3.08, 0, true)
  glow(scene, [0, 15.61, z + 0.394], 0xff175a, 18.13, 0.33, 6.7)
  glow(scene, [0, 8.1, z + 0.315], 0x94baff, 28, 0.125, 18)
  for (const x of [-10, -5, 0, 5, 10]) {
    s.box(x, 1.5, z, 0.31, 3.6, 0.46, iron)
    for (const sign of [-1, 1]) s.rod([x, 0.27, z], [x + sign * 2.32, 2.96, z], 0.102, 0x27333b)
  }
  return (time: number) => {
    screen.material.uniforms.elapsed.value = time
  }
}
function carnival(scene: T.Scene, s: Shapes) {
  const ride = new T.Group()
  ride.position.set(-40, 13, -28)
  ride.rotation.y = 1
  scene.add(ride)
  const wheel = Shapes.scenery(),
    lights = Shapes.scenery()
  const pt = (a: number, r: number, z = 0): XYZ => [r * Math.sin(a), r * Math.cos(a), z]
  const count = 24
  for (let k = 0; k < count; k++) {
    const a = (TAU * k) / count,
      b = (TAU * (k + 1)) / count
    for (const z of [-0.83, 0.83]) {
      for (const d of [10.4, 9.7]) wheel.rod(pt(a, d, z), pt(b, d, z), 0.115, iron)
      lights.rod(pt(a, 10.42, z), pt(b, 10.42, z), 0.045, k % 2 ? 0xe52e4d : 0xffbf42)
      wheel.rod(pt(a, 1.65, z), pt(a, 10.4, z), 0.072, iron)
      if (k % 3 === 0) lights.rod(pt(a, 2, z + 0.07), pt(a, 10.24, z + 0.07), 0.084, 0xf02d74)
      for (let i = 0; i < 4; i++)
        lights.oval(...pt(a + ((b - a) * i) / 4, 9.72, z + 0.107), 0.075, 0.075, 0.075, 0xffdb58, true)
    }
    if (k % 2 === 0) {
      wheel.rod(pt(a, 10.4, -1.087), pt(a, 10.4, 1.087), 0.14, 0x371c2b)
      wheel.oval(...pt(a, 10.38), 0.85, 0.87, 1.63, 0x812332)
    }
  }
  lights.rod([0, 0, -1], [0, 0, 1], 1.65, 0x812033)
  star(lights, 0, 0, 1.04, 1.62)
  wheel.mesh(ride, matte, false, false)
  lights.mesh(ride, neon, false, false)
  for (const k of [-1, 1]) s.rod([-40, 13, -28], [-40 + 3.98 * k, 0, -28 - 6.45 * k], 0.395, iron)
  return ride
}
function fence(s: Shapes, t: Shapes, x: number, z: number, yaw: number, length: number, r: () => number) {
  s.at(x, 0, z, yaw, () => {
    s.box(0, 0.463, 0, length, 0.96, 0.36, 0x443641)
    for (let i = 0; i < length / 0.51; i++) {
      const h = 1.3 + r() * 0.846
      s.box(-length * 0.5 + i * 0.51, 1 + h * 0.5, 0, 0.483, h, 0.095, shade(0x41525c, 0.48 + r() * 0.83))
    }
    for (let i = 0; i <= length; i += 3.8) s.box(i - length * 0.5, 1.47, 0.126, 0.146, 3.33, 0.201, iron)
    for (const h of [1.263, 2.467]) s.box(0, h, 0.152, length, 0.098, 0.134, iron)
  })
  const n = Math.round(length / 8)
  t.at(x, 0, z, yaw, () => {
    for (let i = 0; i < n; i++) {
      const xx = -length * 0.5 + (length * i) / n,
        step = length / n
      const p = (j: number): XYZ => [xx + (step * j) / 12, 5.842 - 1.24 * Math.sin((j * Math.PI) / 12), 0]
      for (let j = 0; j < 12; j++) {
        t.rod(p(j), p(j + 1), 0.024, iron, 0.024, 4)
        const [a, b, c] = p(j)
        t.oval(a, b - 0.075, c, 0.081, 0.134, 0.081, j % 3 ? amber : magenta, true)
      }
    }
  })
  s.at(x, 0, z, yaw, () => {
    for (let i = 0; i <= n; i++)
      s.rod([-length * 0.5 + (i * length) / n, 0, 0], [-length * 0.5 + (i * length) / n, 6.057, 0], 0.072, iron)
  })
}
function service(scene: T.Scene, s: Shapes, t: Shapes, side: number) {
  const a = -side * Math.PI * 0.5,
    x = side < 0 ? WEST.edge - 0.6 : 23.6,
    z = side < 0 ? -4.2 : 1.3
  const w = side > 0 ? 11.84 : 8.4
  s.at(x, 0, z, a, () => {
    s.box(0, 2, -1.58, w, 4, 3.12, 0x155563)
    s.box(0, 1.994, 0.057, w - 0.74, 2.04, 0.153, iron)
    for (let i = 0; i < 4; i++) {
      const u = ((i - 1.5) * (w - 0.66)) / 4
      s.box(u, 1.88, 0.148, 0.083, 2.16, 0.133, 0xb8395c)
      for (let j = 0; j < 2; j++)
        s.box(u, 1.37 + j * 0.347, 0.205, w * 0.212, 0.213, 0.126, 0x835650, 0, 0, rng(i + j * 33)() - 0.39)
    }
    s.box(0, 0.93, 0.278, w - 0.34, 0.141, 0.713, 0xf1c384)
    s.box(0, 3.4, 0.46, w + 0.532, 0.562, 1.508, 0x962e51)
    s.box(0, 4.579, 0, w - 0.74, 1.72, 0.76, 0x1d2131)
  })
  t.at(x, 0, z, a, () => {
    t.box(0, 3.6, 1.223, w + 0.517, 0.076, 0.047, magenta)
    t.box(0, 3.21, 1.223, w + 0.517, 0.052, 0.047, ice)
    t.box(0, 0.877, 0.638, w - 0.34, 0.06, 0.061, ice)
    for (let i = 0; i < 48; i++) t.oval(-w * 0.5 + (w * i) / 47, 3.392, 1.268, 0.047, 0.047, 0.049, amber, true)
  })
  panel(
    scene,
    neonSign(side > 0 ? 'POPCORN' : 'SNACKS', side > 0 ? '#ff1160' : '#00cdd9'),
    x - side * 0.48,
    4.59,
    z,
    w - 0.81,
    1.92,
    a,
    true,
  )
  glow(scene, [x - side * 1.44, 3.27, z], side > 0 ? magenta : ice, 10, 0.35, 3.12)
}
export function driveIn(scene: T.Scene) {
  const s = Shapes.scenery(),
    t = Shapes.scenery(),
    rand = rng(3226)
  const film = movieScreen(scene, s, t)
  const ride = carnival(scene, s)
  fence(s, t, 0, SOUTH + 0.4, Math.PI, 47, rand)
  for (const side of [-1, 1]) {
    fence(s, t, 17.61 * side, -19.56, 0, 11.7, rand)
    for (const end of side < 0 ? [-1] : [-1, 1])
      fence(s, t, side < 0 ? WEST.edge - 0.46 : 23.46, 12.17 * end, -side * Math.PI * 0.5, 14.6, rand)
    service(scene, s, t, side)
  }
  s.box(0, 4.84, 21.73, 10.31, 3.68, 5, 0x3a2839)
  for (const k of [-1, 1]) {
    s.box(k * 5.055, 1.5, 21.73, 0.2, 3, 5, iron)
    for (const end of [-1, 1]) {
      s.box(k * 3.1525, 1.5, 21.73 + end * 2.4, 4.005, 3, 0.2, 0x713657)
      t.box(k * 1.15, 1.5, 21.73 + end * 2.5, 0.077, 3, 0.08, magenta)
    }
    s.box(k * 4.375, 0.56, 21.73, 1.18, 1.12, 4.48, iron)
    for (let j = -1; j <= 1; j++) {
      const z = 21.73 + 1.38 * j
      s.rod([k * 4.375, 1.12, z], [k * 4.375, 1.55, z], 0.55, 0x85979f, 0.55, 18)
      for (let i = 0; i < 6; i++)
        s.rod(
          [k * 4.375 + 0.32 * Math.sin((i * TAU) / 6), 1.54, z + 0.32 * Math.cos((i * TAU) / 6)],
          [k * 4.375 + 0.32 * Math.sin((i * TAU) / 6), 1.57, z + 0.32 * Math.cos((i * TAU) / 6)],
          0.11,
          iron,
        )
    }
    t.box(k * 2, 2.96, 21.73, 0.32, 0.06, 3.9, ice)
  }
  s.box(0, 6.51, 21.73, 10.88, 0.411, 5.8, 0x162131)
  t.box(0, 6.71, 21.73, 10.92, 0.157, 5.84, magenta)
  s.box(0, 4.97, 19.06, 8.26, 1.65, 0.51, iron)
  for (const x of [-2.55, 2.55]) t.box(x, 4.94, 18.788, 1.676, 1.028, 0.067, amber)
  t.box(0, 4.94, 18.68, 0.669, 0.659, 0.23, 0xc0eaff)
  panel(scene, neonSign('MIDNIGHT', '#11faf0'), 0, 7.8, 20, 10, 2.04, Math.PI, true)
  glow(scene, [0, 4.94, 18.34], 0x84cfff, 6.87, 1)
  const m = new T.Mesh(
    new T.CylinderGeometry(0.168, 7.21, 39, 20, 1, true),
    new T.MeshBasicMaterial({
      color: 0x99bdfb,
      opacity: 0.056,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    }),
  )
  m.rotation.x = Math.PI * 0.532
  m.position.set(0, 6.88, 0.02)
  scene.add(m)
  for (let i = 0; i < 10; i++) {
    const group = i % 2 ? -1 : 1,
      x = group * (group < 0 ? -WEST.edge + 5 + rand() * 12 : 26 + rand() * 12),
      z = rand() * 45 - 23
    if (group < 0 && z > -4) continue
    s.box(x, 1.72, z, 4.28, 3.44, 6.52, 0x23233a)
    t.box(x, 3.36, z, 4.36, 0.142, 6.59, i % 3 ? 0xbc2b74 : 0xff7c31)
  }
  s.mesh(scene, matte, true, true)
  t.mesh(scene, neon, false, false)
  return (time: number) => {
    film(time)
    ride.rotation.z = time * 0.053
  }
}
