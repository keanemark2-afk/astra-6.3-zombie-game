import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'

// Use the same mixer, panning, decoded cues and limiter that a player hears.
// The offline clock also lets us measure stereo balance without a sound device.
export async function startOffline(page, seconds) {
  await page.evaluate(async (length) => {
    await document.fonts.ready
    const ctx = new OfflineAudioContext(2, length * 48000, 48000)
    window.AudioContext = function () {
      return ctx
    }
    Object.assign(window.inspectGame().prefs, { muted: true, music: 0 })
    window.readPCM = (buffer) => {
      const l = buffer.getChannelData(0),
        r = buffer.getChannelData(1)
      const samples = new Int16Array(l.length * 2)
      for (let i = 0; i < l.length; i++) {
        samples[2 * i] = Math.min(32767, Math.max(-32767, l[i] * 32767))
        samples[2 * i + 1] = Math.min(32767, Math.max(-32767, r[i] * 32767))
      }
      const data = new Uint8Array(samples.buffer)
      let bytes = ''
      for (let i = 0; i < data.length; i += 8192) bytes += String.fromCharCode(...data.subarray(i, i + 8192))
      return btoa(bytes)
    }
  }, seconds)
}

export async function freeze(page) {
  await page.waitForFunction(() => {
    const { sound } = window.inspectGame()
    return !!(sound.mix?.loaded && sound.foley?.buffer && sound.shots)
  })
  await page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve))
    window.requestAnimationFrame = () => 0
    const { prefs, sound } = window.inspectGame()
    prefs.muted = false
    sound.settings()
  })
}

export async function foley(page) {
  const seconds = 36
  await startOffline(page, seconds)
  await page.locator('[data-action=challenges]').click()
  await page.locator('[data-action=mission][data-index="1"]').click()
  await freeze(page)
  const stats = await page.evaluate(async (seconds) => {
    const { prefs, game: g, sound, controls } = window.inspectGame()
    const ctx = sound.ctx,
      bank = sound.foley
    const p = g.player,
      enemy = g.enemies[0],
      mission = g.challenge
    const groups = {},
      levels = [],
      feet = []
    const take = bank.take.bind(bank)
    bank.take = (key) => {
      const cue = take(key),
        offsets = (groups[key] ??= [])
      offsets.push(cue[0])
      return cue
    }
    const play = bank.play.bind(bank)
    bank.play = (key, volume, pan, rate, inside, muffled) => {
      levels.push([ctx.currentTime, key, volume, pan, inside, muffled])
      return play(key, volume, pan, rate, inside, muffled)
    }
    g.challenge = undefined
    g.phase = 'cleared'
    g.clearTime = 200
    g.enemies = []
    g.events = []
    Object.assign(p, { x: 0, y: 0, z: 9.5, yaw: 0, vx: 0, vz: 0 })
    const dt = 1 / 60
    const force = prefs.footsteps
    let rendered
    for (let i = 0; i < seconds * 60; i++) {
      const time = i / 60,
        part = Math.floor(time / 6),
        local = time % 6
      if (i % 360 === 0) g.steps.rest()
      if (part < 4) {
        const sprint = local >= 2.65,
          move = local < 5.25
        if (!part) {
          if (p.z < -5) p.z = 9.5
          g.tick(dt, { ...controls.poll(g, dt), forward: move ? 1 : 0, sprint })
        } else {
          if (i === 1080) g.startWorld()
          const coords = [
            [0, 9.5],
            [0, 16],
            [-210, 10.05],
            [-361, 60],
          ]
          const [x, z] = coords[part]
          Object.assign(p, { x, y: 0, z, yaw: 0 })
          const foot = g.steps.advance(move ? (sprint ? 7.2 : 4.65) * dt : 0, dt, +sprint, 0, 0)
          if (foot) g.events.push(foot)
        }
        for (const e of g.events.splice(0))
          if (e.type === 'foot' && !e.p) {
            feet.push([part, e.side, e.pace, local])
            sound.event(e, g)
          }
      } else if (part === 4) {
        if (i === 1440) {
          Object.assign(p, { x: 0, y: 0, z: 0, yaw: 0 })
          prefs.footsteps = 0
          sound.event({ type: 'foot', side: 1, pace: 1, force: 1 }, g)
          prefs.footsteps = force
        }
        if (i === 1500 || i === 1542) {
          const x = i === 1500 ? -2 : 2
          sound.event({ type: 'foot', side: 1, pace: 0, force: 1, p: { x, y: 0, z: 0 } }, g)
        }
        if (i === 1584 || i === 1692 || i === 1752) {
          Object.assign(enemy, { x: i === 1584 ? -2 : 2, y: 0, z: 0 })
          sound.event(
            { type: 'voice', key: i === 1584 ? 'groan' : i === 1692 ? 'lunge' : 'choke', z: enemy },
            g,
          )
        }
      } else {
        g.challenge = mission
        mission.stage = 3
        mission.inbound = -5
        g.time = time
        Object.assign(p, { x: -69 - local * 1.5, y: 0, z: 62, yaw: 0 })
        sound.engine(undefined, local < 5.35 ? g : undefined)
      }
      const paused = i + 1 < seconds * 60 ? ctx.suspend((i + 1) / 60) : null
      if (i === 0) rendered = ctx.startRendering()
      else await ctx.resume()
      if (paused) await paused
    }
    const result = await rendered
    function rms(a, b, ch = 0) {
      const block = result.getChannelData(ch).subarray(a * 48000, b * 48000)
      return Math.sqrt(block.reduce((sum, v) => sum + v * v, 0) / block.length)
    }
    const pairs = [0, 6, 12, 18].map((t) => [rms(t, t + 2.56), rms(t + 2.76, t + 5.35)])
    const left = rms(25, 25.6) / rms(25, 25.6, 1),
      right = rms(25.7, 26.3, 1) / rms(25.7, 26.3)
    return {
      pcm: window.readPCM(result),
      groups,
      pairs,
      left,
      right,
      silence: rms(24, 24.96),
      indoor: levels.filter((a) => a[4]).length,
      feet,
      rotor: rms(30.5, 35.25),
      end: rms(35.8, 36),
    }
  }, seconds)
  const { pcm, groups, feet, pairs, ...rest } = stats
  await writeFile('.test/steps.raw', Buffer.from(pcm, 'base64'))
  console.log(
    'Foley through browser mixer',
    JSON.stringify({
      groups: Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length])),
      pairs,
      ...rest,
    }),
  )
  for (const floor of ['street', 'wet', 'lobby', 'rubber', 'trail'])
    for (const gait of ['walk', 'run']) {
      const key = floor + '_' + gait
      const picks = groups[key]
      assert.ok(picks?.length >= 5, key)
      assert.ok(
        picks.every((v, i) => v !== picks[i - 1]),
        key + ' repeated a sample',
      )
    }
  for (const key of ['groan', 'lunge', 'choke']) assert.equal(groups[key].length, 1)
  for (const [i, [walk, sprint]] of pairs.entries()) {
    const current = feet.filter((e) => e[0] === i)
    assert.ok(current.every((e, j) => current[j - 1]?.[1] !== e[1]))
    assert.ok(walk > 0.002 && sprint > walk * 1.08, 'quiet walk or limp sprint ' + i)
  }
  assert.ok(rest.left > 3 && rest.right > 3)
  assert.ok(rest.silence < 1e-6 && rest.end < 1e-6)
  assert.ok(rest.indoor > 10 && rest.rotor > 0.005)
}
