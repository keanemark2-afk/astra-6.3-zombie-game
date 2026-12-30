// Render the alternate arcade cues into a copy of the Audacity mix.
// Each recipe is synthesized from a fixed seed, so rerunning this is idempotent.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { GUNS } from '../src/content.ts'
import { rng, TAU } from '../src/math.ts'
let wav = readFileSync('audio/shots.wav')
const start = wav.indexOf('data') + 8,
  rate = wav.readUInt32LE(24)
assert.equal(rate, 44100)
if ([28, 31].includes((wav.length - start) / (2 * rate))) {
  wav = Buffer.concat([wav, Buffer.alloc(GUNS.length * 2 * rate - (wav.length - start))])
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.writeUInt32LE(wav.length - start, start - 4)
}
assert.equal(wav.length - start, GUNS.length * 2 * rate)
// Bass, midrange, decay, early reflections, pitch of the metal accents
const styles = {
  swift: [116, 418, 0.037, 0.027, 1990],
  glacier: [77, 329, 0.088, 0.065, 1424],
  halo: [146, 285, 0.031, 0.033, 1557],
  lance: [57, 206, 0.129, 0.079, 974],
  coyote: [85, 311, 0.082, 0.091, 1293],
  breach: [48, 135, 0.13, 0.037, 681],
  volta: [123, 338, 0.043, 0.058, 1708],
  eagle: [93, 325, 0.068, 0.039, 1472],
  pump: [62, 187, 0.119, 0.067, 913],
  riot: [69, 205, 0.098, 0.052, 790],
  twin: [51, 141, 0.135, 0.094, 705],
  drum: [91, 251, 0.063, 0.051, 790],
  whiteout: [78, 255, 0.084, 0.058, 1243],
  storm: [58, 171, 0.092, 0.086, 1381],
  ember: [65, 146, 0.116, 0.079, 895],
}
for (const [index, g] of GUNS.entries()) {
  const style = styles[g.id]
  if (!style) continue
  const [bass, mid, len, slap, metal] = style
  const eagle = g.id === 'eagle'
  const random = rng(233017 * index + 705)
  const dry = new Float32Array(rate)
  const noise = (at, gain, lo, hi, decay, rise = 0.0002) => {
    let a = 0,
      b = 0
    for (let i = Math.round(at * rate), j = 0; i < rate && j < decay * rate * 7; i++, j++) {
      const t = j / rate
      a += (random() * 2 - 1 - a) * (1 - Math.exp((-TAU * hi * (0.26 + 0.74 * Math.exp(-t / decay))) / rate))
      b += (a - b) * (1 - Math.exp((-TAU * lo) / rate))
      dry[i] += gain * (a - b) * Math.min(1, t / rise) * Math.exp(-t / decay)
    }
  }
  const tone = (at, gain, hz, drop, decay, sweep = 0.008) => {
    for (let i = Math.round(at * rate), j = 0; i < rate && j < decay * rate * 7; i++, j++) {
      const t = j / rate
      dry[i] +=
        gain *
        Math.sin(TAU * (hz * t + drop * sweep * (1 - Math.exp(-t / sweep)))) *
        Math.min(1, t / 0.00023) *
        Math.exp(-t / decay)
    }
  }
  function snap(at, level, hz) {
    noise(at, level, 1800, 15100, 0.004)
    noise(at + 0.0016, level * 1.9, 450, 4300, 0.008)
    for (const ratio of [1, 1.77, 3.17, 4.2]) tone(at, (level * 0.098) / ratio, hz * ratio, hz * 0.05, 0.042)
  }
  // Percussive onset. Scatter the secondary impacts across the first 40 ms.
  snap(0, 3.2, metal)
  noise(0.0006, 6, 490, eagle ? 8900 : 5400, eagle ? 0.012 : 0.021)
  tone(0.001, 1.16, bass, 520, len * 0.77, 0.0058)
  tone(0.003, 1.08, bass * 1.9, 230, len * 0.48)
  tone(0.002, 0.68, mid, 125, len * 0.53)
  for (let i = 0; i < (eagle ? 3 : 9); i++) {
    const offset = 0.003 + random() * (eagle ? 0.012 : 0.037)
    noise(offset, 3.55, 90, mid * (1.3 + random() * 1.9), len * (0.52 + 0.28 * random()), 0.0014)
  }
  noise(0.008, 2.6, 220, eagle ? 4100 : 2300, len * 0.57, 0.003)
  if (eagle) {
    snap(0.018, 1.4, metal * 0.77)
    snap(0.054, 0.89, metal * 0.62)
    tone(0.006, 0.21, 1924, 74, 0.061)
    noise(0.076, 0.98, 580, 4120, 0.064)
    snap(0.093, 0.44, 1614)
    tone(0.024, 0.068, 1270, 26, 0.094)
  } else {
    noise(0.03, 3.84, 52, 612, len, 0.008)
    if (g.id === 'halo') tone(0.004, 0.39, 532, 368, 0.058)
    if (g.id === 'glacier') for (const u of [0, 1, 2]) tone(0.013 * u, 0.33, 1310 + u * 530, 403, 0.094)
    if (g.id === 'lance') {
      tone(0.003, 0.74, 113, 2291, 0.21, 0.054)
      snap(0.28, 0.79, 891)
    }
    if (g.id === 'swift') snap(0.032, 0.6, 1480)
    if (g.id === 'volta') tone(0.008, 0.5, 818, 1832, 0.083, 0.052)
    if (g.id === 'coyote') {
      snap(0.182, 1.2, 1095)
      snap(0.239, 0.97, 747)
    }
    if (g.id === 'breach') noise(0.055, 1.66, 122, 1650, 0.151, 0.013)
    if (g.id === 'twin') snap(0.021, 1.84, metal * 0.73)
    if (g.id === 'ember') noise(0.079, 1.8, 60, 1530, 0.132, 0.013)
    if (g.pump) {
      for (const [j, t] of (g.id === 'pump' ? [0.282, 0.473] : [0.226, 0.387]).entries()) {
        const hz = j ? metal * 0.7 : metal
        noise(t, 0.89, 550, 7810, 0.024, 0.005)
        for (let i = 0; i < 5; i++) snap(t + i * 0.006, 0.22, hz * (0.76 + i * 0.056))
        snap(t + 0.032, 1.05, hz)
        snap(t + 0.041, 0.37, 1.3 * hz)
        tone(t + 0.032, 0.34, hz * 0.22, 132, 0.018)
      }
    }
  }
  const direct = dry.map((x) => Math.tanh(0.64 * x))
  const out = direct.slice()
  for (let bounce = 0; bounce < 75; bounce++) {
    const delay = bounce === 0 ? slap : bounce === 1 ? slap * 2.23 : 0.024 + random() * 0.46
    const n = Math.floor(delay * rate)
    const gain =
      (bounce === 0 ? 0.49 : bounce === 1 ? 0.32 : 0.103) *
      Math.exp(-delay / (eagle ? 0.216 : len * 1.95)) *
      (random() > 0.5 ? 1 : -1)
    let low = 0
    for (let i = n; i < rate; i++) {
      low += (direct[i - n] - low) * (bounce === 0 ? 0.59 : 0.21)
      out[i] += low * gain
    }
  }
  let dc = 0,
    peak = 0
  for (let i = 0; i < rate; i++) {
    dc += (out[i] - dc) * 0.005
    out[i] = Math.tanh(0.91 * (out[i] - dc)) * Math.min(1, (rate - i - 1) / 5500)
    peak = Math.max(peak, Math.abs(out[i]))
  }
  const off = start + index * rate * 2
  out.forEach((x, i) => wav.writeInt16LE(Math.round((x * 29490) / peak), off + i * 2))
  if (eagle || g.id === 'pump') {
    const sample = Buffer.concat([wav.subarray(0, start), wav.subarray(off, off + rate * 2)])
    sample.writeUInt32LE(sample.length - 8, 4)
    sample.writeUInt32LE(rate * 2, start - 4)
    writeFileSync('previews/' + (eagle ? 'desert-eagle' : 'pump-shotgun') + '.wav', sample)
  }
}
writeFileSync('audio/shots.wav', wav)
