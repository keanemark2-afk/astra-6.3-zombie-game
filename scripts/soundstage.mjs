import { mkdirSync, writeFileSync } from 'node:fs'
import { GUNS } from '../src/content.ts'
import { rng, TAU as tau } from '../src/math.ts'
// Dry source tracks for the editable Audacity project. Run with node --import tsx.
// All sounds are procedural. Leave the mix, channel EQ and master gain to Audacity.
const destination = '.test/soundstage/'
mkdirSync(destination, { recursive: true })
const rate = 44100
const dry = new Float32Array(GUNS.length * rate),
  wet = new Float32Array(dry.length)
const bass = new Float32Array(dry.length),
  details = new Float32Array(dry.length)
const names = []
// Centre frequency, body duration, wash, brightness, snap, relative peak.
const recipes = {
  rattler: [96, 0.042, 0.094, 4700, 1, 0.89],
  ace: [78, 0.073, 0.16, 3500, 0.96, 1],
  riot: [60, 0.098, 0.18, 2600, 0.86, 1],
  buzz: [141, 0.025, 0.052, 7100, 0.92, 0.78],
  trident: [112, 0.031, 0.082, 5700, 1.13, 0.84],
  needle: [69, 0.075, 0.22, 5500, 1.36, 1],
  gale: [99, 0.029, 0.06, 4100, 0.93, 0.82],
  arc: [103, 0.062, 0.142, 4200, 0.66, 0.93],
  frost: [87, 0.07, 0.15, 3200, 0.68, 0.9],
  flare: [69, 0.053, 0.067, 900, 0.13, 0.78],
  nova: [53, 0.142, 0.189, 1660, 0.5, 1],
  razor: [118, 0.064, 0.127, 4400, 0.46, 0.9],
  service: [114, 0.045, 0.104, 5050, 1.22, 0.94],
  twin: [57, 0.103, 0.18, 2030, 1.14, 1],
  drum: [79, 0.059, 0.11, 3030, 1, 0.96],
  ember: [67, 0.094, 0.162, 2310, 0.87, 1],
  rocket: [58, 0.09, 0.18, 1450, 0.58, 1],
  swarm: [81, 0.068, 0.153, 2380, 0.9, 0.96],
  leech: [95, 0.043, 0.094, 3450, 0.88, 0.92],
  echo: [127, 0.037, 0.071, 4450, 0.81, 0.8],
  comet: [82, 0.063, 0.116, 4100, 1.02, 0.94],
  storm: [65, 0.104, 0.19, 3110, 1, 1],
  void: [51, 0.145, 0.205, 1400, 0.38, 0.97],
  prism: [172, 0.036, 0.053, 4120, 0.25, 0.72],
  pump: [62, 0.089, 0.187, 3210, 1.27, 1],
  eagle: [78, 0.081, 0.156, 4410, 1.66, 1],
  magnum: [61, 0.104, 0.214, 2840, 1.22, 1],
  whiteout: [76, 0.084, 0.169, 2700, 1.07, 0.98],
}
for (const [k, { id, name }] of GUNS.entries()) {
  names.push(name)
  const rand = rng(53973 + k * 1879)
  const [pitch, body, tail, cut, snap, level] = recipes[id]
  const [strike, sub, metal, room] = [dry, bass, details, wet].map((data) =>
    data.subarray(k * rate, (k + 1) * rate),
  )
  let s = strike
  const range = (a, b) => a + (b - a) * rand()
  function noise(start, amp, len, hz, lo, rise = 0.00055) {
    let lp = 0,
      base = 0
    for (let n = Math.round(start * rate), i = 0; n < s.length && i < rate * len * 8; n++, i++) {
      const t = i / rate
      lp +=
        (1 - Math.exp((-tau * hz * (0.29 + 0.71 * Math.exp(-t / (len * 0.71)))) / rate)) * (rand() * 2 - 1 - lp)
      base += (1 - Math.exp((-tau * lo) / rate)) * (lp - base)
      s[n] += amp * (lp - base) * (1 - Math.exp(-t / rise)) * Math.exp(-t / len)
    }
  }
  function tone(start, amp, len, hz, end = hz, glide = 0.007, rise = 0.0005) {
    for (let n = Math.round(start * rate), i = 0; n < s.length && i < rate * len * 8; n++, i++) {
      const t = i / rate
      s[n] +=
        amp *
        Math.sin(tau * (end * t + (hz - end) * glide * (1 - Math.exp(-t / glide)))) *
        (1 - Math.exp(-t / rise)) *
        Math.exp(-t / len)
    }
  }
  function clink(t, amount, pitch) {
    noise(t, amount, 0.0052, 12200, 570, 0.00008)
    noise(t + 0.003, amount * 0.97, 0.009, 2300, 250, 0.00013)
    for (const f of [1, 2.13, 3.71, 6.22])
      tone(t, (amount * 0.117) / f ** 0.4, 0.014, pitch * f, pitch * 0.94 * f, 0.003, 0.00009)
  }
  // Bright leading edge, two overlapping low-mid impacts, and a short pressure pulse.
  noise(0, 2.18 * snap, 0.0048, 15400, 1500, 0.000095)
  noise(0.00038, 2.63 * snap, 0.012, cut * 1.48, 520, 0.00017)
  noise(0.00087, 3.37, body * 0.79, cut, 190)
  noise(0.0031, 4.63, body * 1.13, cut * 0.255, 47, 0.0017)
  // A first return from the pavement, followed by a slightly irregular chesty impact.
  noise(0.009 + rand() * 0.009, 2.6, body * 0.62, cut * 0.53, 104, 0.0004)
  s = sub
  noise(0.0037, 5.7, body * 0.94, 420, 55, 0.0021)
  tone(0.00026, 0.58, body * 0.58, pitch * 3.51, pitch * 1.12, 0.004)
  tone(0.001, 0.43, body * 0.96, pitch * 1.54, pitch * 0.8, 0.016)
  tone(0.005, 0.24, body * 0.76, pitch, pitch * 0.65, 0.024)
  if (id === 'eagle') {
    // Separate fast crack and lower, asymmetric boom with a short, muted ring.
    tone(0.0001, 0.92, 0.041, 272, 92, 0.006, 0.0002)
    tone(0.008, 0.69, 0.062, 121, 49, 0.022)
    noise(0.006, 8.2, 0.059, 287, 38, 0.001)
    s = strike
    noise(0.0002, 3.5, 0.0027, 18800, 2020, 0.00005)
    noise(0.005, 4.3, 0.021, 7100, 760, 0.00019)
    noise(0.019, 4.1, 0.038, 2140, 170, 0.0007)
    s = metal
    clink(0.014, 1.26, 945)
    clink(0.058, 1.31, 525)
    clink(0.083, 0.97, 771)
    for (const f of [1961, 2735, 4380]) tone(0.071, 0.046, 0.048, f)
    noise(0.099, 1.24, 0.036, 3350, 420, 0.0011)
  }
  if (id === 'magnum') {
    tone(0.005, 1.02, 0.102, 148, 52, 0.019)
    s = strike
    noise(0.026, 5.3, 0.061, 1450, 60)
    noise(0.053, 2.3, 0.043, 3900, 720)
    s = metal
    clink(0.035, 0.93, 656)
    for (const f of [864, 1425, 3411]) tone(0.028, 0.041, 0.079, f)
  }
  s = metal
  const wide = ['riot', 'twin', 'ember', 'drum', 'storm', 'pump', 'whiteout'].includes(id)
  if (wide) {
    for (let i = 0; i < 12; i++)
      noise(0.004 + rand() ** 2 * 0.043, 1.3, range(0.011, 0.027), range(2000, 10200), 480)
    if (id === 'twin') {
      noise(0.016, 3.38, 0.032, 3600, 360)
      tone(0.019, 0.58, 0.085, 178, 54, 0.007)
    }
    if (id === 'pump' || id === 'whiteout') {
      noise(0.013, 4.25, 0.039, 2010, 184)
      clink(0.062, 1.31, 728)
    } else if (id === 'riot') {
      for (let t of [0.287, 0.411]) {
        noise(t, 1.21, 0.022, 3520, 740)
        clink(t + 0.046, 1.24, 390)
        clink(t + 0.057, 0.84, 620)
      }
    } else {
      clink(0.084, 0.79, 710)
      clink(0.13, 1.15, 401)
    }
  }
  if (k < 7 || id === 'service' || id === 'leech' || id === 'echo' || id === 'comet') {
    if (!wide) {
      const click = Math.min(0.048, body * 0.9)
      clink(click, 0.72 + snap * 0.18, range(670, 970))
      clink(click + body * 0.52, 0.88, range(410, 478))
    }
    if (['ace', 'service', 'needle'].includes(id)) {
      const t = id === 'needle' ? 0.354 : id === 'ace' ? 0.19 : 0.155
      noise(t, 0.45, 0.011, 6000, 2300)
      for (const f of [2490, 4280, 5770]) {
        tone(t, 0.027, 0.039, f)
        tone(t + 0.073, 0.013, 0.025, f)
      }
    }
  }
  if (id === 'trident') tone(0.004, 0.157, 0.032, 1890, 545, 0.01)
  if (id === 'needle') {
    noise(0.034, 2.41, 0.073, 1550, 48)
    tone(0.011, 0.16, 0.081, 3800, 280, 0.034)
  }
  if (['arc', 'storm'].includes(id)) {
    for (let i = 0; i < 14; i++) {
      const t = rand() ** 2 * 0.264
      noise(t, 1.32, 0.007, 10500, 2400)
      tone(t, 0.17, 0.027, range(1600, 4800), range(150, 461), 0.006)
    }
    tone(0.001, 0.38, 0.11, 1090, 130, 0.023)
  }
  if (id === 'frost' || id === 'whiteout') {
    for (let j = 0; j < 15; j++) {
      const f = range(1150, 4710),
        t = 0.02 + rand() ** 2 * 0.29
      tone(t, 0.058, 0.083, f, f * 1.08, 0.05)
      noise(t, 0.47, 0.013, 12400, 3900)
    }
    tone(0.001, 0.32, 0.14, 1750, 539, 0.074)
  }
  if (id === 'flare' || id === 'ember' || id === 'rocket' || id === 'swarm') {
    const len = id === 'flare' ? 0.065 : 0.159
    noise(0.018, 6, len, 1080, 70, 0.015)
    noise(0.029, 2.3, len, 3100, 530, 0.028)
    for (let i = 0; i < 21; i++) noise(0.024 + rand() * len * 3, 0.51, 0.003, 9650, 1720)
    if (id === 'swarm' || id === 'rocket') {
      for (let t of id === 'swarm' ? [0.012, 0.097, 0.18] : [0.026]) {
        noise(t, 2.5, 0.031, 3600, 464)
        tone(t, 0.46, 0.103, 366, 42, 0.032)
        tone(t + 0.047, 0.092, 0.126, 299, 910, 0.197, 0.019)
      }
    }
  }
  if (id === 'nova' || id === 'void') {
    for (let i = 0; i < 5; i++) tone(0.01, 0.19, 0.143, 810 + i * 32, 60 + i * 4, 0.07)
    if (id === 'void') for (let i = 0; i < 4; i++) tone(0.07, 0.13, 0.22, 46 + i * 2, 634 + i * 13, 0.34, 0.047)
  }
  if (id === 'razor') for (let i = 1; i <= 6; i++) tone(0.007, 0.39 / i, 0.135, 98 * i, 678 * i, 0.133)
  if (id === 'gale') {
    noise(0.006, 2.84, 0.024, 2200, 240)
    tone(0.006, 0.19, 0.036, 514, 202, 0.008)
  }
  if (id === 'leech') {
    tone(0.025, 0.23, 0.11, 432, 127, 0.051)
    tone(0.056, 0.14, 0.096, 216, 470, 0.16)
  }
  if (id === 'echo') {
    tone(0.01, 0.39, 0.04, 630, 152, 0.036)
    tone(0.052, 0.23, 0.057, 780, 93, 0.044)
  }
  if (id === 'comet') {
    noise(0.028, 4.4, 0.046, 750, 80)
    tone(0.022, 0.29, 0.06, 1230, 137, 0.025)
  }
  if (id === 'prism') for (let i = 1; i <= 4; i++) tone(0.003, 0.23 / i, 0.052, 294 * i, 565 * i, 0.036)
  // Give each layer its own headroom, DC blocker and click-free cue boundaries.
  for (const [i, layer] of [strike, sub, metal].entries()) {
    let dc = 0,
      peak = 0
    for (let j = 0; j < rate; j++) {
      const x = Math.tanh(layer[j] * [0.7, 0.81, 0.62][i])
      dc += 0.0037 * (x - dc)
      layer[j] = (x - dc) * Math.min(1, (rate - 1 - j) / 6400)
      peak = Math.max(peak, Math.abs(layer[j]))
    }
    const trim = [0.42, id === 'eagle' ? 0.41 : 0.31, k < 7 || id === 'service' ? 0.14 : 0.24][i]
    const gain = (level * trim) / Math.max(0.34, peak)
    for (let j = 0; j < rate; j++) layer[j] *= gain
  }
  // Asymmetric slapback and a diffuse, darker decay. Keep short automatic cues dry.
  const direct = strike.map((x, i) => x + sub[i] * 0.74 + metal[i] * 0.52)
  for (let j = 0; j < 119; j++) {
    const t = j < 3 ? [0.026, 0.057, id === 'eagle' ? 0.092 : 0.109][j] : 0.028 + rand() * 0.67
    const delay = Math.round(t * rate)
    const a = (j < 3 ? 0.23 : 0.083) * Math.exp(-t / tail) * (rand() > 0.5 ? 1 : -1)
    let lp = 0
    for (let i = delay; i < rate; i++) {
      lp += (0.1 + 0.32 * Math.exp(-t / 0.153)) * (direct[i - delay] - lp)
      room[i] += lp * a * Math.min(1, (rate - i - 1) / 6300)
    }
  }
}
for (const [name, data] of Object.entries({ Attack: dry, Weight: bass, Texture: details, Reflections: wet })) {
  const b = Buffer.alloc(44 + data.length * 2)
  b.write('RIFF')
  b.writeUInt32LE(b.length - 8, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(rate, 24)
  b.writeUInt32LE(rate * 2, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(data.length * 2, 40)
  data.forEach((x, i) => b.writeInt16LE(Math.round(x * 32767), 44 + 2 * i))
  writeFileSync(destination + name + '.wav', b)
}
writeFileSync(destination + 'cues.json', JSON.stringify(names))
