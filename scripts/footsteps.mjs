// Isolate individual foot plants from the original Sound performances. The
// release build uses the resulting single PCM bank, never the source sessions.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const rate = 32000
const takes = {
  // Onsets in seconds. Each set includes different heel strikes, toe rolls
  // and scuffs, cut just before the transient, well clear of the next step.
  street: {
    walk: [0.374, 0.989, 2.095, 2.655, 3.15, 3.744, 4.26, 5.345],
    run: [6.79, 7.245, 7.755, 8.245, 8.705, 9.145, 9.595, 10.02, 10.49, 10.925, 11.425],
    tails: [0.31, 0.26],
  },
  wet: {
    walk: [0.22, 0.71, 1.22, 1.7, 2.196, 2.674, 3.198, 3.68, 4.207, 4.673, 5.18],
    run: [6.27, 6.759, 7.249, 7.788, 8.127, 8.559, 9.54, 10.42, 10.862, 11.328],
    tails: [0.37, 0.295],
  },
  trail: {
    walk: [0.304, 0.849, 1.42, 1.954, 3.044, 3.594, 4.14, 4.719, 5.28],
    run: [6.36, 7.514, 7.853, 8.198, 8.543, 8.888, 9.228, 9.575, 10.243, 10.575, 10.894, 11.216],
    tails: [0.355, 0.266],
  },
  // The sole and the hard floor are separate layers. Mix and shuffle them
  // independently so the landing doesn't have a fixed, repeating echo.
  rubber: {
    walk: [0.338, 1.063, 1.902, 2.672, 3.402, 4.056, 4.831, 5.535],
    run: [6.261, 6.935, 7.691, 8.306, 9.061, 9.719, 10.464, 11.182],
    tails: [0.375, 0.287],
  },
  lobby: {
    walk: [0.573, 1.174, 1.739, 2.195, 2.74, 3.315, 4.25, 4.85],
    run: [6.24, 6.596, 6.943, 7.412, 7.716, 8.081, 8.486, 8.905, 9.236, 9.638, 10.014, 10.856, 11.254],
    tails: [0.392, 0.26],
  },
}
const performance = {
  groan: [
    [0.095, 1.64],
    [3.11, 4.83],
    [6.064, 7.15],
  ],
  lunge: [
    [9.244, 9.703],
    [9.717, 10.982],
    [12.205, 12.683],
    [12.71, 13.183],
  ],
  choke: [[13.231, 14.358]],
}
function recording(file) {
  const pcm = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      '.test/sound/' + file + '.wav',
      '-ac',
      '1',
      '-ar',
      String(rate),
      '-af',
      'highpass=f=48:p=2',
      '-f',
      'f32le',
      '-',
    ],
    { maxBuffer: 16000000 },
  )
  return new Float32Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 4)
}
const output = []
function cut(data, start, end, voice = false) {
  const a = data.slice(Math.round(start * rate), Math.round(end * rate))
  let power = 0,
    peak = 0
  for (let i = 0; i < a.length; i++) {
    const fade = Math.min(
      1,
      i / (rate * (voice ? 0.018 : 0.006)),
      (a.length - 1 - i) / (rate * (voice ? 0.066 : 0.048)),
    )
    a[i] *= fade * fade * (3 - 2 * fade)
    power += a[i] * a[i]
    peak = Math.max(peak, Math.abs(a[i]))
  }
  if (peak < 0.001) throw Error('Silent cut ' + start)
  // Match energy of the impacts, retaining the original attack and decay.
  const gain = Math.min(
    0.88 / peak,
    (voice ? 0.141 : 0.099) / Math.sqrt(power / (voice ? a.length : rate * 0.28)),
  )
  const at = output.length
  for (const v of a) output.push(Math.round(v * gain * 32767))
  return [at, a.length]
}
const clips = {}
for (const [name, rows] of Object.entries(takes)) {
  const input = recording(name)
  for (const [i, gait] of ['walk', 'run'].entries()) {
    clips[name + '_' + gait] = rows[gait].map((t) => cut(input, t - 0.017, t + rows.tails[i]))
  }
}
const voice = recording('rasps')
for (const [key, cuts] of Object.entries(performance)) clips[key] = cuts.map(([a, b]) => cut(voice, a, b, true))
// Find a matching blade cycle and overlap the wrap so there is no seam
// during the hover. Keep the same cut in the bank for sound and test renders.
const rotor = recording('rotor')
const start = rate * 4,
  blend = Math.floor(rate * 0.29)
let span = 0,
  best = -Infinity
for (let dt = Math.floor(rate * 3.14); dt <= Math.floor(rate * 3.68); dt += 2) {
  let xy = 0,
    power = 0
  for (let i = start; i < start + blend; i += 6) {
    const a = rotor[i],
      b = rotor[i + dt]
    xy += a * b
    power += a * a + b * b
  }
  if (xy / power > best) {
    best = xy / power
    span = dt
  }
}
const hover = rotor.slice(start, start + span)
for (let i = 0; i < blend; i++) {
  const t = i / blend
  hover[i] = rotor[start + span + i] * (1 - t) + hover[i] * t
}
// Rotate to the quietest zero crossing instead of fading a continuous loop.
let seam = 1
for (let i = 2; i < span; i++)
  if (Math.abs(hover[i]) + Math.abs(hover[i - 1]) < Math.abs(hover[seam]) + Math.abs(hover[seam - 1])) seam = i
const peak = hover.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
clips.rotor = [[output.length, span]]
for (let i = 0; i < span; i++) output.push(Math.round((hover[(seam + i) % span] * 27500) / peak))
const wav = Buffer.alloc(44 + output.length * 2)
wav.write('RIFF')
wav.writeUInt32LE(wav.length - 8, 4)
wav.write('WAVEfmt ', 8)
wav.writeUInt32LE(16, 16)
wav.writeUInt16LE(1, 20)
wav.writeUInt16LE(1, 22)
wav.writeUInt32LE(rate, 24)
wav.writeUInt32LE(2 * rate, 28)
wav.writeUInt16LE(2, 32)
wav.writeUInt16LE(16, 34)
wav.write('data', 36)
wav.writeUInt32LE(wav.length - 44, 40)
output.forEach((v, i) => wav.writeInt16LE(v, 44 + i * 2))
writeFileSync('audio/footsteps.wav', wav)
const manifest =
  '// Generated by scripts/footsteps.mjs. Each pair is [offset, length] in PCM frames.\nexport const sampleRate = ' +
  rate +
  '\nexport const sounds = {\n' +
  Object.entries(clips)
    .map(([k, v]) => '  ' + k + ': ' + JSON.stringify(v) + ',')
    .join('\n') +
  '\n} as const\n'
writeFileSync(
  'src/foleyCues.ts',
  execFileSync('node_modules/.bin/prettier', ['--parser', 'typescript'], { input: manifest }),
)
console.log(Object.values(clips).flat().length, 'cuts', output.length / rate, 'seconds')
