import * as T from 'three'
import { clamp } from './math'
import { SHIFT_LENGTH } from './content'

// One shift moves from sundown to moonlight. The final surge brings a red moon.
export function daylight(wave: number, elapsed: number, cinema = false) {
  const waveInShift = (wave - 1) % SHIFT_LENGTH
  const fade = 1 - Math.exp(-elapsed * 0.92)
  const index = waveInShift > 0 ? waveInShift - 1 + fade : 0
  const night = cinema ? 1 : clamp(index / 3.44, 0, 1)
  const red = cinema ? 0.09 + clamp(index / 5, 0, 1) ** 2 * 0.79 : clamp(index - 4, 0, 1)
  return { night, red }
}
export function tint(c: T.Color, day: number, night: number, red: number, mix: number, alert: number) {
  return c.setHex(day).lerp(nightColor.setHex(night), mix).lerp(bloodColor.setHex(red), alert)
}
const nightColor = new T.Color(),
  bloodColor = new T.Color()
