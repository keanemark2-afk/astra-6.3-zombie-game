import { TrafficView } from './trafficView'
import { RoadProps } from './roadProps'
import { Cabin } from './cabin'
import * as T from 'three'
import { Game, type GameEvent } from './game'
import { Environment } from './environment'
import { Arms } from './arms'
import { Crowd } from './zombies'
import { Effects } from './effects'
import type { Options } from './content'
import { clamp } from './math'
import { ARENAS, type Layout } from './arena'

export class View {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  private cast = new T.Group()
  private traffic = new TrafficView(this.cast)
  private roadProps = new RoadProps(this.cast)
  private stages = new Map<Layout, { scene: T.Scene; environment: Environment }>()
  cam = new T.PerspectiveCamera(74, 1, 0.043, 180)
  env?: Environment
  arms = new Arms()
  private crowd = new Crowd(this.cast)
  private fx = new Effects(this.cast)
  private flash = new T.PointLight(0xff995b, 0, 5.4, 1.74)
  private quality = -1
  private phone = navigator.maxTouchPoints > 0 && Math.min(innerWidth, innerHeight) < 600
  private recoveredFrom?: number
  // Only the active region casts shadows. Its light redraws this target
  // every frame, including the first frame after a highway crossing.
  private sunMap = new T.WebGLRenderTarget(1, 1, {
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  private scale = 1
  private durations: number[] = []
  private cabin?: Cabin
  private boostZoom = 0
  private boom = 1
  private reversingView = false
  constructor(
    canvas: HTMLCanvasElement,
    private prefs: Options,
  ) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: !this.phone || prefs.quality === 2,
      alpha: false,
      powerPreference: this.phone ? 'default' : 'high-performance',
    })
    this.renderer.autoClear = false
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.cast.add(this.flash)
    this.resize()
  }
  private stage(layout: Layout) {
    let stage = this.stages.get(layout)
    if (!stage) {
      const scene = new T.Scene()
      const environment = new Environment(scene, layout, this.quality)
      environment.sun.shadow.map = this.sunMap
      stage = { scene, environment }
      this.stages.set(layout, stage)
    }
    return stage
  }
  prepare(layout = ARENAS[this.prefs.location], world?: Game['world']) {
    // Build both sides before the drive. Crossing at highway speed should
    // only switch the active scene, not construct a town inside a frame.
    if (world)
      for (const region of world.regions) this.stage(region.layout).environment.prepareCounty(region.plan)
    const stage = this.stage(layout)
    this.scene = stage.scene
    this.env = stage.environment
    this.scene.add(this.cast)
  }
  reset() {
    this.boom = 1
    this.fx.reset()
    this.crowd.reset()
  }
  leave() {
    this.reset()
    if (!this.phone) return
    // A visit to the title screen ends the run. Release the large GPU
    // surfaces then, keeping both towns resident during the actual drive.
    this.sunMap.dispose()
    for (const { environment } of this.stages.values()) environment.ground.disposeTargets()
  }
  recover() {
    // Resume on the lightest preset without changing the player's saved
    // preference. An explicit quality change opts back into normal rendering.
    this.recoveredFrom = this.prefs.quality
    this.scale = 0.8
    this.durations = []
    // Drop the old targets before the browser supplies a new GL context.
    this.sunMap.setSize(1, 1)
    for (const { environment } of this.stages.values()) environment.ground.disposeTargets()
  }
  resize() {
    if (this.prefs.quality !== this.recoveredFrom) this.recoveredFrom = undefined
    const q = this.recoveredFrom === undefined ? this.prefs.quality : 0,
      w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight)
    if (this.quality !== q) {
      if (this.recoveredFrom === undefined) this.scale = 1
      this.durations = []
      this.quality = q
      for (const { environment } of this.stages.values()) environment.ground.setDetail(q)
    }
    const size = q === 2 ? 2048 : q === 0 ? 1 : this.phone ? 768 : w < 900 ? 1024 : 1536
    this.sunMap.setSize(size, size)
    const ideal = clamp(
      Math.sqrt([980000, 2025000, 3800000][q] / (w * h)),
      0.56,
      Math.min(devicePixelRatio, 1.65),
    )
    const ratio = ideal * this.scale
    const current = this.renderer.getSize(new T.Vector2())
    if (current.x !== w || current.y !== h || this.renderer.getPixelRatio() !== ratio)
      this.renderer.setDrawingBufferSize(w, h, ratio)
    this.cam.aspect = w / h
    this.cam.updateProjectionMatrix()
  }
  private adapt(dt: number) {
    if (this.quality === 2 || !dt || dt > 0.4) return
    this.durations.push(dt)
    if (this.durations.length < 120) return
    const mean = this.durations.reduce((a, b) => a + b) / this.durations.length
    this.durations = []
    const next =
      mean > 0.026
        ? Math.max(0.64, this.scale - 0.12)
        : mean < 0.0169
          ? Math.min(1, this.scale + 0.06)
          : this.scale
    if (next !== this.scale) {
      this.scale = next
      this.resize()
    }
  }
  draw(g: Game, dt: number, events: GameEvent[]) {
    if (this.renderer.getContext().isContextLost()) return
    if (this.env?.arena !== g.layout) {
      this.fx.reset()
      this.crowd.reset()
      this.prepare(g.layout)
    }
    const env = this.env!,
      p = g.player,
      cam = this.cam,
      t = g.time,
      renderer = this.renderer
    const motion = this.prefs.motion
    this.adapt(dt)
    const walk = motion ? p.move * (1 - p.aim * 0.7) : 0
    const shake = motion ? p.shake : 0
    const base =
      this.prefs.fov +
      Math.max(0, (1.2 - cam.aspect) * 17) +
      (motion ? 4.5 * p.sprint + (6 * p.dash) / 0.157 : 0)
    cam.fov = base / (1 + (g.gun.zoom - 1) * p.aim)
    cam.position.set(p.x, g.eye.y + Math.cos(2 * p.bob) * 0.026 * walk + 0.017 * Math.sin(t * 82) * shake, p.z)
    cam.rotation.set(
      p.pitch + (motion ? 0.011 * p.kick : 0) + shake * 0.012 * Math.sin(t * 88),
      p.yaw + shake * 0.012 * Math.cos(t * 116),
      0.007 * walk * Math.cos(p.bob) + 0.016 * shake * Math.cos(t * 70),
      'YXZ',
    )
    const inside = g.vehicle && g.cockpit && !g.rearView
    this.boostZoom += (Number(!!g.vehicle?.boosting) - this.boostZoom) * (1 - Math.exp(-7 * dt))
    if (g.vehicle && inside) {
      const car = g.vehicle,
        van = car.kind === 'van'
      const eye = car.point(-0.26, van ? -1.94 : car.kind === 'car' ? -1.09 : -1.32)
      cam.fov = clamp(base, 68, 86) + (motion ? this.boostZoom * 6 : 0)
      cam.position.set(eye.x, car.air + (van ? 2.05 : car.h + 0.055), eye.z)
      cam.rotation.set(
        -0.083 + (motion ? car.pitch * 0.52 + shake * 0.018 * Math.sin(t * 82) : 0),
        car.yaw,
        motion ? car.roll * 0.57 : 0,
        'YXZ',
      )
    } else if (g.vehicle) {
      const car = g.vehicle,
        speed = Math.min(1, Math.abs(car.speed) / car.topSpeed)
      const high = car.kind === 'van' ? 0.98 : 0
      cam.fov = clamp(base - 6, 62, 80) + (motion ? speed * 5 + this.boostZoom * 4 : 0)
      const back = 5.76 + high + speed * 0.57
      const yaw = g.cameraYaw,
        tilt = g.rearView ? 0 : p.pitch
      const anchor = { x: p.x, y: 1.52 + high + car.air * 0.8 + (g.race ? 0.66 : 0), z: p.z }
      const arm = { x: Math.sin(yaw) * back, y: 1.54 + speed * 0.32 - tilt * 3, z: Math.cos(yaw) * back }
      // Pull in immediately at a wall. Ease back out when the road opens up.
      const limit = g.arena.trace(anchor, arm, 1, 0.23, false).t
      if (g.rearView !== this.reversingView || !motion) this.boom = 1
      this.reversingView = g.rearView
      const fraction = (this.boom = Math.min(limit, 1 - (1 - this.boom) * Math.exp(-dt * 8)))
      const lift = Math.min(2.35, (1 - fraction) * 4)
      const rise = { x: arm.x * fraction, y: arm.y * fraction + lift, z: arm.z * fraction }
      const clear = g.arena.trace(anchor, rise, 1, 0.19, false).t
      cam.position.set(p.x + rise.x * clear, anchor.y + rise.y * clear, p.z + rise.z * clear)
      const pitch = -Math.atan2(
        cam.position.y - 0.94 - high * 0.52 - car.air * 0.57 - (g.race ? 0.48 : 0),
        back * fraction * clear + 2.72 * fraction + 0.57,
      )
      cam.rotation.set(
        pitch + tilt * 0.34 + shake * 0.014 * Math.sin(t * 87),
        yaw,
        motion ? car.roll * 0.32 : 0,
        'YXZ',
      )
    } else this.boom = 1
    if (g.vehicle && motion) {
      const d = g.vehicle.damage
      cam.rotation.z += d.roll * (inside ? 0.57 : 0.38)
      cam.rotation.x += d.tilt * (inside ? 0.38 : 0.16)
      cam.fov += d.jolt * 8 * Math.cos(d.time * 21)
    }
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.arms.pose(g, cam.aspect, motion, dt)
    const start = this.arms.muzzle(cam)
    this.flash.position.copy(start)
    this.flash.intensity = g.flash * 121
    this.flash.color.set(g.slot >= 7 ? g.gun.color : 0xffa444)
    for (const e of events) this.fx.event(e, start, g, this.prefs.gore)
    this.roadProps.draw(g.race, t)
    this.traffic.draw(g.world, cam.position, t)
    this.crowd.update(g.enemies, t, g.wave, g.waveTime, g.arena.theme === 'cinema')
    this.fx.update(g, dt, this.prefs.gore, start)
    env.update(
      cam,
      t,
      g.wave,
      g.waveTime,
      g.panels,
      g.vaultActive,
      g.caches,
      g.relays,
      g.cars,
      g.gates,
      g.world?.here.plan,
      this.prefs.gore,
    )
    env.sun.shadow.mapSize.set(this.sunMap.width, this.sunMap.height)
    renderer.shadowMap.enabled = this.quality !== 0
    renderer.shadowMap.needsUpdate = true
    env.ground.reflect(renderer, this.scene, cam, this.quality)
    renderer.clear()
    renderer.render(this.scene, cam)
    if (inside && g.vehicle)
      (this.cabin ??= new Cabin()).draw(renderer, g.vehicle, cam.aspect, this.scene, t, this.quality)
    if (!g.vehicle) this.arms.render(renderer)
  }
}
