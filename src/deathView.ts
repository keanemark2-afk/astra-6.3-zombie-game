import * as T from 'three'
import { shotPoint, type DeathRace } from './deathRace'
import type { Vec } from './math'

// Reuse two instance buffers for every burst, round, tracer and smoke cloud.
const axis = new T.Vector3(0, 1, 0)
export class DeathView {
  private embers = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial(), 520)
  private trails = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 7), new T.MeshBasicMaterial(), 180)
  private pose = new T.Object3D()
  private dir = new T.Vector3()
  private color = new T.Color()
  constructor(scene: T.Scene) {
    for (const m of [this.embers, this.trails]) {
      m.frustumCulled = false
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      scene.add(m)
    }
  }
  private add(p: Vec, r: number, color: number, end?: Vec) {
    const m = end ? this.trails : this.embers,
      a = this.pose
    if (m.count >= m.instanceMatrix.count) return
    a.position.set(p.x, p.y, p.z)
    if (end) {
      const d = this.dir.set(end.x - p.x, end.y - p.y, end.z - p.z)
      a.position.addScaledVector(d, 0.5)
      a.scale.set(r, d.length(), r)
      a.quaternion.setFromUnitVectors(axis, d.normalize())
    } else a.scale.setScalar(r)
    a.updateMatrix()
    m.setMatrixAt(m.count, a.matrix)
    m.setColorAt(m.count++, this.color.setHex(color))
  }
  draw(race?: DeathRace) {
    for (const m of [this.embers, this.trails]) {
      m.visible = !!race
      m.count = 0
    }
    if (!race) return
    for (const f of race.flights) {
      const k = Math.min(1, f.age / f.time)
      if (f.weapon === 1) {
        const nose = shotPoint(f, k)
        this.add(nose, 0.148, 0xfff3ac)
        this.add(nose, 0.088, 0xf03216, shotPoint(f, k - 0.08))
        for (let i = 1; i <= 12; i++)
          this.add(shotPoint(f, Math.max(0, k - 0.029 * i)), 0.15 - 0.007 * i, i < 6 ? 0xff8728 : 0x92675c)
      } else if (f.weapon === 2) {
        // A continuous hot core with flickering streaks that spread toward the tip.
        let last = shotPoint(f, 0)
        for (let i = 1; i <= 23; i++) {
          const q = (i / 23) * k,
            p = shotPoint(f, q),
            twist = i * 2.4 + race.time * 18
          p.y += q * (0.16 + Math.sin(i * 0.59 + race.time * 23) * 0.13)
          p.x += q * Math.cos(i * 0.45 + race.time * 9) * 0.15
          const glow = q < 0.22 ? 0xfff7d6 : q < 0.49 ? 0xffdc6e : q < 0.75 ? 0xff9324 : 0xff5715
          this.add(last, 0.07 + 0.14 * q, glow, p)
          const tip = shotPoint(f, q + q * 0.11)
          tip.y += q * (0.27 + Math.sin(twist) * 0.44)
          tip.x += q * Math.cos(twist) * 0.47
          this.add(last, 0.035 + q * 0.089, i % 3 ? glow : 0xff4812, tip)
          this.add(tip, 0.02 + q * 0.035, i % 3 ? 0xffca47 : 0xff5822)
          last = p
        }
      } else {
        for (let i = -3; i < 4; i++) {
          const p = shotPoint(f, k)
          p.x += 0.32 * i
          p.y += Math.sin(i * 5) * 0.53
          this.add(shotPoint(f, Math.max(0, k - 0.78)), 0.025, i % 2 ? 0xffbb52 : 0xfffabb, p)
        }
      }
    }
    for (const b of race.bursts) {
      const u = b.age / (b.large ? 1.15 : 0.46),
        r = b.large ? 2.35 : 1.24
      for (let j = 0; j < 35; j++) {
        const theta = j * 2.39,
          k = Math.sqrt(u) * r
        const p = {
          x: b.p.x + Math.sin(theta) * k,
          y: b.p.y + k * (0.6 + Math.sin(j * 4.75)) + 0.92 * u,
          z: b.p.z + Math.cos(theta) * k,
        }
        this.add(
          p,
          r * (0.27 + 0.15 * Math.cos(theta * 3)) * (1 - u),
          u > 0.47 ? 0x49373c : j % 3 === 1 ? 0xffce42 : j % 3 ? 0xff5714 : 0xffefb1,
        )
        if (j < 15) {
          const end = {
            x: b.p.x + Math.sin(theta) * k * 2.2,
            y: Math.max(0.06, p.y + 3 * u - 6 * u * u),
            z: b.p.z + Math.cos(theta) * k * 2.2,
          }
          this.add(end, 0.034 * (1 - u), 0xffbc2b, {
            ...end,
            x: end.x + 0.4 * Math.sin(theta),
            z: end.z + 0.4 * Math.cos(theta),
          })
        }
      }
    }
    for (const r of [race.player, ...race.rivals]) {
      const c = r.car
      if (!r.hp || r.burn > 0 || r.hp < r.max * 0.4) {
        for (let i = 0; i < 14; i++) {
          const u = (race.time * 1.13 + i / 14) % 1
          this.add(
            {
              x: c.x + 0.65 * Math.sin(i * 4.1),
              z: c.z - 1.48 + u * (1 + c.speed * 0.079),
              y: c.h + u * (r.hp ? 1.4 : 3),
            },
            (0.17 + 0.17 * u) * (1 - u * 0.55),
            u < 0.48 && (!r.hp || r.burn) ? (i % 2 ? 0xff5406 : 0xffbb19) : 0x453842,
          )
        }
      }
      if (r.hp && r !== race.player && r.fireIn < 0.65) {
        const p = c.point(0, c.l)
        this.add({ ...p, y: c.h * 0.58 }, 0.107 + 0.046 * Math.sin(race.time * 39), 0xff1807)
      }
    }
    for (const m of [this.embers, this.trails]) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  }
}
