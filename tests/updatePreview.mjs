import { spawn } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { startOffline, freeze } from './foley.mjs'

// A staged tour. Cuts reset the playable mode, positions and camera. All
// movement, impacts, IK, particles and sound then run on the game clock.
async function record({ seconds, fps }) {
  const { view, prefs, sound, controls, hud } = window.inspectGame()
  const { start, head, lane, slope, ride, helicopter } = window.previewTools
  const a = sound.ctx
  view.resize()
  const world = view.renderer.domElement
  const canvas = document.createElement('canvas')
  canvas.width = innerWidth
  canvas.height = innerHeight
  const c = canvas.getContext('2d', { alpha: false })
  const clamp = (x, l = 0, h = 1) => Math.min(h, Math.max(l, x))
  const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
  const stats = { steps: 0, running: 0, shots: 0, turret: 0, signals: 0 }
  const handle = sound.event.bind(sound)
  sound.event = (e, game) => {
    if (e.type === 'foot' && !e.p) stats[e.pace > 0.52 ? 'running' : 'steps']++
    if (e.type === 'shot') stats[e.mounted ? 'turret' : 'shots']++
    if (e.type === 'ping') stats.signals++
    handle(e, game)
  }
  // Repeated scene cuts shouldn't request another mouse lock or start
  // the offline mixer while it is suspended at a frame boundary.
  controls.capture = () => {}
  sound.start = () => {}
  let g,
    scene,
    local,
    begin = 0,
    pressed = false,
    rendered
  function cut(name, mode, location = 0) {
    scene = name
    prefs.location = location
    prefs.fov = 66
    prefs.lights = 0
    g = start(false, false, mode)
    hud.reset(false)
    pressed = false
    g.events.length = 0
    const p = g.player
    if (name === 'run') {
      Object.assign(p, { x: 0, z: 16, pitch: -0.105 })
      g.enemies = []
      g.challenge.delay = 30
      g.roar = 4.71
      g.spawn('drifter', { x: 7.1, z: -15 })
      g.spawn('drifter', { x: 9.35, z: -12.5 })
    } else if (name === 'decoy') {
      prefs.fov = 57
      Object.assign(p, { z: 6.5, pitch: -0.124 })
      g.nextId += 4
      g.enemies = []
      g.challenge.delay = 30
      g.roar = 0.06
      for (const [x, z] of [
        [0.18, 2.84],
        [-1.53, 1.31],
        [1.71, 0.96],
        [-0.64, -1.68],
      ])
        g.spawn('drifter', { x, z })
    } else if (name === 'guns') {
      prefs.fov = 59
      Object.assign(p, { x: 0, z: 8.5, pitch: -0.065 })
      g.enemies = []
      for (const [x, z] of [
        [0.03, 3.4],
        [1.25, 2.15],
        [-1.62, -0.33],
        [0.17, -3.8],
        [1.28, -5.4],
        [-2.45, -6.6],
      ])
        g.spawn('drifter', { x, z })
      g.challenge.delay = 30
      g.roar = 0.1
    } else if (name === 'boss') {
      prefs.fov = 55
      Object.assign(p, { x: 0, z: -1.8, pitch: 0.045 })
      g.enemies = [g.challenge.boss]
      g.challenge.delay = 8
      g.challenge.boss.cd = 0.33
      g.roar = 0.25
    } else if (name === 'airlift') {
      Object.assign(p, { x: -70, y: 0, z: 59, yaw: 2.76, pitch: 0.25 })
      g.enemies = []
      g.time = 75
      Object.assign(g.challenge, { seconds: 65, stage: 3, inbound: g.time - 1.4, delay: 30 })
      prefs.fov = 58
    } else {
      prefs.fov = 72
      g.look(name === 'truck' ? 0.684 : -0.91, -0.012)
    }
    console.log('Recording', name)
  }
  const aim = (pos, rate = 0.09) => {
    const p = g.player
    const x = p.x - pos.x,
      z = p.z - pos.z
    const yaw = Math.atan2(x, z),
      pitch = Math.atan2(pos.y - g.eye.y, Math.hypot(x, z))
    const error = Math.atan2(Math.sin(p.yaw - yaw), Math.cos(p.yaw - yaw))
    const pitchError = p.pitch - pitch
    g.look(error * rate, pitchError * rate)
    return Math.abs(error) < 0.043 && Math.abs(pitchError) < 0.046
  }
  controls.poll = () => {
    const input = { forward: 0, strafe: 0, fire: false, aim: false, sprint: false, dash: false, reload: false }
    const p = g.player
    if (scene === 'run') {
      input.forward = local < 3.91 ? 1 : 0
      input.sprint = local > 2.45
      p.pitch = -0.107 + 0.121 * smooth(local / 2.1) - 0.13 * smooth((local - 3.15) / 1.3)
      if (local > 4) p.yaw = -0.78 * smooth((local - 4) / 2)
    } else if (scene === 'decoy') {
      if (local > 0.57 && !pressed) input.horn = pressed = true
      p.yaw = -0.109 * smooth(local / 0.51) + 0.098 * smooth((local - 1.06) / 1.74)
      p.pitch = -0.097 - 0.14 * smooth((local - 1.2) / 2.3)
      input.forward = local > 2.62 ? 0.46 : 0
    } else if (scene === 'guns') {
      const target = g.enemies.find((z) => z.hp > 0)
      if (target) {
        const ankle = local < 0.82
        input.fire = aim(ankle ? { ...target, y: 0.49 } : head(target), 0.062) && local > 0.59
      }
      input.forward = local < 0.92 ? 0.45 : local > 3.35 ? -0.34 : 0
    } else if (scene === 'boss') {
      const z = g.challenge.boss
      if (z) {
        const target = head(z)
        target.y -= 0.19
        input.fire = aim(target, 0.12) && local > 2.12
        input.forward = local > 2.17 ? -0.24 : 0
        input.strafe = local > 0.81 && local < 1.64 ? 0.92 : 0
      }
    } else if (scene === 'airlift') {
      const pad = g.challenge.signal
      const air = helicopter(g.time, g.challenge.arrival(g.time))
      p.yaw = Math.atan2(p.x - pad.x - air.x, p.z - pad.z - air.z)
      p.pitch = 0.219 + 0.123 * smooth((local - 2.15) / 2.85)
      input.forward = local > 2.15 ? 0.31 : 0
    } else {
      const car = g.vehicle,
        speed = car.speed
      input.forward = 1
      input.boost = scene === 'truck' ? local > 1.19 && local < 4.61 : local > 1.13
      const gate = g.challenge.gates.find((gate) => !gate.collected && gate.x < car.x)
      const offset = gate ? (gate.z - lane(gate.x)) * clamp(1.9 - (car.x - gate.x) / 59) : 0
      const target = car.x - clamp(speed * (0.34 - Math.min(0.19, Math.max(0, speed - 54) * 0.004)), 4, 20)
      const heading =
        Math.PI / 2 - Math.atan(slope(target)) + clamp((lane(car.x) + offset - car.z) * 0.044, -0.27, 0.27)
      input.strafe = clamp((car.yaw - heading) * (2 + speed * 0.068), -0.84, 0.84)
    }
    return input
  }
  for (let i = 0; i < fps * seconds; i++) {
    const time = i / fps
    if (time === 0) cut('run', 'signal')
    if (time === 6) {
      stats.onSignal = g.challenge.inside
      cut('decoy', 'signal', 1)
      begin = time
    }
    if (time === 10) {
      cut('guns', 'arsenal')
      begin = time
    }
    if (time === 15) {
      stats.weapons = g.challenge.stage + 1
      cut('boss', 'boss')
      begin = time
    }
    if (time === 19) {
      stats.bossKills = g.challenge.stage
      cut('airlift', 'signal')
      begin = time
    }
    if (time === 24) {
      stats.landed = g.challenge.arrival(g.time)
      cut('truck', 'rally')
      begin = time
    }
    if (time === 33) {
      stats.truckKills = g.kills
      stats.gates = g.challenge.gateCount
      ride.make = 'fordgt'
      ride.tune.setup = 1
      cut('gt', 'rally', 1)
      begin = time
    }
    local = time - begin
    window.frame(1 / fps)
    if (window.inspectGame().mode !== 'play') throw Error('Run interrupted at ' + time)
    sound.engine(g.vehicle, g)
    c.drawImage(world, 0, 0, innerWidth, innerHeight)
    c.drawImage(hud.canvas, 0, 0, innerWidth, innerHeight)
    const fade = Math.min(time / 0.35, (seconds - time) / 0.55, 1)
    if (fade < 1) {
      c.fillStyle = 'rgba(0,0,0,' + (1 - fade) + ')'
      c.fillRect(0, 0, innerWidth, innerHeight)
    }
    const paused = i + 1 < seconds * fps ? a.suspend((i + 1) / fps) : null
    if (!i) rendered = a.startRendering()
    else await a.resume()
    await window.appendFrame(canvas.toDataURL('image/jpeg', 0.962))
    if (paused) await paused
  }
  stats.gtKills = g.kills
  return { pcm: window.readPCM(await rendered), stats }
}

export async function updatePreview(page) {
  const seconds = 38,
    fps = 30
  await page.setViewportSize({ width: 1280, height: 720 })
  await startOffline(page, seconds)
  await page.evaluate(() => {
    window.inspectGame().prefs.quality = 2
  })
  await page.locator('[data-action=challenges]').click()
  await page.locator('[data-action=mission][data-index="1"]').click()
  await freeze(page)
  const path = '.test/update-silent.mp4'
  const encoder = spawn(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-c:v',
      'mjpeg',
      '-i',
      '-',
      '-an',
      '-c:v',
      'libx264',
      '-crf',
      '21',
      '-preset',
      'medium',
      '-maxrate',
      '5200k',
      '-bufsize',
      '8600k',
      '-pix_fmt',
      'yuv420p',
      path,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  )
  const done = once(encoder, 'exit')
  await page.exposeFunction('appendFrame', async (data) => {
    if (!encoder.stdin.write(Buffer.from(data.split(',')[1], 'base64'))) await once(encoder.stdin, 'drain')
  })
  let result
  try {
    result = await page.evaluate(record, { seconds, fps })
  } finally {
    encoder.stdin.end()
    assert.equal((await done)[0], 0)
  }
  const { pcm, stats } = result
  console.log('Gameplay capture', JSON.stringify(stats))
  await writeFile('.test/update.raw', Buffer.from(pcm, 'base64'))
  const mux = spawn(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-i',
      path,
      '-f',
      's16le',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-i',
      '.test/update.raw',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-af',
      'afade=t=out:st=' + (seconds - 0.6) + ':d=0.6',
      '-movflags',
      '+faststart',
      '.test/update.mp4',
    ],
    { stdio: 'inherit' },
  )
  assert.equal((await once(mux, 'exit'))[0], 0)
  assert.ok(stats.steps >= 6 && stats.running >= 4 && stats.onSignal)
  assert.ok(stats.shots > 10 && stats.weapons >= 2 && stats.signals > 2)
  assert.equal(stats.bossKills, 1)
  assert.ok(
    stats.landed === 1 && stats.truckKills > 2 && stats.gates > 0 && stats.turret > 5 && stats.gtKills > 0,
  )
}
