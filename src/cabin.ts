import * as T from 'three'
import { bodyColor } from './collection'
import type { Car } from './driving'
import { matte, metal, neon, paint, panel, Shapes } from './geometry'
import { TAU } from './math'

const trim = 0x192231,
  leather = 0x171d28,
  chrome = 0x97a6af
function gauge(rpm: boolean, maximum = 240) {
  return paint(384, 384, (c) => {
    c.translate(192, 192)
    c.fillStyle = '#09121d'
    c.beginPath()
    c.arc(0, 0, 190, 0, TAU)
    c.fill()
    c.lineWidth = 7
    c.strokeStyle = '#92ffef'
    c.beginPath()
    c.arc(0, 0, 179, Math.PI * 0.75, Math.PI * 2.25)
    c.stroke()
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let i = 0; i <= 40; i++) {
      const a = -2.356 + (i * 4.712) / 40
      c.fillStyle = i >= 34 ? '#ff502f' : '#fff5d9'
      c.save()
      c.rotate(a)
      c.fillRect(-3, -170, 6, i % 5 === 0 ? 25 : 10)
      c.restore()
      c.font = '900 36px "Barlow Condensed",sans-serif'
      if (!(i % 5)) c.fillText(String(i * (rpm ? 0.2 : maximum / 40)), Math.sin(a) * 120, -Math.cos(a) * 120)
    }
    c.fillStyle = '#8affe6'
    c.font = 'bold 27px "IBM Plex Mono",monospace'
    c.fillText(rpm ? 'RPM ×1K' : 'KM/H', 0, 58)
  })
}
// Sample the road behind the bumper. The reversed UVs put overtaking cars
// on the same side of the mirror as the side on which they will pass.
class Mirror {
  private target = new T.WebGLRenderTarget(448, 112)
  private camera = new T.PerspectiveCamera(27, 4, 0.1, 125)
  private mount = new T.Group()
  private last = -1
  private vehicle?: Car
  constructor(scene: T.Scene) {
    const back = new Shapes()
    back.box(0, 0.129, -0.042, 0.037, 0.21, 0.037, 0x10141a)
    back.shell(0, 0, -0.022, 0.439, 0.126, 0.04, 0.018, 0x0e1219)
    back.shell(0, 0, -0.004, 0.414, 0.108, 0.008, 0.004, 0x414b54)
    back.box(0.156, -0.057, 0.002, 0.012, 0.003, 0.003, 0x5ce6bd)
    back.mesh(this.mount, matte, false, false)
    const glass = panel(this.mount, this.target.texture, 0, 0, 0.002, 0.401, 0.1)
    const uv = glass.geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
    this.target.texture.minFilter = T.LinearFilter
    scene.add(this.mount)
  }
  draw(renderer: T.WebGLRenderer, scene: T.Scene, car: Car, aspect: number, now: number, quality: number) {
    // Leave room for touch controls and preserve the lightweight graphics setting.
    this.mount.visible = quality > 0 && aspect >= 1.49 && innerWidth >= 900
    if (!this.mount.visible) return
    const width = Math.min(0.47, aspect * 0.19)
    this.mount.scale.setScalar(width / 0.401)
    this.mount.position.set(aspect * 0.249, 0.401, -0.83)
    if (this.vehicle === car && now >= this.last && now - this.last < 1 / (quality === 2 ? 30 : 20) - 0.001)
      return
    this.last = now
    this.vehicle = car
    const p = car.point(0, car.l + 0.125),
      rear = this.camera
    rear.position.set(p.x, car.air + Math.min(2, car.h + 0.22), p.z)
    rear.rotation.set(-0.084, car.yaw + Math.PI, 0, 'YXZ')
    const target = renderer.getRenderTarget()
    renderer.setRenderTarget(this.target)
    renderer.clear()
    renderer.render(scene, rear)
    renderer.setRenderTarget(target)
  }
}

// A near-field instrument pass keeps the dash at a consistent size as the
// exterior lens widens. Both needles are driven by the simulation.
export class Cabin {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(62, 1, 0.015, 4)
  private wheel = new T.Group()
  private cluster = new T.Group()
  private needles: T.Group[] = []
  private accent = neon.clone()
  private mirror = new Mirror(this.scene)
  private dial = 240
  private speedGauge!: T.MeshBasicMaterial
  private gears = new Map<number, T.Texture>()
  private gear: T.MeshBasicMaterial
  private lights = new T.InstancedMesh(new T.BoxGeometry(0.019, 0.008, 0.004), new T.MeshBasicMaterial(), 11)
  private color = new T.Color()
  constructor() {
    const s = new Shapes(),
      led = new Shapes()
    const scene = this.scene
    scene.add(new T.HemisphereLight(0xffede4, 0x5a6897, 1.47), this.cluster)
    const light = new T.DirectionalLight(0xffb68a, 2.22)
    light.position.set(-3, 4, -1)
    scene.add(light)
    s.shell(0, -0.46, -0.96, 4, 0.38, 0.33, 0.035, trim)
    s.shell(0, -0.53, -0.75, 4, 0.44, 0.22, 0.05, leather)
    s.shell(0, -0.273, -0.94, 0.55, 0.22, 0.28, 0.06, leather)
    s.shell(0, -0.266, -0.818, 0.504, 0.19, 0.046, 0.043, trim)
    for (const side of [-1, 1]) {
      s.box(side * 0.92, -0.323, -0.772, 1.27, 0.048, 0.041, chrome)
      led.box(side * 0.92, -0.31, -0.741, 1.27, 0.007, 0.003, 0xffffff)
      for (let i = 0; i < 5; i++) s.box(0.44 * side, -0.306 + i * 0.011, -0.779, 0.19, 0.006, 0.033, 0x090e14)
      s.shell(0.39 * side, -0.452, -0.64, 0.29, 0.154, 0.044, 0.02, trim)
      for (let i = 0; i < 5; i++) {
        s.box((0.291 + i * 0.046) * side, -0.398, -0.599, 0.034, 0.026, 0.046, leather)
        led.box((0.291 + i * 0.046) * side, -0.397, -0.574, 0.021, 0.005, 0.002, 0xffffff)
      }
      const x = side * 0.094
      s.rod([x, -0.244, -0.822], [x, -0.244, -0.782], 0.08, chrome, 0.08, 36)
      const texture = gauge(side < 0)
      const face = panel(this.cluster, texture, x, -0.244, -0.779, 0.151, 0.151, 0, true)
      if (side > 0) {
        this.speedGauge = face.material
      }
      const hand = new T.Group()
      hand.position.set(x, -0.244, -0.77)
      const dial = new Shapes()
      dial.box(0, 0.027, 0, 0.004, 0.077, 0.002, 0xff4723)
      dial.rod([0, 0, 0], [0, 0, 0.004], 0.01, 0xffaa49)
      dial.mesh(hand, neon, false, false)
      this.cluster.add(hand)
      this.needles.push(hand)
    }
    for (let value = -1; value <= 6; value++) {
      this.gears.set(
        value,
        paint(88, 144, (c) => {
          c.fillStyle = '#08131d'
          c.fillRect(0, 0, 88, 144)
          c.font = '900 121px "Barlow Condensed",sans-serif'
          c.fillStyle = value === -1 ? '#ff773d' : '#f8ffdb'
          c.textAlign = 'center'
          c.fillText(value === -1 ? 'R' : value === 0 ? 'N' : String(value), 44, 111)
        }),
      )
    }
    this.gear = panel(this.cluster, this.gears.get(0)!, 0, -0.236, -0.752, 0.035, 0.057).material
    const matrix = new T.Matrix4()
    for (let i = 0; i < 11; i++)
      this.lights.setMatrixAt(i, matrix.makeTranslation((i - 5) * 0.024, -0.158, -0.745))
    this.cluster.add(this.lights)
    s.mesh(this.cluster, matte, false, false)
    led.mesh(this.cluster, this.accent, false, false)
    const wheel = new Shapes()
    this.wheel.position.set(0, -0.312, -0.612)
    this.wheel.scale.setScalar(1.12)
    this.cluster.add(this.wheel)
    for (let i = 0; i < 48; i++) {
      const a = (i * TAU) / 48,
        b = ((i + 1) * TAU) / 48
      wheel.rod(
        [0.192 * Math.sin(a), 0.192 * Math.cos(a), 0],
        [0.192 * Math.sin(b), 0.192 * Math.cos(b), 0],
        0.017,
        i === 0 || i === 47 ? 0xff7338 : leather,
        0.017,
        10,
      )
    }
    for (const side of [-1, 1]) {
      wheel.rod([0.023 * side, 0, -0.025], [0.182 * side, 0.034, 0], 0.022, chrome, 0.014)
      // Gloved fingers curling around the rim.
      wheel.oval(side * 0.186, 0.015, 0.009, 0.034, 0.054, 0.031, 0x2b3138, true)
      for (let j = 0; j < 4; j++)
        wheel.oval(side * 0.181, 0.049 - j * 0.018, 0.029, 0.024, 0.012, 0.012, 0x464749, true)
      wheel.oval(side * 0.159, 0.025, 0.032, 0.014, 0.032, 0.014, 0x6e5943, true, 0, 0, -side * 0.53)
      wheel.rod([side * 0.198, -0.011, 0.017], [side * 0.34, -0.16, 0.11], 0.035, trim, 0.06)
    }
    wheel.shell(0, 0, 0, 0.151, 0.113, 0.046, 0.023, leather)
    wheel.box(0, 0.022, 0.025, 0.051, 0.01, 0.006, 0xef582f)
    wheel.mesh(this.wheel, metal, false, false)
  }
  draw(renderer: T.WebGLRenderer, car: Car, aspect: number, scene: T.Scene, now: number, quality: number) {
    this.mirror.draw(renderer, scene, car, aspect, now, quality)
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
    this.cluster.scale.x = Math.min(1, Math.max(0.8, aspect * 1.32))
    this.wheel.rotation.z = -car.steer * 1.15
    this.needles[0].rotation.z = 2.356 - (0.1 + 0.84 * car.revs) * 4.712
    const kmh = Math.abs(car.speed) * 3.6
    const base = Math.max(240, Math.ceil((car.spec.speed * 1.9 * 1.28 * 3.6) / 80) * 80)
    // Expand the dial as the car outruns the markings. Hysteresis keeps the
    // gauge steady around a division and only one face is kept in memory.
    if (this.dial < base || kmh > this.dial || (this.dial > base && kmh < this.dial - 135)) {
      this.dial = Math.max(base, Math.ceil((kmh + 40) / 80) * 80)
      this.speedGauge.map?.dispose()
      this.speedGauge.map = gauge(false, this.dial)
    }
    this.needles[1].rotation.z = 2.356 - (kmh / this.dial) * 4.712
    this.gear.map = this.gears.get(Math.abs(car.speed) < 0.2 ? 0 : car.gear)!
    for (let i = 0; i < 11; i++) {
      const on = car.revs * 11 > i + 0.15
      this.lights.setColorAt(
        i,
        this.color.setHex(!on ? 0x263140 : i < 6 ? 0x36f9c5 : i < 9 ? 0xffbd3f : 0xff3b22),
      )
    }
    this.lights.instanceColor!.needsUpdate = true
    this.accent.color.setHex(car.boosting ? 0x26faff : bodyColor(car.kind, car.tune.paint, car.paintSeed ?? 0))
    renderer.clearDepth()
    renderer.render(this.scene, this.camera)
  }
}
