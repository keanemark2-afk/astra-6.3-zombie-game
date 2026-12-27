import * as T from 'three'
import { glow, metal, neon, paint, panel, Shapes, spot } from './geometry'
import { buildVehicle } from './motorpool'
import type { PanelDamage } from './crash'
import { Car } from './driving'
import { type Make, type Tune } from './collection'
import { rng } from './math'

const ink = 0x172233,
  iron = 0x2c3d50,
  ice = 0x7dfff1,
  ember = 0xff502d,
  white = 0xf9fff4
function hangar(scene: T.Scene) {
  const rack = new Shapes(),
    strip = new Shapes()
  rack.box(0, 3.5, 6, 26, 9, 0.23, ink)
  for (let j = -15; j <= 15; j++) {
    const x = j * 0.84
    rack.box(x, 3.5, 5.84, 0.81, 8, 0.13, j % 3 ? 0x29354a : 0x263344)
    rack.box(x, 2.2, 5.73, 0.039, 6, 0.05, iron)
  }
  const mark = paint(1024, 360, (c) => {
    c.fillStyle = '#141f30'
    c.fillRect(0, 0, 1024, 360)
    c.setTransform(1, 0, -0.14, 1, 83, 0)
    c.fillStyle = '#ff532e'
    for (let j = 0; j < 3; j++) c.fillRect(13 + 42 * j, 46, 28, 219)
    c.font = '900 298px "Barlow Condensed",sans-serif'
    c.fillStyle = '#e6e9df'
    c.fillText('ROUTE 9', 149, 261, 798)
    c.fillStyle = '#64f5e1'
    c.font = '500 35px "IBM Plex Mono",monospace'
    c.fillText('M O T O R   C L U B    /    E S T.   1 9 8 7', 22, 323, 906)
  })
  panel(scene, mark, 0, 2.5, 5.698, 5.37, 1.88, Math.PI)
  for (const k of [-1, 1]) {
    rack.box(9 * k, 3, 0, 0.4, 10, 40, ink)
    rack.box(4.9 * k, 1.8, 5.63, 3.79, 3.6, 0.22, ink)
    for (let j = 0; j < 19; j++) rack.box(k * 4.9, 0.1 + j * 0.178, 5.482, 3.48, 0.158, 0.13, 0x485364)
    for (let j = 0; j < 4; j++)
      strip.box(k * (3.63 + j * 0.844), 2.52, 5.405, 0.75, 0.241, 0.03, j % 2 ? 0x418296 : 0x38738a)
    strip.box(4.9 * k, 3.58, 5.445, 3.66, 0.067, 0.05, white)
    rack.box(2.98 * k, 2.28, 5.361, 0.162, 5, 0.22, iron)
    strip.box(2.98 * k, 1.84, 5.206, 0.051, 3.41, 0.036, k > 0 ? ice : ember)
    glow(scene, [k * 2.98, 1.84, 5.16], k > 0 ? ice : ember, 1.37, 0.51, 5)
    for (let j = 0; j < 7; j++) {
      const z = 4 - j * 2.41
      rack.box(k * 8.42, 3, z, 0.327, 8, 0.382, iron)
      rack.box(k * 5.2, 5.38, z, 6.72, 0.26, 0.32, iron, 0, 0, -k * 0.179)
      strip.box(k * 4.79, 5.183, z, 5.45, 0.062, 0.167, white, 0, 0, -k * 0.179)
      strip.box(k * 8.208, 2.22, z, 0.086, 4.8, 0.137, j % 3 ? ice : ember)
      rack.box(k * 8.3, 0.667, z, 0.418, 1.33, 0.428, ink)
      for (let i = 0; i < 5; i++) rack.box(k * 8.23, 0.17 + i * 0.237, z, 0.473, 0.107, 0.461, 0xd48222)
    }
    // Rollaway tool cabinets, stacked slicks and a pair of work lights.
    const x = k * 2.453
    rack.box(x, 0.429, 4.394, 1.375, 0.848, 0.724, 0xc42d22)
    rack.box(x, 0.899, 4.394, 1.45, 0.09, 0.76, iron)
    for (let j = 0; j < 5; j++) {
      rack.box(x, 0.113 + j * 0.15, 4.021, 1.225, 0.137, 0.037, 0x942121)
      rack.box(x, 0.147 + j * 0.15, 3.991, 1.076, 0.026, 0.034, 0xabb8bd)
    }
    for (let j = 0; j < 4; j++) {
      rack.rod([k * 3.78, j * 0.267, 4.23], [k * 3.78, j * 0.267 + 0.257, 4.23], 0.397, 0x11141c, 0.397, 20)
      rack.rod([k * 3.78, j * 0.267 + 0.116, 4.23], [k * 3.78, j * 0.267 + 0.137, 4.23], 0.398, iron, 0.398, 20)
    }
    strip.box(k * 1.686, 0.51, 4.624, 0.088, 0.985, 0.09, white)
    glow(scene, [k * 1.688, 0.53, 4.52], ice, 1.47, 0.64, 1.92)
    for (let i = 0; i < 5; i++) strip.box(k * (1.7 + 1.38 * i), 0.081, 5.31, 1.27, 0.049, 0.041, ember)
  }
  rack.mesh(scene, metal, false, false)
  strip.mesh(scene, neon, false, false)
  const tiles = paint(1024, 1024, (c) => {
    const r = rng(871)
    c.fillStyle = '#435063'
    c.fillRect(0, 0, 1024, 1024)
    for (let x = 0; x < 1024; x += 256)
      for (let y = 0; y < 1024; y += 256) {
        c.strokeStyle = '#1d2839'
        c.lineWidth = 3
        c.strokeRect(x, y, 256, 256)
        c.strokeStyle = '#758298'
        c.lineWidth = 1
        c.strokeRect(x + 2, y + 2, 252, 252)
        for (const u of [9, 246])
          for (const v of [9, 246]) {
            c.fillStyle = '#26303f'
            c.fillRect(x + u, y + v, 4, 4)
          }
      }
    c.globalAlpha = 0.077
    for (let i = 0; i < 36000; i++) {
      c.fillStyle = i % 2 ? 'white' : 'black'
      c.fillRect(r() * 1024, r() * 1024, r() * 5, 1)
    }
  })
  tiles.wrapS = tiles.wrapT = T.RepeatWrapping
  tiles.repeat.set(6, 6)
  const floor = new T.Mesh(
    new T.PlaneGeometry(36, 36),
    new T.MeshStandardMaterial({
      map: tiles,
      roughness: 0.43,
      metalness: 0.72,
      opacity: 0.86,
      transparent: true,
      depthWrite: false,
    }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.renderOrder = 1
  scene.add(floor)
  const ring = (r: number, w: number, c: number) => {
    const rim = new T.Mesh(new T.RingGeometry(r, r + w, 156), new T.MeshBasicMaterial({ color: c }))
    rim.position.y = 0.007
    rim.rotation.x = -Math.PI / 2
    scene.add(rim)
  }
  ring(3.105, 0.13, 0x132036)
  ring(3.142, 0.022, ice)
  ring(3.258, 0.009, 0xa3adad)
  const shade = new T.Mesh(
    new T.PlaneGeometry(7, 7),
    new T.MeshBasicMaterial({
      map: spot(true),
      color: 0x01030b,
      transparent: true,
      opacity: 0.81,
      depthWrite: false,
    }),
  )
  shade.rotation.x = -Math.PI / 2
  shade.position.y = 0.014
  shade.renderOrder = 2
  scene.add(shade)
  scene.add(new T.HemisphereLight(0xdef4ff, 0x9291af, 1.24))
  for (const [x, y, z, c, p] of [
    [-5, 6, -4, 0xffead9, 2.55],
    [6, 3, -3, 0xa4dbff, 1.7],
    [1, 5, 5, 0x68edff, 2.07],
  ]) {
    const l = new T.DirectionalLight(c, p)
    l.position.set(x, y, z)
    scene.add(l)
  }
}

export class Showroom {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(29, 1, 0.05, 44)
  private cache = new Map<Make, ReturnType<Showroom['create']>>()
  private selected?: ReturnType<Showroom['create']>
  private yaw = 0.94
  private lift = 0.24
  private still = 0
  constructor() {
    this.scene.background = new T.Color(0x0a111f)
    this.scene.fog = new T.FogExp2(0x07162a, 0.043)
    hangar(this.scene)
  }
  private create(id: Make, tune: Tune) {
    const car = Car.create(id).tuneUp(tune),
      group = new T.Group()
    const draw = buildVehicle(group, car, 0)
    draw(car)
    const mirror = group.clone()
    mirror.scale.y = -1
    this.scene.add(group, mirror)
    const sync = (source: T.Object3D, copy: T.Object3D) => {
      copy.visible = source.visible
      copy.position.copy(source.position)
      copy.quaternion.copy(source.quaternion)
      if (source instanceof T.Mesh && copy instanceof T.Mesh) copy.geometry = source.geometry
      source.children.forEach((child, i) => sync(child, copy.children[i]))
    }
    return { car, group, draw, mirror, sync }
  }
  select(id: Make, tune: Tune, damage?: PanelDamage) {
    const key = id
    if (this.selected) {
      this.selected.group.visible = this.selected.mirror.visible = false
      if (id !== this.selected.car.kind) {
        this.yaw = 0.94
        this.lift = 0.24
        this.still = 1.4
      }
    }
    if (!this.cache.has(key)) this.cache.set(key, this.create(id, tune))
    const slot = (this.selected = this.cache.get(key)!)
    slot.car.tuneUp(tune)
    slot.car.damage.reset()
    if (damage) Object.assign(slot.car.damage, damage, { time: 5 })
    slot.car.steer = -0.24
    slot.draw(slot.car)
    slot.group.visible = true
    // Follow panel damage, steering and the removable ram kit in the floor reflection.
    slot.sync(slot.group, slot.mirror)
  }
  orbit(dx: number, dy: number) {
    this.yaw += dx * 0.008
    this.lift = Math.min(0.59, Math.max(0.059, this.lift + dy * 0.003))
    this.still = 8
  }
  render(renderer: T.WebGLRenderer, frame: DOMRect, dt: number, motion: boolean) {
    const active = this.selected
    if (!active || frame.width < 2 || frame.height < 2) return
    this.still = Math.max(0, this.still - dt)
    if (motion && !this.still) this.yaw += 0.115 * dt
    active.group.rotation.y = active.mirror.rotation.y = this.yaw
    const { car } = active
    const w = innerWidth,
      h = innerHeight
    const cx = frame.left + frame.width * 0.5,
      cy = frame.top + frame.height * 0.527
    const cam = this.camera
    const range = (Math.max(5.6, Math.hypot(car.w, car.l) * 2.34) * w) / frame.width
    const distance = Math.max(6.85, car.h * 2.28 + 4)
    cam.fov = (2 * Math.atan((range * h) / w / (2 * distance)) * 180) / Math.PI
    cam.setViewOffset(w, h, w * 0.5 - cx, h * 0.5 - cy, w, h)
    const y = car.h * 0.495
    cam.position.set(0, y + distance * Math.sin(this.lift), -distance * Math.cos(this.lift))
    cam.lookAt(0, y, 0)
    renderer.clear()
    renderer.render(this.scene, cam)
  }
}
