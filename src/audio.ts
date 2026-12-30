import { Mix } from './mix'
import type { Car } from './driving'
import { Foley } from './foley'
import { surfaceAt } from './steps'
import shots from '../audio/shots.wav'
import { bossWave, GUNS, type Gun, type Options } from './content'
import type { Game, GameEvent, Sfx } from './game'
import { clamp, dist } from './math'

type Wave = OscillatorType | 'noise'
export class Sound {
  private ctx?: AudioContext
  private bus!: GainNode
  private music!: GainNode
  private room!: GainNode
  private master!: GainNode
  private noise!: AudioBuffer
  private shots?: AudioBuffer[]
  private last = 0
  private tick = 0
  private hitClock = -1
  private foley?: Foley
  constructor(private prefs: Options) {}
  start() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      try {
        const a = (this.ctx = new AudioContext())
        const limit = a.createDynamicsCompressor()
        limit.threshold.value = -16
        limit.knee.value = 9
        limit.ratio.value = 6
        limit.attack.value = 0.004
        limit.release.value = 0.195
        limit.connect(a.destination)
        this.master = a.createGain()
        this.master.connect(limit)
        this.bus = a.createGain()
        this.bus.connect(this.master)
        // Short, asymmetric wall returns in enclosed spaces. No feedback loop.
        this.room = a.createGain()
        for (const side of [-1, 1]) {
          const echo = a.createDelay(0.1)
          echo.delayTime.value = side < 0 ? 0.021 : 0.036
          const filter = a.createBiquadFilter()
          filter.frequency.value = 3250
          const pan = a.createStereoPanner()
          pan.pan.value = side * 0.78
          const wet = a.createGain()
          wet.gain.value = side < 0 ? 0.21 : 0.154
          this.room.connect(echo).connect(filter).connect(pan).connect(wet).connect(this.bus)
        }
        this.music = a.createGain()
        this.music.connect(this.master)
        this.mix = new Mix(a, this.bus, this.music)
        this.foley = new Foley(a, this.bus, this.room)
        this.noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate)
        const data = this.noise.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
        void a
          .decodeAudioData(shots.slice().buffer)
          .then((buffer) => {
            const rate = buffer.sampleRate
            // Audacity exports one labelled second per entry, in catalog order.
            if (buffer.length < GUNS.length * rate) return
            this.shots = GUNS.map((gun, index) => {
              const cue = a.createBuffer(1, rate, rate)
              const out = cue.getChannelData(0)
              buffer.copyFromChannel(out, 0, index * rate)
              // Keep sustained bursts clear of the music and hit feedback.
              const gain = gun.interval < 0.1 ? 0.48 : gun.interval < 0.2 || gun.id === 'trident' ? 0.61 : 0.77
              for (let j = 0; j < rate; j++) out[j] *= gain
              return cue
            })
          })
          .catch(() => {
            /* The short synth cue also covers unsupported audio decoders. */
          })
        this.settings()
      } catch {
        this.ctx = undefined
        return
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
  }
  settings() {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    this.master.gain.setTargetAtTime(this.prefs.muted ? 0 : this.prefs.volume, now, 0.012)
    this.music.gain.setTargetAtTime(this.prefs.music * 0.77, now, 0.04)
  }
  private tone(
    type: Wave,
    f: number,
    to: number,
    dur: number,
    volume: number,
    delay = 0,
    pan = 0,
    music = false,
    attack = 0.002,
    cutoff = 0,
  ) {
    const a = this.ctx
    if (!a || this.prefs.muted || volume < 0.0001) return
    const begin = a.currentTime + delay,
      end = begin + dur
    const gain = a.createGain()
    gain.gain.setValueAtTime(0.00001, begin)
    gain.gain.linearRampToValueAtTime(volume, begin + attack)
    gain.gain.exponentialRampToValueAtTime(0.00001, end)
    const target = music ? this.music : this.bus
    if (Math.abs(pan) > 0.01) {
      const bal = a.createStereoPanner()
      bal.pan.value = clamp(pan, -1, 1)
      gain.connect(bal)
      bal.connect(target)
    } else gain.connect(target)
    function filter(input: AudioNode, hz: number, last: number, mode: BiquadFilterType, q = 0.8) {
      const flt = a!.createBiquadFilter()
      flt.type = mode
      flt.Q.value = q
      flt.frequency.setValueAtTime(hz, begin)
      flt.frequency.exponentialRampToValueAtTime(last, end)
      input.connect(flt)
      flt.connect(gain)
    }
    if (type === 'noise') {
      const source = a.createBufferSource()
      source.buffer = this.noise
      source.loop = true
      filter(source, f, to, cutoff > 0 ? 'lowpass' : 'bandpass', cutoff || 0.69)
      source.start(begin, Math.random())
      source.stop(end)
    } else {
      const source = a.createOscillator()
      source.type = type
      source.frequency.setValueAtTime(f, begin)
      source.frequency.exponentialRampToValueAtTime(to, end)
      if (cutoff) filter(source, cutoff, cutoff * 0.52, 'lowpass')
      else source.connect(gain)
      source.start(begin)
      source.stop(end)
    }
  }
  fire(g: Gun, game?: Game, mounted = false) {
    const k = GUNS.indexOf(g)
    const ctx = this.ctx
    if (!ctx || this.prefs.muted) return
    if (!this.shots) {
      this.tone('noise', 3500, 120, 0.26, 0.72)
      this.tone('sine', 185, 46, 0.18, 0.42)
      return
    }
    const voice = ctx.createBufferSource()
    voice.buffer = this.shots[k]
    const dry = ctx.createGain()
    dry.gain.value = mounted ? 0.43 : 0.76
    voice.connect(dry).connect(this.bus)
    let indoor = false
    if (game) {
      voice.playbackRate.value = 0.966 + Math.random() * 0.068
      if (mounted) voice.playbackRate.value *= 0.806
      if (g.id === 'gale') voice.playbackRate.value *= 0.88 + 0.19 * game.spin
      indoor = surfaceAt(game, game.player) === 'lobby'
    }
    if (indoor) dry.connect(this.room)
    this.mix?.gun(g, voice.playbackRate.value, indoor ? this.room : undefined)
    voice.start()
    if (g.id === 'arc' || g.id === 'storm') {
      for (let i = 0; i < 4; i++) this.tone('sawtooth', 1850 + i * 300, 84, 0.105, 0.11, i * 0.03)
    }
    if (g.id === 'flare') this.tone('noise', 290, 870, 0.44, 0.61, 0, 0, false, 0.045)
    if (g.id === 'echo' && game && game.ammo.rounds % 5 === 0) this.tone('sine', 845, 84, 0.41, 0.32, 0.021)
    if (g.id === 'rocket' || g.id === 'swarm') {
      this.tone('noise', 350, 3200, 0.48, 0.47, 0.025)
      this.tone('sine', 198, 38, 0.39, 0.52)
    }
    if (g.id === 'void') this.tone('triangle', 86, 510, 0.63, 0.23)
    if (g.id === 'prism') this.tone('sine', 810, 1260, 0.095, 0.135)
    if (g.id === 'magnum' && game?.ammo.rounds === 0) this.tone('triangle', 1250, 178, 0.41, 0.32, 0.035)
    if (g.id === 'whiteout') this.tone('noise', 1280, 5490, 0.42, 0.36, 0.04)
  }
  private mix?: Mix
  engine(car?: Car, g?: Game) {
    this.foley?.rescue(this.prefs.muted ? undefined : g)
    this.mix?.traffic(this.prefs.muted ? undefined : g)
    this.mix?.engine(this.prefs.muted ? undefined : car)
  }
  play(name: Sfx, k = 1, pan = 0) {
    if (!this.ctx || this.prefs.muted) return
    if (this.mix?.effect(name, k, pan)) {
      if (
        [
          'ignition',
          'select',
          'wave',
          'loaded',
          'swap',
          'reload',
          'door',
          'growl',
          'boss',
          'snarl',
          'howl',
          'swing',
          'gear',
          'horn',
          'charge',
          'spit',
          'inhale',
          'pounce',
          'lost',
          'clear',
          'victory',
        ].includes(name)
      )
        return
      k *= 0.42
    }
    const t = (w: Wave, f: number, to: number, l: number, v: number, d = 0, a = 0.003, cut = 0) =>
      this.tone(w, f, to, l, v * k, d, pan, false, a, cut)
    switch (name) {
      case 'ignition':
        t('sawtooth', 41, 130, 0.36, 0.36, 0, 0.06, 365)
        t('noise', 616, 162, 0.29, 0.34)
        t('triangle', 142, 44, 0.51, 0.46, 0.19)
        break
      case 'crash':
        t('noise', 2450, 110, 0.45, 0.82)
        t('sine', 160, 31, 0.41, 0.89)
        t('square', 290, 48, 0.28, 0.32, 0.03, 0.002, 420)
        break
      case 'swing':
        t('noise', 231, 1462, 0.29, 0.31, 0, 0.094)
        break
      case 'chop':
      case 'crack':
        t('noise', 3020, 273, 0.177, 0.59)
        t('sine', 203, 49, 0.24, 0.67)
        t('triangle', name === 'crack' ? 533 : 115, 76, 0.22, 0.36)
        if (name === 'chop') t('sine', 1161, 863, 0.285, 0.108, 0.033)
        break
      case 'bolt':
        t('sine', 765, 1350, 0.11, 0.18)
        break
      case 'select':
        t('triangle', 440, 621, 0.136, 0.19)
        t('sine', 829, 659, 0.152, 0.14, 0.047)
        break
      case 'door':
        t('noise', 1840, 360, 0.27, 0.26, 0, 0.036)
        t('triangle', 178, 90, 0.108, 0.116, 0.134)
        t('noise', 638, 180, 0.104, 0.27, 0.135)
        break
      case 'rung':
        t('noise', 1547, 257, 0.12, 0.34)
        t('sine', 612, 552, 0.161, 0.08, 0.01)
        break
      case 'jump':
        t('noise', 310, 1680, 0.54, 0.24, 0, 0.08)
        t('sine', 130, 67, 0.21, 0.28)
        break
      case 'land':
        t('noise', 620, 73, 0.32, 0.58)
        t('sine', 114, 42, 0.3, 0.3)
        break
      case 'dash':
        t('noise', 220, 2510, 0.394, 0.513)
        t('sine', 208, 54, 0.293, 0.32)
        break
      case 'pump':
        t('noise', 2750, 250, 0.18, 0.44)
        t('triangle', 275, 97, 0.086, 0.22, 0.018)
        t('noise', 760, 3710, 0.146, 0.48, 0.118)
        t('sine', 258, 114, 0.09, 0.22, 0.169)
        break
      case 'reload':
      case 'swap':
        t('noise', 2362, 510, 0.145, 0.41)
        t('triangle', 246, 77, 0.161, 0.2, 0.009)
        t('noise', 3452, 781, 0.097, 0.34, 0.108)
        if (name === 'reload') t('noise', 270, 2317, 0.251, 0.19, 0.316)
        break
      case 'loaded':
        t('noise', 5230, 670, 0.21, 0.42)
        t('square', 231, 155, 0.072, 0.116)
        t('sine', 682, 617, 0.089, 0.13, 0.047)
        break
      case 'empty':
        t('triangle', 151, 84, 0.148, 0.21)
        t('noise', 3270, 972, 0.079, 0.29)
        break
      case 'crit':
      case 'hit':
        if (this.ctx.currentTime - this.hitClock < 0.045) return
        this.hitClock = this.ctx.currentTime
        t('noise', 1420, 218, 0.16, 0.42, 0.02)
        if (name === 'crit') {
          t('sine', 1450, 1140, 0.19, 0.19, 0.03)
          t('sine', 2170, 1990, 0.21, 0.1, 0.061)
          t('noise', 5670, 1180, 0.09, 0.34, 0.052)
        } else {
          t('sine', 197, 65, 0.17, 0.25, 0.029)
          t('triangle', 473, 202, 0.12, 0.13, 0.052)
        }
        break
      case 'dead':
      case 'combo':
        t('noise', 502, 173, 0.361, 0.58)
        t('triangle', 369, 76, 0.214, 0.32)
        if (name === 'combo')
          for (let i = 0; i < 3; i++) t('sine', 425 + i * 185, 416 + i * 181, 0.31, 0.22, 0.049 * i)
        break
      case 'search':
        t('noise', 3400, 290, 0.23, 0.38)
        t('triangle', 246, 79, 0.15, 0.3, 0.024)
        for (let i = 0; i < 3; i++) t('sine', 580 + i * 228, 580 + i * 228, 0.33, 0.16, 0.09 + i * 0.065)
        break
      case 'pickup':
        t('sine', 642, 684, 0.239, 0.223)
        t('sine', 920, 999, 0.289, 0.22, 0.091)
        break
      case 'slam':
      case 'boom':
        t('noise', 2067, 75, 1.1, 0.77, 0, 0.004, 1.24)
        t('sine', 134, 24, 0.92, 0.83)
        t('noise', 472, 92, 0.72, 0.37, 0.057)
        break
      case 'ricochet':
        t('triangle', 1415, 383, 0.26, 0.21)
        t('noise', 3241, 1731, 0.21, 0.36)
        break
      case 'growl':
      case 'boss':
        for (let j = 0; j < 4; j++) {
          const base = (name === 'boss' ? 32 : 48) + Math.random() * 15
          t('sawtooth', base * (1 + j * 0.32), base * 0.88, 1.41, 0.14, j * 0.039, 0.241, 478 + j * 54)
        }
        t('noise', 581, 121, 1.63, 0.39, 0, 0.21)
        break
      case 'spit':
        t('noise', 910, 91, 0.56, 0.43)
        t('triangle', 280, 840, 0.134, 0.23)
        break
      case 'inhale':
        // The rising pair separates a Siren's warning from the Leaper's rasp.
        t('noise', 530, 2940, 0.97, 0.35, 0, 0.41)
        for (const n of [1, 1.023]) {
          t('sawtooth', 179 * n, 491 * n, 0.99, 0.088, 0, 0.57, 1350)
          t('triangle', 354 * n, 879 * n, 0.84, 0.042, 0.12, 0.53)
        }
        break
      case 'snarl':
        for (const d of [0, 0.19]) {
          t('noise', 2100, 460, 0.38, 0.28, d, 0.04)
          t('sawtooth', 88 + d * 65, 52, 0.44, 0.14, d, 0.075, 1120)
          t('sawtooth', 131 + d * 83, 58, 0.37, 0.11, d + 0.01, 0.064, 765)
        }
        break
      case 'howl':
        for (const n of [1, 1.027, 1.5]) {
          t('sawtooth', 486 * n, 177 * n, 1.04, 0.119, 0, 0.061, 1640)
          t('triangle', 247 * n, 513 * n, 0.42, 0.084, 0, 0.073)
        }
        t('noise', 1640, 350, 0.88, 0.5, 0.031, 0.076)
        break
      case 'pounce':
        t('noise', 2790, 218, 0.45, 0.36, 0, 0.033)
        t('sawtooth', 367, 61, 0.53, 0.27, 0.05, 0.06, 860)
        break
      case 'rattle':
        for (let j = 0; j < 5; j++) t('noise', 2440, 451, 0.13, 0.38, 0.042 * j)
        t('triangle', 286, 740, 0.48, 0.16)
        break
      case 'roots':
        t('noise', 155, 2140, 1.17, 0.66, 0, 0.54)
        for (let j = 0; j < 3; j++) t('sawtooth', 47 + j * 8, 107 + j * 11, 1.2, 0.13, 0.013 * j, 0.46, 410)
        break
      case 'beat':
        for (let j = 0; j < 3; j++) {
          t('sine', 160 + 60 * j, 51, 0.42, 0.53, j * 0.32)
          t('triangle', 824, 582, 0.28, 0.18, j * 0.32)
        }
        break
      case 'mend':
        for (const d of [0, 0.191]) t('sine', 570, 1112, 0.43, 0.18, d, 0.078)
        break
      case 'charge':
        t('sawtooth', 62, 174, 0.83, 0.27, 0, 0.36, 840)
        t('noise', 134, 790, 0.71, 0.28, 0, 0.29)
        break
      case 'hurt':
        t('noise', 430, 105, 0.52, 0.57)
        t('sawtooth', 137, 47, 0.48, 0.34, 0.015, 0.021, 486)
        t('sine', 54, 46, 0.57, 0.54)
        break
      case 'lost':
      case 'victory':
      case 'clear':
      case 'wave': {
        const notes =
          name === 'lost'
            ? [220, 185, 147, 110]
            : name === 'victory'
              ? [220, 330, 440, 554, 660, 880]
              : name === 'clear'
                ? [277, 330, 415, 554]
                : [110, 147, 165]
        notes.forEach((f, i) => {
          t('triangle', f, f, 0.76, 0.31, i * 0.112, 0.025)
          t('sine', f / 2, f / 2, 1.172, 0.282, i * 0.112)
          t('sine', f * 2.007, f * 2, 0.51, 0.091, i * 0.112 + 0.052)
        })
      }
    }
  }
  event(e: GameEvent, g: Game) {
    if (this.prefs.muted) return
    if (e.type === 'foot') this.foley?.step(e, g, this.prefs.footsteps)
    else if (e.type === 'ping') {
      const dx = e.p.x - g.player.x,
        dz = e.p.z - g.player.z
      const d = Math.hypot(dx, dz, g.player.y - e.p.y)
      if (d > 30) return
      const pan = clamp((dx * Math.cos(g.cameraYaw) - dz * Math.sin(g.cameraYaw)) / (d || 1), -0.9, 0.9)
      const level = clamp(8 / (d + 1), 0, 1) * (1 - d / 30) * (g.arena.visible(g.eye, e.p) ? 1 : 0.28)
      this.mix?.ping(level, pan)
    } else if (e.type === 'voice') this.foley?.voice(e.key, e.z, g)
    else if (e.type === 'crash') this.mix?.impact(e.hit, g)
    else if (e.type === 'shot') this.fire(e.gun, g, e.mounted)
    else if (e.type === 'sound') {
      // The pump cue includes its own timed metallic accents. The synth is a fallback.
      if (e.name === 'pump' && this.shots) return
      let pan = 0,
        k = 1
      if (e.p) {
        const p = g.player,
          d = dist(e.p, p)
        pan = clamp(
          ((e.p.x - p.x) * Math.cos(g.cameraYaw) - (e.p.z - p.z) * Math.sin(g.cameraYaw)) / (d || 1),
          -0.94,
          0.94,
        )
        k = clamp(7 / (d + 2), 0.18, 1)
      }
      if (e.name === 'crash' && g.vehicle && !g.race) k *= 0.21 + 0.86 * g.vehicle.damage.shock
      this.play(e.name, k, pan)
    }
  }
  // An eight-bar minor-key vamp with a second, faster layer for later waves.
  score(wave = 0) {
    const a = this.ctx
    if (!a || this.mix?.driving || this.prefs.muted || !this.prefs.music || a.state !== 'running') return
    const step = 60 / (wave === 0 ? 80 : bossWave(wave) ? 128 : 101 + Math.min(14, wave * 2)) / 4
    if (this.last < a.currentTime - 0.15) this.last = a.currentTime
    while (this.last < a.currentTime + 0.106) {
      const j = this.tick++,
        t = j % 16,
        b = Math.floor(j / 16) % 8
      const root = [55, 55, 41.203, 41.203, 49, 49, 36.708, 41.203][b]
      const when = this.last - a.currentTime + 0.012
      const scale = (n: number) => root * 2 ** (n / 12)
      if (t === 0) {
        for (const interval of [0, 7, b === 2 || b === 3 || b === 4 || b === 5 || b === 7 ? 16 : 15]) {
          const f = scale(interval + 12)
          this.tone(
            'sawtooth',
            f,
            f * 0.995,
            step * 27,
            0.129,
            when,
            (interval - 6) * 0.071,
            true,
            step * 3,
            470,
          )
          this.tone('sine', f, f * 1.002, step * 28, 0.073, when, -0.21, true, step * 3.1)
        }
      }
      if (t % 2 === 0) {
        this.tone('triangle', root * 1.04, root, step * 2.91, t % 4 ? 0.24 : 0.39, when, 0, true)
        this.tone('sawtooth', root * 2, root * 1.99, step * 2, 0.176, when, 0, true, 0.009, 263)
      }
      if ((wave > 0 || j % 2 === 0) && (t % 2 === 0 || wave >= 4) && t !== 14) {
        const f = scale([12, 19, 24, 27, 24, 19, 24, 31][(j >> 1) % 8] + 12)
        this.tone('triangle', f, f * 1.001, step * 3.51, 0.082, when, Math.sin(j) * 0.53, true, 0.013)
        this.tone('sine', f, f, step * 3.4, 0.049, when + step * 2.97, Math.cos(j) * 0.56, true, 0.021)
      }
      if (wave) {
        if (t % 4 === 0) {
          this.tone('sine', 128, 36, 0.346, 0.73, when, 0, true)
          if (t % 8 === 4) this.tone('noise', 2368, 534, 0.38, 0.231, when, 0.092, true, 0.003, 1)
        }
        if (t % 2 === 0 || wave >= 4)
          this.tone(
            'noise',
            8676,
            5844,
            t % 4 === 2 ? 0.195 : 0.11,
            t % 4 === 2 ? 0.137 : 0.069,
            when,
            -0.14,
            true,
          )
      }
      this.last += step
    }
  }
}
