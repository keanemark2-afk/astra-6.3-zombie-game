// Attacks resolve at the contact pose, with a single buffered follow-up.
// The combo window only opens after a hit. Whiffs break the chain.
export const moves = {
  jab: { name: 'Jab', length: 0.294, reach: 1.62, damage: 43, arc: 0.54, push: 0.74, count: 1 },
  cross: { name: 'Cross', length: 0.34, reach: 1.73, damage: 60, arc: 0.58, push: 0.93, count: 1 },
  hook: { name: 'Hook', length: 0.42, reach: 1.8, damage: 102, arc: 1.02, push: 3.7, count: 2 },
  kick: { name: 'Front kick', length: 0.49, reach: 2.02, damage: 74, arc: 0.57, push: 4.4, count: 1 },
  sweep: { name: 'Sweep', length: 0.56, reach: 2.08, damage: 94, arc: 1.14, push: 5.8, count: 3 },
  roundhouse: { name: 'Roundhouse', length: 0.64, reach: 2.3, damage: 173, arc: 1.35, push: 10.2, count: 5 },
  uppercut: { name: 'Uppercut', length: 0.55, reach: 1.82, damage: 156, arc: 0.76, push: 8.8, count: 2 },
}
export class Brawl {
  move: keyof typeof moves = 'jab'
  phase = 0
  hits = 0
  chain = ''
  window = 0
  queued = ''
  private previous = ''
  get spec() {
    return moves[this.move]
  }
  get kicking() {
    return this.move === 'kick' || this.move === 'sweep' || this.move === 'roundhouse'
  }
  get extend() {
    return (
      Math.sin(
        Math.PI * Math.min(1, this.phase < 0.42 ? this.phase / 0.84 : 0.5 + (this.phase - 0.42) / 1.16),
      ) ** 1.7
    )
  }
  reset() {
    this.hits = this.phase = this.window = 0
    this.queued = this.chain = this.previous = ''
  }
  tick(dt: number, punch: boolean, kick: boolean, impact: () => boolean, wind: () => void) {
    this.window = Math.max(0, this.window - dt)
    if (!this.window && !this.phase) {
      this.hits = 0
      this.chain = ''
    }
    const key = kick ? 'K' : punch ? 'P' : ''
    if (key && key !== this.previous && this.phase) this.queued = key
    this.previous = key
    if (!this.phase) {
      const next = this.queued || key
      if (!next) return false
      this.queued = ''
      if (this.chain.length >= 3) {
        this.chain = ''
        this.hits = 0
      }
      this.chain += next
      const n = this.chain.length
      this.move =
        next === 'K'
          ? n === 1
            ? 'kick'
            : n === 2
              ? 'sweep'
              : 'roundhouse'
          : n === 1
            ? 'jab'
            : n === 2
              ? 'cross'
              : this.chain.includes('K')
                ? 'uppercut'
                : 'hook'
      wind()
    }
    const last = this.phase
    this.phase += dt / this.spec.length
    if (last < 0.42 && this.phase >= 0.42) {
      if (impact()) {
        this.window = 1.04
        this.hits++
      } else {
        this.hits = this.window = 0
        this.chain = ''
      }
    }
    if (this.phase >= 1) this.phase = 0
    return true
  }
}
