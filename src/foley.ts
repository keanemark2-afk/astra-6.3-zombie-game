import { helicopter } from './challenges'
import { loop } from './mix'
import bank from '../audio/footsteps.wav'
import { sounds, sampleRate } from './foleyCues'
import { clamp, dist, type Vec } from './math'
import { surfaceAt, type Footfall } from './steps'
import type { Game, Zombie } from './game'

type Group = keyof typeof sounds
type Voice = 'groan' | 'lunge' | 'choke'

// Shuffle without repeating the last take when the bag refills. Keep all
// clips in one immutable buffer, even at a resampled AudioContext rate.
export class Foley {
  private buffer?: AudioBuffer
  private bags = new Map<Group, number[]>()
  private last = new Map<Group, number>()
  private nextShuffle = 0
  private nextVoice = 0
  private rotor?: ReturnType<typeof loop>
  constructor(
    private ctx: AudioContext,
    private bus: GainNode,
    private room: GainNode,
  ) {
    void ctx
      .decodeAudioData(bank.slice().buffer)
      .then((track) => {
        this.buffer = track
      })
      .catch(() => {
        // Keep the rest of the mix usable on browsers without PCM decoding.
      })
  }
  private take(key: Group) {
    const bag = this.bags.get(key) ?? []
    if (!bag.length) {
      for (let i = 0; i < sounds[key].length; i++) bag.push(i)
      this.bags.set(key, bag)
    }
    let i = Math.floor(Math.random() * bag.length)
    if (bag.length > 1 && bag[i] === this.last.get(key)) i = (i + 1) % bag.length
    const pick = bag.splice(i, 1)[0]
    this.last.set(key, pick)
    return sounds[key][pick]
  }
  private play(key: Group, level: number, pan: number, rate: number, indoor: boolean, muffled = false) {
    const ctx = this.ctx
    if (!this.buffer || level < 0.002) return
    const [start, length] = this.take(key)
    const src = ctx.createBufferSource(),
      gain = ctx.createGain(),
      balance = ctx.createStereoPanner()
    src.buffer = this.buffer
    src.playbackRate.value = rate
    gain.gain.value = level * (0.94 + Math.random() * 0.12)
    balance.pan.value = pan
    if (muffled) {
      const wall = ctx.createBiquadFilter()
      wall.frequency.value = 930
      wall.Q.value = 0.48
      src.connect(wall).connect(gain)
    } else src.connect(gain)
    gain.connect(balance).connect(this.bus)
    if (indoor) balance.connect(this.room)
    // Duration is in buffer seconds, independent of playback rate.
    src.start(ctx.currentTime, start / sampleRate, length / sampleRate)
  }
  private spatial(g: Game, p: Vec) {
    const listener = g.player,
      d = dist(listener, p),
      range = Math.hypot(d, listener.y - p.y)
    const pan = clamp(
      ((p.x - listener.x) * Math.cos(g.cameraYaw) - (p.z - listener.z) * Math.sin(g.cameraYaw)) / (d || 1),
      -0.88,
      0.88,
    )
    const muffled = !!(g.cockpit && g.vehicle) || !g.arena.visible(g.eye, { x: p.x, y: p.y + 1.08, z: p.z })
    return { pan, range, muffled }
  }
  step(e: Footfall, g: Game, volume: number) {
    if (!volume) return
    const remote = e.p
    if (remote && this.ctx.currentTime < this.nextShuffle) return
    const floor = surfaceAt(g, remote ?? g.player)
    let pan = 0.087 * e.side
    let level = volume * e.force * 0.245
    let rate = 0.964 + 0.067 * Math.random() + 0.012 * e.side
    let covered = false
    if (remote) {
      const { pan: side, range, muffled } = this.spatial(g, remote)
      covered = muffled
      pan = side
      level *= 0.65 * (1 - clamp(range / 10, 0, 1)) ** 2 * (covered ? 0.32 : 1)
      if (level < 0.005) return
      rate *= 0.83
      this.nextShuffle = this.ctx.currentTime + 0.094
    }
    const gait = e.pace > 0.52 ? 'run' : 'walk'
    // On tile, the rubber sole lands first with a quieter hard-floor clack.
    // The wet lot gets some grit from the pavement under the splashes.
    const indoor = floor === 'lobby'
    if (floor === 'trail') {
      // Keep some weight under the gravel even on a light scuff.
      this.play(`rubber_${gait}`, level * 0.33, pan, rate * 0.93, false, covered)
      level *= 0.82
    } else if (indoor || floor === 'wet') {
      this.play(
        indoor ? `rubber_${gait}` : `street_${gait}`,
        level * (indoor ? 0.95 : 0.69),
        pan,
        rate,
        indoor,
        covered,
      )
      level *= indoor ? 0.22 : 0.66
    }
    this.play(`${floor}_${gait}`, level, pan, rate, indoor, covered)
  }
  rescue(g?: Game) {
    const m = g?.challenge
    if (!this.buffer || !g || !m?.signal || m.stage < 3) {
      this.rotor?.stop()
      this.rotor = undefined
      return
    }
    const [start, length] = sounds.rotor[0]
    this.rotor ??= loop(
      this.ctx,
      this.buffer,
      this.bus,
      true,
      start / sampleRate,
      (start + length) / sampleRate,
    )
    const approach = m.arrival(g.time)
    const src = helicopter(g.time, approach)
    const dx = src.x + m.signal.x - g.player.x,
      dz = src.z + m.signal.z - g.player.z
    const distance = Math.hypot(dx, dz, src.y - g.player.y)
    const pan = clamp(
      (dx * Math.cos(g.cameraYaw) - dz * Math.sin(g.cameraYaw)) / Math.max(1, distance),
      -0.89,
      0.89,
    )
    const level = (0.38 * (1 - clamp(distance / 155, 0, 1))) / (1 + distance / 26)
    this.rotor.mix(level * (g.vehicle && g.cockpit ? 0.54 : 1), 1 + 0.064 * (1 - approach), 0.071, pan)
  }
  voice(key: Voice, z: Zombie, g: Game) {
    if (this.nextVoice > this.ctx.currentTime || !this.buffer) return
    const { pan, range, muffled } = this.spatial(g, z)
    if (range > 29) return
    const level =
      (key === 'choke' ? 0.24 : key === 'lunge' ? 0.45 : 0.42) *
      clamp(5 / (range + 2), 0, 1) *
      (1 - range / 30) *
      (muffled ? 0.36 : 1)
    if (level < 0.012) return
    const pitch = (0.91 + 0.032 * (z.id % 6) + Math.random() * 0.05) / Math.sqrt(z.size)
    this.play(key, level, pan, pitch, surfaceAt(g, z) === 'lobby', muffled)
    this.nextVoice = this.ctx.currentTime + (key === 'groan' ? 0.61 : 0.36)
  }
}
