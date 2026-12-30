import { showroomFrames, motorRun } from './motorPreview.mjs'
import { writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'

// Render the game's own camera, heads-up display and Web Audio graph on a
// shared clock. Offline rendering avoids dropped frames on software WebGL.
export async function drivePreview(page, race = false, world = false, club = false) {
  const name = club ? 'motor-club' : world ? 'county' : race ? 'overdrive' : 'route9'
  const intro = club ? 6 : 0
  const seconds = club ? 21 : world ? 28 : 18,
    fps = 30
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.evaluate(async (seconds) => {
    await document.fonts.ready
    const audio = new OfflineAudioContext(2, 48000 * seconds, 48000)
    window.AudioContext = function () {
      return audio
    }
    window.inspectGame().prefs.quality = 2
  }, seconds + intro)
  if (club)
    await page.evaluate(() => {
      window.inspectGame().career.credits = 1960
    })
  if (race) await page.locator('[data-action=map]').click()
  await page
    .locator(
      club
        ? '[data-action=dealer]'
        : world
          ? '[data-action=world]'
          : race
            ? '[data-action=overdrive]'
            : '[data-action=start]',
    )
    .click()
  await page.waitForFunction(() => window.inspectGame().sound.mix?.loaded && window.inspectGame().sound.shots)
  await page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve))
    window.requestAnimationFrame = () => 0
  })
  const path = '.test/' + name + '-silent.mp4'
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
      '17',
      '-preset',
      'fast',
      '-pix_fmt',
      'yuv420p',
      path,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  )
  const done = once(encoder, 'exit')
  await page.exposeFunction('appendFrame', async (image) => {
    if (!encoder.stdin.write(Buffer.from(image.split(',')[1], 'base64'))) await once(encoder.stdin, 'drain')
  })
  try {
    if (club) {
      await showroomFrames(page, fps, async (data) => {
        if (!encoder.stdin.write(data)) await once(encoder.stdin, 'drain')
      })
      await page.evaluate(motorRun)
    }
    const { pcm, x, kills } = await page.evaluate(
      async ({ seconds, fps, intro }) => {
        const { view, game: g, controls, sound, hud } = window.inspectGame(),
          a = sound.ctx
        const canvas = document.createElement('canvas')
        canvas.width = innerWidth
        canvas.height = innerHeight
        const c = canvas.getContext('2d', { alpha: false })
        hud.reset(false)
        let pressed = true,
          time = 0
        const poll = controls.poll.bind(controls)
        controls.poll = (game, dt) => {
          const input = poll(game, dt)
          if (game.vehicle && !game.strip && (!intro || game.world?.job))
            input.strafe = window.roadInput(game.vehicle, window.previewTools)
          if (game.race) {
            // Follow the visible reward line with normal steering inputs.
            const r = game.race,
              car = game.vehicle
            const next = r.markers.find((m) => !m.passed && m.kind !== 'wall')
            const enemy = game.enemies.find((z) => z.hp && z.x < car.x && (!next || z.x > next.x))
            const offset = enemy ? enemy.z - window.previewTools.lane(enemy.x) : next ? 6 - next.index * 4 : 0
            input.strafe = window.roadInput(car, window.previewTools, offset)
            input.boost = (time > 1.6 && time < 3.9) || time > 15
            return input
          }
          if (intro) {
            input.forward = time < 11.8 ? 1 : 0
            input.boost = input.forward > 0
            input.brake = time >= 12 && time < 13.5
            return input
          }
          input.interact = pressed
          pressed = false
          if (game.world) {
            input.brake = game.world.index === 1 && game.player.x >= -36
            input.forward = !input.brake && time > 0.42 ? 1 : 0
            input.boost = input.forward > 0
            return input
          }
          input.forward = time > 0.96 ? 1 : 0
          input.boost = (time > 4.6 && time < 7.35) || (time > 12.35 && time < 13.5)
          input.horn = time === 3
          return input
        }
        let rendered
        if (intro) {
          const start = a.suspend(intro)
          rendered = a.startRendering()
          await start
        }
        for (let i = 0; i < seconds * fps; i++) {
          time = i / fps
          g.cockpit = (time >= 7.8 && time < 11.3) || (time >= 14.1 && time < 16.36)
          if (g.race) g.cockpit = time >= 4.9 && time < 7.6
          if (g.world) g.cockpit = (time >= 6 && time < 8.4) || (time >= 12.3 && time < 15.2)
          if (!g.world && i === 1) g.look(0.71, -0.03)
          if (!g.world && i > 1 && i < 23) g.look(-0.015, 0)
          window.frame((intro ? window.story(time) : g.world ? 2.5 : 1) / fps)
          sound.engine(g.vehicle, g)
          sound.score(g.wave)
          c.drawImage(view.renderer.domElement, 0, 0, innerWidth, innerHeight)
          c.drawImage(hud.canvas, 0, 0, innerWidth, innerHeight)
          const paused = i + 1 === seconds * fps ? null : a.suspend(intro + (i + 1) / fps)
          if (!i && !intro) rendered = a.startRendering()
          else await a.resume()
          await window.appendFrame(canvas.toDataURL('image/jpeg', 0.96))
          if (paused) await paused
          if (i % (fps * 4) === 0) console.log(time, Math.round(g.player.x))
        }
        const result = await rendered
        const l = result.getChannelData(0),
          r = result.getChannelData(1)
        const samples = new Int16Array(l.length * 2)
        for (let i = 0; i < l.length; i++) {
          samples[i * 2] = Math.max(-32767, Math.min(32767, l[i] * 32767))
          samples[i * 2 + 1] = Math.max(-32767, Math.min(32767, r[i] * 32767))
        }
        let bytes = ''
        const data = new Uint8Array(samples.buffer)
        for (let i = 0; i < data.length; i += 8192) bytes += String.fromCharCode(...data.subarray(i, i + 8192))
        if (intro && !(g.atGarage && g.vehicle.damage.condition === 100)) throw new Error('Missing garage')
        if (!intro && g.world && g.world.index !== 1) throw new Error('Did not reach the drive-in')
        return { pcm: btoa(bytes), x: g.player.x, kills: g.kills }
      },
      { seconds, fps, intro },
    )
    console.log(name, x, kills)
    if (race) assert.ok(kills >= 6)
    assert.ok(club ? kills >= 2 : world ? x > -36 : x < -640)
    await writeFile('.test/' + name + '.raw', Buffer.from(pcm, 'base64'))
  } finally {
    encoder.stdin.end()
    assert.equal((await done)[0], 0)
  }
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
      '.test/' + name + '.raw',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-af',
      'afade=t=out:st=' + (seconds + intro - 0.55) + ':d=0.55',
      '-movflags',
      '+faststart',
      '.test/' + name + '.mp4',
    ],
    { stdio: 'inherit' },
  )
  assert.equal((await once(mux, 'exit'))[0], 0)
}
