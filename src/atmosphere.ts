import * as T from 'three'
import { crossing, regions, type Region } from './routes'
import { clamp, mix, mod, rng } from './math'

// Environment colours and particle density blend in distance space. Driving
// in reverse, taking a shortcut or using the mirror gives the same conditions.
export class Atmosphere {
  readonly tint = new T.Color()
  readonly horizon = new T.Color()
  strength = 0
  private tmp = new T.Color()
  private particles: T.Points<T.BufferGeometry, T.PointsMaterial>
  private seeds = new Float32Array(480 * 3)
  constructor(
    scene: T.Scene,
    readonly straight = false,
  ) {
    const r = rng(777)
    for (let i = 0; i < this.seeds.length; i++) this.seeds[i] = r()
    const g = new T.BufferGeometry()
    g.setAttribute(
      'position',
      new T.BufferAttribute(new Float32Array(this.seeds.length), 3).setUsage(T.DynamicDrawUsage),
    )
    this.particles = new T.Points(
      g,
      new T.PointsMaterial({ transparent: true, depthWrite: false, opacity: 0.81, size: 0.085 }),
    )
    this.particles.frustumCulled = false
    this.particles.visible = false
    scene.add(this.particles)
  }
  update(
    cam: T.Camera,
    time: number,
    distance: number,
    span: number,
    section: (i: number) => Region,
    fog: T.Color,
    base = 0,
  ) {
    const { left, blend } = crossing(distance, span)
    const a = section(Math.max(0, left)),
      b = section(Math.max(0, left + 1))
    const p = regions[a],
      q = regions[b]
    const strength = (this.strength = this.straight ? 1 : clamp(distance / 74, 0, 1))
    const dusk = mix(base, Math.max(base, mix(p.dusk, q.dusk, blend)), strength)
    this.tint.setHex(p.sky).lerp(this.tmp.setHex(q.sky), blend)
    this.horizon.setHex(p.fog).lerp(this.tmp.setHex(q.fog), blend)
    this.horizon.lerp(this.tmp.setHex(0x252443), dusk * 0.82)
    fog.lerp(this.horizon, strength * (this.straight ? 1 : 0.71))
    const amount = (zone: Region) =>
      zone === 'alpine' ? 1 : zone === 'fall' ? 0.44 : zone === 'wood' ? 0.27 : 0
    const particles = this.particles
    const n = Math.round(480 * strength * mix(amount(a), amount(b), blend))
    particles.visible = n > 0
    if (!n) return dusk
    const weight = (zone: Region) => mix(Number(a === zone), Number(b === zone), blend)
    const leaf = weight('fall'),
      glow = weight('wood')
    particles.material.color
      .setHex(0xf4fcff)
      .lerp(this.tmp.setHex(0xffb42f), leaf)
      .lerp(this.tmp.setHex(0xb6ff72), glow)
    particles.material.size = 0.081 + 0.077 * leaf + 0.026 * glow
    particles.material.opacity = 0.8 * Math.min(1, n / 95)
    const v = cam.position
    const points = particles.geometry.getAttribute('position') as T.BufferAttribute
    for (let i = 0; i < n; i++) {
      const k = i * 3,
        phase = i * 2.39 + time * 1.42
      const x = this.seeds[k] * 72 + time * 1.25 + Math.sin(phase) * 0.91
      const z = this.seeds[k + 2] * 72 + Math.cos(phase) * 0.54
      const y =
        this.seeds[k + 1] * 22 - time * (2.71 + leaf * 0.48 - 2.72 * glow) + Math.sin(phase * 0.6) * 0.65
      points.setXYZ(
        i,
        v.x + mod(x - v.x, 72) - 36,
        mod(y, 22) * (1 - glow * 0.75) + 0.15,
        v.z + mod(z - v.z, 72) - 36,
      )
    }
    points.needsUpdate = true
    particles.geometry.setDrawRange(0, n)
    return dusk
  }
}
