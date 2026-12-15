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
  private stages = new Map<Layout, { scene: T.Scene; environment: Environment }>()
  cam = new T.PerspectiveCamera(74, 1, 0.043, 180)
  env?: Environment
  arms = new Arms()
  private crowd = new Crowd(this.cast)
  private fx = new Effects(this.cast)
  private flash = new T.PointLight(0xff995b, 0, 5.4, 1.74)
  private quality = -1
  private scale = 1
  private durations: number[] = []
  constructor(
    canvas: HTMLCanvasElement,
    private prefs: Options,
  ) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.renderer.autoClear = false
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.cast.add(this.flash)
    this.resize()
  }
  prepare(layout = ARENAS[this.prefs.location]) {
    let stage = this.stages.get(layout)
    if (!stage) {
      const scene = new T.Scene()
      stage = { scene, environment: new Environment(scene, layout) }
      this.stages.set(layout, stage)
    }
    this.scene = stage.scene
    this.env = stage.environment
    this.scene.add(this.cast)
  }
  reset() {
    this.fx.reset()
    this.crowd.reset()
  }
  resize() {
    const q = this.prefs.quality,
      w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight)
    if (this.quality !== q) {
      this.scale = 1
      this.durations = []
      this.quality = q
    }
    const ideal = clamp(
      Math.sqrt([980000, 2025000, 3800000][q] / (w * h)),
      0.56,
      Math.min(devicePixelRatio, 1.65),
    )
    this.renderer.setPixelRatio(ideal * this.scale)
    this.renderer.setSize(w, h, false)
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
    if (this.env?.arena !== g.layout) this.prepare(g.layout)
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
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.arms.pose(g, cam.aspect, motion, dt)
    const start = this.arms.muzzle(cam)
    this.flash.position.copy(start)
    this.flash.intensity = g.flash * 121
    this.flash.color.set(g.slot >= 7 ? g.gun.color : 0xffa444)
    for (const e of events) this.fx.event(e, start, g, this.prefs.gore)
    this.crowd.update(g.enemies, t, g.wave, g.waveTime, g.arena.theme === 'cinema')
    this.fx.update(g, dt, this.prefs.gore, start)
    env.update(cam, t, g.wave, g.waveTime, g.panels, g.vaultActive, g.caches, g.relays)
    renderer.shadowMap.enabled = this.quality !== 0
    renderer.shadowMap.needsUpdate = true
    env.ground.reflect(renderer, this.scene, cam, this.quality)
    renderer.clear()
    renderer.render(this.scene, cam)
    this.arms.render(renderer)
  }
}
