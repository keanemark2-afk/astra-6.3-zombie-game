import type { Crash } from './crash'
import { isExotic, showroom } from './collection'
import bank from '../audio/route9.wav'
import { cues } from './cues'
import type { Car } from './driving'
import type { Game, Sfx } from './game'
import type { Gun } from './content'
import { clamp } from './math'

type Cue = keyof typeof cues
// Clip, gain, pitch ratio, minimum interval. Keep rapid crowd sounds from piling up.
const effects: Record<Sfx, [Cue, number, number, number?]> = {
  ignition: ['ignition', 0.69, 1],
  crash: ['crash', 0.69, 1, 0.21],
  bolt: ['pickup', 0.23, 1.8, 0.07],
  boost: ['swing', 0.48, 0.64],
  gear: ['mag', 0.12, 1.32, 0.19],
  horn: ['horn', 0.4, 0.86, 0.54],
  swing: ['swing', 0.49, 1.5],
  chop: ['axe', 0.74, 1],
  crack: ['bat', 0.74, 0.9, 0.065],
  reload: ['mag', 0.49, 1],
  pump: ['slide', 0.53, 0.86],
  loaded: ['slide', 0.4, 1.04],
  swap: ['mag', 0.29, 1.27, 0.16],
  empty: ['clink', 0.25, 1.55, 0.13],
  dead: ['spit', 0.32, 0.8, 0.11],
  hit: ['bat', 0.31, 1.18, 0.057],
  crit: ['axe', 0.39, 1.2, 0.084],
  hurt: ['bat', 0.43, 0.57, 0.14],
  dash: ['swing', 0.33, 0.91],
  door: ['door', 0.55, 0.85, 0.17],
  rung: ['clink', 0.23, 0.8],
  jump: ['swing', 0.29, 1.13],
  land: ['boot', 0.61, 0.78],
  combo: ['pickup', 0.23, 1.54, 0.27],
  pickup: ['pickup', 0.36, 1.25, 0.2],
  search: ['clink', 0.48, 1.02],
  select: ['tap', 0.23, 1.37, 0.065],
  growl: ['growl', 0.47, 0.98, 0.58],
  boss: ['roar', 0.62, 0.82, 0.72],
  snarl: ['snarl', 0.46, 0.87, 0.28],
  howl: ['howl', 0.36, 0.85, 0.67],
  charge: ['roar', 0.46, 1.27, 0.48],
  inhale: ['breath', 0.47, 1.16, 0.33],
  spit: ['spit', 0.46, 1.23, 0.13],
  pounce: ['snarl', 0.45, 1.2, 0.22],
  boom: ['boom', 0.7, 1, 0.17],
  slam: ['burst', 0.49, 0.63, 0.17],
  ricochet: ['clink', 0.35, 1.35, 0.085],
  mend: ['pickup', 0.27, 0.66, 0.33],
  roots: ['crash', 0.36, 0.48, 0.37],
  beat: ['boot', 0.54, 0.56, 0.24],
  rattle: ['clink', 0.46, 0.8, 0.13],
  wave: ['warning', 0.35, 1.09],
  lost: ['loss', 0.54, 0.9],
  victory: ['bonus', 0.55, 1],
  clear: ['bonus', 0.39, 1.28],
}
export function loop(
  ctx: AudioContext,
  buffer: AudioBuffer,
  output: GainNode,
  spatial = false,
  start = 0,
  end = 0,
) {
  const source = ctx.createBufferSource(),
    level = ctx.createGain()
  source.buffer = buffer
  source.loop = true
  source.loopStart = start
  source.loopEnd = end
  level.gain.value = 0
  const stereo = spatial ? ctx.createStereoPanner() : undefined
  source.connect(level)
  if (stereo) level.connect(stereo).connect(output)
  else level.connect(output)
  source.start(0, start)
  return {
    mix(volume: number, rate: number, lag = 0.05, pan = 0) {
      stereo?.pan.setTargetAtTime(pan, ctx.currentTime, lag)
      level.gain.setTargetAtTime(volume, ctx.currentTime, lag)
      source.playbackRate.setTargetAtTime(rate, ctx.currentTime, lag)
    },
    stop() {
      level.gain.setTargetAtTime(0, ctx.currentTime, 0.04)
      source.stop(ctx.currentTime + 0.24)
    },
  }
}
export class Mix {
  private clips = new Map<Cue, AudioBuffer>()
  private next = new Map<Sfx, number>()
  private loops?: ReturnType<typeof loop>[]
  private loaded = false
  private ambient?: ReturnType<typeof loop>[]
  private siren?: { voice: OscillatorNode; volume: GainNode; pan: StereoPannerNode }
  private previousLoad = 0
  private lastRelease = -1
  constructor(
    private ctx: AudioContext,
    private bus: GainNode,
    private music: GainNode,
  ) {
    void ctx
      .decodeAudioData(bank.slice().buffer)
      .then((track) => {
        const rate = track.sampleRate
        for (const key of Object.keys(cues) as Cue[]) {
          const [start, duration] = cues[key]
          const slice = ctx.createBuffer(1, Math.round(rate * duration), rate)
          track.copyFromChannel(slice.getChannelData(0), 0, Math.round(start * rate))
          this.clips.set(key, slice)
        }
        this.loaded = true
      })
      .catch(() => {
        /* Short synth cues remain available if decoding fails. */
      })
  }
  get driving() {
    return !!this.loops
  }
  private one(key: Cue, volume: number, rate: number, pan = 0, room?: GainNode, delay = 0, tail?: number) {
    const buffer = this.clips.get(key)
    if (!buffer || volume < 0.001) return
    const voice = this.ctx.createBufferSource(),
      gain = this.ctx.createGain(),
      position = this.ctx.createStereoPanner()
    voice.buffer = buffer
    voice.playbackRate.value = rate
    gain.gain.value = volume
    position.pan.value = pan
    voice.connect(gain).connect(position).connect(this.bus)
    if (room) position.connect(room)
    const t = this.ctx.currentTime + delay
    voice.start(t)
    if (tail) {
      gain.gain.setValueAtTime(volume, t + tail * 0.45)
      gain.gain.linearRampToValueAtTime(0, t + tail)
      voice.stop(t + tail)
    }
  }
  ping(level: number, pan: number) {
    for (const t of [0, 0.096]) this.one('warning', 0.28 * level, 1.74, pan, undefined, t, 0.081)
  }
  impact(hit: Crash, g: Game) {
    if (!this.loaded) return
    const dx = hit.p.x - g.player.x,
      dz = hit.p.z - g.player.z
    const distance = Math.max(1, Math.hypot(dx, dz))
    const stereo = (dx * Math.cos(g.cameraYaw) - dz * Math.sin(g.cameraYaw)) / distance
    const side = clamp(hit.remote ? stereo : hit.side, -0.91, 0.91)
    const level = hit.remote ? Math.min(0.86, 17 / (distance + 8)) : 1
    const power = clamp(hit.speed / 35, 0, 1) * level
    if (hit.landing) {
      this.one('door', level * 0.63, 0.61, side)
      this.one('boot', level * 0.49, 0.51, side, undefined, 0.038)
      this.one('skid', level * 0.25, 1.06, side, undefined, 0, 0.56)
      return
    }
    if (hit.remote) this.one('crash', power * 0.62, 0.89, side)
    if (hit.scrape) {
      this.one('skid', Math.min(0.18, Math.abs(hit.tangent) * 0.005), 1.42, side, undefined, 0, 0.168)
      this.one('clink', 0.08, 0.81 + Math.random(), side)
      return
    }
    if (hit.speed > 8) {
      this.one('door', 0.56 * power, 0.68 + Math.random() * 0.14, side)
      if (power > 0.52) this.one('boom', 0.26 * power, 0.82, side, undefined, 0.026)
      for (let i = 1; i < (hit.metal ? 7 : 4); i++)
        this.one(
          'clink',
          (0.168 - 0.015 * i) * power,
          1.28 + Math.random() * 1.31,
          clamp(side + Math.random() - 0.5, -1, 1),
          undefined,
          i * 0.057,
        )
    }
  }
  effect(name: Sfx, k: number, pan: number) {
    if (!this.loaded) return false
    const now = this.ctx.currentTime
    if ((this.next.get(name) ?? 0) > now) return true
    const [key, gain, rate, gap = 0] = effects[name]
    this.next.set(name, now + gap)
    const pitch = rate * (gap && name !== 'horn' ? 0.93 + Math.random() * 0.14 : 1)
    this.one(key, gain * k, pitch, pan)
    return true
  }
  gun(g: Gun, rate: number, room?: GainNode) {
    const rapid = g.interval < 0.12
    const key =
      g.id === 'rocket' || g.id === 'swarm'
        ? 'burst'
        : g.pellets || g.damage >= 90
          ? 'cannon'
          : rapid
            ? 'rifle'
            : 'pistol'
    const pitch = clamp(1.11 - g.damage * 0.0018 + (g.pellets ? 0.1 : 0), 0.72, 1.28)
    this.one(key, rapid ? 0.28 : g.interval < 0.2 ? 0.38 : 0.53, pitch * rate, 0, room)
  }
  // Two passing engines cover the closest drivers on either side. Smooth
  // pitch and stereo position as cars cross the listener or reverse direction.
  private police(g?: Game) {
    let closest: Car | undefined,
      distance = 118
    if (g?.world?.police.level)
      for (const { car, officer } of g.world.police.units) {
        const r = Math.hypot(car.x - g.player.x, car.z - g.player.z)
        if (!officer && r < distance) {
          closest = car
          distance = r
        }
      }
    const now = this.ctx.currentTime
    if (!g || !closest) {
      if (this.siren) {
        this.siren.volume.gain.setTargetAtTime(0, now, 0.05)
        this.siren.voice.stop(now + 0.25)
        this.siren = undefined
      }
      return
    }
    if (!this.siren) {
      const voice = this.ctx.createOscillator(),
        volume = this.ctx.createGain(),
        pan = this.ctx.createStereoPanner()
      voice.type = 'triangle'
      volume.gain.value = 0
      voice.connect(volume).connect(pan).connect(this.bus)
      voice.start()
      this.siren = { voice, volume, pan }
    }
    const { voice, volume, pan } = this.siren
    const x = (closest.x - g.player.x) / Math.max(1, distance),
      z = (closest.z - g.player.z) / Math.max(1, distance)
    const radial = (v: Car) => v.speed * (x * Math.sin(v.yaw) + z * Math.cos(v.yaw))
    const closing = radial(closest) - (g.vehicle ? radial(g.vehicle) : 0)
    const sweep = 960 - 370 * Math.cos(g.time * 3.6)
    voice.frequency.setTargetAtTime(sweep * clamp(1 + closing / 343, 0.81, 1.23), now, 0.032)
    pan.pan.setTargetAtTime(clamp(x * Math.cos(g.cameraYaw) - z * Math.sin(g.cameraYaw), -0.9, 0.9), now, 0.055)
    volume.gain.setTargetAtTime(0.116 * (1 - distance / 118) ** 1.6, now, 0.068)
  }
  traffic(g?: Game) {
    this.police(g)
    if (!this.loaded) return
    if (!g?.world) {
      this.ambient?.forEach((v) => v.stop())
      this.ambient = undefined
      return
    }
    const p = g.player,
      yaw = g.cameraYaw,
      own = g.vehicle
    const nearest: [Car | undefined, Car | undefined] = [undefined, undefined]
    const ranges = [40, 40]
    for (const c of g.world.colliders) {
      if (!c.driver || Math.abs(c.speed) < 1.25) continue
      const dx = c.x - p.x,
        dz = c.z - p.z
      const r = Math.hypot(dx, dz)
      const side = Number(dx * Math.cos(yaw) - dz * Math.sin(yaw) > 0)
      if (r < ranges[side]) {
        nearest[side] = c
        ranges[side] = r
      }
    }
    if (!nearest.some(Boolean) && !this.ambient) return
    this.ambient ??= [0, 1].map(() => loop(this.ctx, this.clips.get('pull')!, this.bus, true))
    this.ambient.forEach((voice, i) => {
      const c = nearest[i]
      if (!c) {
        voice.mix(0, 1)
        return
      }
      const r = Math.max(0.01, ranges[i])
      const x = (c.x - p.x) / r,
        z = (c.z - p.z) / r
      const radial = (v: Car) => v.speed * (x * Math.sin(v.yaw) + z * Math.cos(v.yaw))
      const closing = radial(c) - (own ? radial(own) : 0)
      const pan = clamp(x * Math.cos(yaw) - z * Math.sin(yaw), -0.95, 0.95)
      const rate = clamp(0.62 + Math.abs(c.speed) * 0.013 + clamp(closing / 195, -0.29, 0.36), 0.54, 1.85)
      const volume = (own ? 0.145 : 0.22) * Math.max(0, 1 - r / 40) ** 2
      voice.mix(volume, rate, 0.052, pan)
    })
  }
  engine(car?: Car) {
    if (!car) {
      if (this.loops) for (const track of this.loops) track.stop()
      this.loops = undefined
      this.previousLoad = 0
      return
    }
    if (!this.loaded) return
    const layers: Cue[] = ['idle', 'pull', 'redline', 'road', 'skid', 'drive']
    this.loops ??= layers.map((key) =>
      loop(this.ctx, this.clips.get(key)!, key === 'drive' ? this.music : this.bus),
    )
    const [idle, pull, red, road, skid, radio] = this.loops
    const speed = clamp(Math.abs(car.speed) / 48, 0, 1),
      load = car.load
    const rev = clamp(car.revs * 0.9 + load * 0.12 + Number(car.boosting) * 0.075 - car.shift * 1.37, 0, 1.12)
    const pitch = isExotic(car.kind)
      ? showroom[car.kind].pitch
      : { car: 1.06, van: 0.76, cab: 1.17, wagon: 0.9, pickup: 0.72, patrol: 0.95, rally: 1.29 }[car.kind]
    const high = clamp((rev - 0.46) * 2.15, 0, 1),
      mid = clamp(rev * 3.7, 0, 1)
    const thrust = 0.21 + 0.16 * load + 0.05 * Number(car.boosting)
    idle.mix(0.26 * (1 - 0.92 * mid), pitch * (0.91 + rev * 0.82))
    pull.mix(mid * (1 - high) * thrust, pitch * (0.58 + rev * 0.82))
    red.mix(high * thrust, pitch * (0.53 + rev * 0.72))
    road.mix(0.143 * speed, 0.68 + speed * 0.58)
    skid.mix(0.197 * car.skid, 0.84 + Math.abs(car.slip) * 0.05, 0.026)
    radio.mix(0.86, 1, 0.38)
    if (
      this.previousLoad > 0.64 &&
      load <= 0.64 &&
      speed > 0.27 &&
      this.ctx.currentTime - this.lastRelease > 1.2
    ) {
      this.one('release', 0.19, pitch * 1.23)
      this.lastRelease = this.ctx.currentTime
    }
    this.previousLoad = load
  }
}
