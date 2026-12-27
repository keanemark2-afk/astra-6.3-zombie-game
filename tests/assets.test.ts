import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GUNS } from '../src/content'
import { meleeWeapons } from '../src/melee'
import { cues } from '../src/cues'

test('the offline catalog has an individual image for every gun and melee weapon', () => {
  const art = JSON.parse(readFileSync('art/weapons.json', 'utf8'))
  const ids = [...GUNS.map((g) => g.id), ...meleeWeapons.map((tool) => tool.kind)]
  assert.deepEqual(Object.keys(art).sort(), ids.sort())
  assert.equal(new Set(Object.values(art)).size, ids.length)
  for (const id of ids) {
    const [type, data] = art[id].split(',')
    assert.equal(type, 'data:image/webp;base64', id)
    const image = Buffer.from(data, 'base64')
    assert.equal(image.toString('ascii', 8, 12), 'WEBP', id)
    assert.equal(image.readUInt32LE(4) + 8, image.length, id)
  }
})

test('every Route 9 cue is complete, audible and has headroom at its loop or fade boundary', () => {
  const wav = readFileSync('audio/route9.wav')
  assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ')
  assert.equal(wav.readUInt16LE(20), 1)
  assert.equal(wav.readUInt16LE(22), 1)
  assert.equal(wav.readUInt16LE(34), 16)
  const rate = wav.readUInt32LE(24)
  assert.equal(wav.toString('ascii', 36, 40), 'data')
  assert.equal(wav.readUInt32LE(40), wav.length - 44)
  const pcm = wav.subarray(44)
  const loops = new Set(['idle', 'pull', 'redline', 'road', 'skid'])
  let cursor = 0
  for (const [name, [start, duration]] of Object.entries(cues)) {
    const first = Math.round(start * rate),
      end = first + Math.round(duration * rate)
    assert.equal(first, cursor, name)
    assert.ok(end * 2 <= pcm.length, name)
    let energy = 0,
      peak = 0
    for (let i = first; i < end; i++) {
      const sample = pcm.readInt16LE(2 * i) / 32768
      peak = Math.max(peak, Math.abs(sample))
      energy += sample * sample
    }
    assert.ok(peak < 0.99 && Math.sqrt(energy / (end - first)) > 0.025, name)
    const a = pcm.readInt16LE(2 * first),
      b = pcm.readInt16LE(2 * (end - 1))
    if (loops.has(name)) assert.ok(Math.abs(a - b) / 32768 < 0.12, name)
    else assert.ok(a === 0 && b === 0, name)
    cursor = end
  }
  assert.equal(cursor * 2, pcm.length)
})
