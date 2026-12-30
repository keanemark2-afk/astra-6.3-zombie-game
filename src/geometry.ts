import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { TAU } from './math'
export type Color = string | number | T.Color
export type XYZ = [number, number, number]
export type Ring = [y: number, rx: number, rz: number, x?: number, z?: number]
const v = (a: XYZ) => new T.Vector3(...a)
const unitBox = new T.BoxGeometry(1, 1, 1)
const cornerBox = mergeVertices(unitBox.clone().deleteAttribute('uv').deleteAttribute('normal'))
// Shapes only copies positions. An indexed sphere keeps 42 shared points
// instead of 240 triangle corners for every elbow, ear, lamp and pebble.
const sphere = (detail: number) =>
  mergeVertices(new T.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal'))
const ball = sphere(1)
const gem = sphere(0)
const cylinders = new Map<number, T.BufferGeometry>()
const flatCylinders = new Map<number, T.BufferGeometry>()
const up = new T.Vector3(0, 1, 0)
const identity = new T.Matrix4()
export const shade = (c: Color, k: number) => new T.Color(c).multiplyScalar(k)

// Build many separate pieces in local coordinates, then submit one vertex-coloured mesh.
export class Shapes {
  constructor(private readonly smoothFaces = false) {}
  private flat = false
  // Static town materials use triangle derivatives for flat normals or
  // are unlit. Keep just eight corners per block and one rim per tube.
  // Smooth, skinned and deformable objects retain separate face vertices.
  static scenery() {
    const batch = new Shapes()
    batch.flat = true
    return batch
  }
  private pos: number[] = []
  private rgb: number[] = []
  private indices: number[] = []
  private base = identity
  get size() {
    return this.indices.length
  }
  get vertices() {
    return this.pos.length / 3
  }
  at(x: number, y: number, z: number, yaw: number, fn: () => void, rx = 0, rz = 0, scale: XYZ = [1, 1, 1]) {
    const save = this.base
    const q = new T.Quaternion().setFromEuler(new T.Euler(rx, yaw, rz, 'YXZ'))
    this.base = new T.Matrix4().compose(new T.Vector3(x, y, z), q, v(scale)).premultiply(save)
    fn()
    this.base = save
  }
  private point(a: T.Vector3, c: T.Color) {
    a.applyMatrix4(this.base)
    this.pos.push(a.x, a.y, a.z)
    this.rgb.push(c.r, c.g, c.b)
  }
  private solid(geo: T.BufferGeometry, color: Color, p: T.Vector3, scale: T.Vector3, q?: T.Quaternion) {
    const n = this.pos.length / 3
    const a = geo.attributes.position,
      i = geo.index
    const tmp = new T.Vector3(),
      c = new T.Color(color)
    for (let j = 0; j < a.count; j++) {
      tmp.fromBufferAttribute(a, j).multiply(scale)
      if (q) tmp.applyQuaternion(q)
      this.point(tmp.add(p), c)
    }
    if (i) for (let k = 0; k < i.count; k++) this.indices.push(n + i.getX(k))
    else for (let j = 0; j < a.count; j++) this.indices.push(n + j)
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: Color, rx = 0, ry = 0, rz = 0) {
    this.solid(
      this.flat ? cornerBox : unitBox,
      c,
      new T.Vector3(x, y, z),
      new T.Vector3(w, h, d),
      rx || ry || rz ? new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')) : undefined,
    )
  }
  oval(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: Color,
    rough = false,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    this.solid(
      rough ? gem : ball,
      c,
      new T.Vector3(x, y, z),
      new T.Vector3(w, h, d),
      rx || ry || rz ? new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')) : undefined,
    )
  }
  rod(from: XYZ, to: XYZ, r: number, c: Color, r2 = r, sides = 8) {
    const a = v(from),
      b = v(to)
    const length = b.distanceTo(a),
      q = new T.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize())
    const k = r2 / r,
      idx = sides * 10000 + Math.round(k * 1000)
    const pool = this.flat ? flatCylinders : cylinders
    if (!pool.has(idx)) {
      const tube = new T.CylinderGeometry(k, 1, 1, sides).deleteAttribute('uv')
      if (this.flat) tube.deleteAttribute('normal')
      pool.set(idx, mergeVertices(tube))
    }
    this.solid(pool.get(idx)!, c, a.lerp(b, 0.5), new T.Vector3(r, length, r), q)
  }
  face(points: XYZ[], color: Color, both = true) {
    const n = this.pos.length / 3,
      c = new T.Color(color)
    for (const p of points) this.point(v(p), c)
    for (let j = 1; j < points.length - 1; j++) {
      this.indices.push(n, n + j, n + j + 1)
      if (both && !this.smoothFaces) this.indices.push(n, n + j + 1, n + j)
    }
    // Opposing triangles cancel shared vertex normals on smooth materials.
    if (both && this.smoothFaces) {
      const back = this.vertices
      for (const p of points) this.point(v(p), c)
      for (let j = 1; j < points.length - 1; j++) this.indices.push(back, back + j + 1, back + j)
    }
  }
  // Shared vertices allow organic surfaces to carry smooth normals while
  // hard edges on boxes, trim and other assembled parts stay sharp.
  surface(points: XYZ[], triangles: number[], color: Color) {
    const n = this.vertices,
      c = new T.Color(color)
    for (const p of points) this.point(v(p), c)
    for (const i of triangles) this.indices.push(n + i)
  }
  round(rings: Ring[], color: Color, sides = 12) {
    const points: XYZ[] = [],
      triangles: number[] = []
    for (const [y, rx, rz, x = 0, z = 0] of rings) {
      const n = points.length
      for (let i = 0; i < sides; i++) {
        const a = (i * TAU) / sides
        points.push([x + Math.sin(a) * rx, y, z + Math.cos(a) * rz])
        if (!n) continue
        const j = (i + 1) % sides
        triangles.push(n - sides + i, n - sides + j, n + j, n - sides + i, n + j, n + i)
      }
    }
    this.surface(points, triangles, color)
    this.face(points.slice(0, sides).reverse(), color, false)
    this.face(points.slice(-sides), color, false)
  }
  form(rings: Ring[], color: Color, sides = 8, offset = Math.PI / sides) {
    const pts = rings.map(([y, rx, rz, x = 0, z = 0]) =>
      Array.from({ length: sides }, (_, i): XYZ => {
        const a = offset + (i * TAU) / sides
        return [x + Math.sin(a) * rx, y, z + Math.cos(a) * rz]
      }),
    )
    for (let l = 1; l < pts.length; l++) {
      const a = pts[l - 1],
        b = pts[l]
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides
        this.face([a[i], a[j], b[j], b[i]], color, false)
      }
    }
    this.face(pts[0].reverse(), color, false)
    this.face(pts.at(-1)!, color, false)
  }
  // Extrude a bevelled octagonal profile along local Z.
  shell(x: number, y: number, z: number, w: number, h: number, d: number, b: number, c: Color) {
    const s = w * 0.5,
      t = h * 0.5,
      r = Math.min(b, s, t)
    const profile = [
      [-s, -t + r],
      [-s + r, -t],
      [s - r, -t],
      [s, -t + r],
      [s, t - r],
      [s - r, t],
      [-s + r, t],
      [-s, t - r],
    ]
    const layer = (o: number) => profile.map(([u, v]): XYZ => [x + u, y + v, z + o])
    const back = layer(-d * 0.5),
      front = layer(d * 0.5)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      this.face([back[i], back[j], front[j], front[i]], c, false)
    }
    this.face(front, c, false)
    this.face(back.reverse(), c, false)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
  mesh(parent: T.Object3D, material: T.Material = matte, cast = true, receive = true) {
    const m = new T.Mesh(this.geometry(), material)
    m.castShadow = cast
    m.receiveShadow = receive
    parent.add(m)
    return m
  }
}
export const matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true })
export const metal = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.46,
  metalness: 0.28,
  flatShading: true,
})
export const neon = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
export const paint = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  // These are drawn once, then read back for texture upload. Ask for CPU
  // backing so every sign doesn't also keep a separate GPU canvas alive.
  draw(canvas.getContext('2d', { willReadFrequently: true })!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
let bloom: T.CanvasTexture, shadow: T.CanvasTexture
export function spot(dark = false) {
  const make = (dark: boolean) =>
    paint(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      for (const [t, a] of dark
        ? [
            [0, 1],
            [0.5, 0.8],
            [0.76, 0.42],
            [1, 0],
          ]
        : [
            [0, 1],
            [0.13, 0.7],
            [0.28, 0.36],
            [0.56, 0.105],
            [1, 0],
          ]) {
        g.addColorStop(t, 'rgba(255,255,255,' + a + ')')
      }
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    })
  return dark ? (shadow ??= make(true)) : (bloom ??= make(false))
}
export function glow(parent: T.Object3D, p: XYZ, color: Color, size: number, opacity = 0.5, h = size) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      color,
      map: spot(),
      transparent: true,
      opacity,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  )
  sprite.scale.set(size, h, 1)
  sprite.position.set(...p)
  parent.add(sprite)
  return sprite
}
export function panel(
  parent: T.Object3D,
  tex: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rotation = 0,
  alpha = false,
) {
  const plane = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: tex, transparent: alpha, alphaTest: alpha ? 0.04 : 0, depthWrite: !alpha }),
  )
  plane.position.set(x, y, z)
  plane.rotation.y = rotation
  parent.add(plane)
  return plane
}

// Reusable fine scuffs and grit, projected in model space to avoid UV seams.
let grime: T.CanvasTexture
export function weather(surface: T.MeshStandardMaterial, frequency = 1, wear = 0.21) {
  surface.onBeforeCompile = (shader) => {
    if (!grime) {
      let seed = 1574
      const r = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
      grime = paint(512, 512, (c) => {
        c.fillStyle = '#949494'
        c.fillRect(0, 0, 512, 512)
        const img = c.getImageData(0, 0, 512, 512)
        for (let i = 0; i < img.data.length; i += 4) {
          const k = r()
          img.data[i] =
            img.data[i + 1] =
            img.data[i + 2] =
              112 + r() * 68 + (k < 0.013 ? -86 : k > 0.988 ? 91 : 0)
        }
        c.putImageData(img, 0, 0)
        for (let i = 0; i < 324; i++) {
          const x = r() * 512,
            y = r() * 512,
            l = r() ** 5 * 38 + 1
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x + l, y + r() * 3 - 1.5)
          c.strokeStyle = i % 2 ? '#ffffff82' : '#09090689'
          c.lineWidth = 0.3 + r() * 0.9
          c.stroke()
        }
        for (let j = 0; j < 46; j++) {
          const x = r() * 512,
            y = r() * 512
          for (let k = 0; k < 45; k++) {
            c.fillStyle = k % 4 ? '#211a1b68' : '#f8ede7b0'
            c.fillRect(x + (r() - 0.5) * 31, y + (r() - 0.5) * 24, r() * 2.64, r() * 2.2)
          }
        }
      })
      grime.wrapS = grime.wrapT = T.RepeatWrapping
      grime.colorSpace = T.NoColorSpace
    }
    Object.assign(shader.uniforms, {
      weatherMap: { value: grime },
      detailRate: { value: frequency },
      scuffs: { value: wear },
    })
    shader.vertexShader =
      'varying vec3 objPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nobjPos=position;')
    shader.fragmentShader =
      'uniform sampler2D weatherMap; uniform float detailRate; uniform float scuffs; varying vec3 objPos;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec2 st=(objPos.xz+vec2(.32,.93)*objPos.y)*detailRate;
      float surface=texture2D(weatherMap,st).r-.573;
      float fleck=texture2D(weatherMap,st*.265+vec2(.73)).r-.573;
      diffuseColor.rgb*=1.+(surface*3.+fleck*1.91)*scuffs;
      diffuseColor.rgb+=vec3(.64,.58,.46)*smoothstep(.154,.34,surface)*scuffs;
      `,
      )
  }
}
