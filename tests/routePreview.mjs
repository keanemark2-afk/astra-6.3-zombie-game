import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { freeze, startOffline } from './foley.mjs'

// One Speed Highway run. Cut forward between areas, leaving the actual
// speed, split times, engine, lighting and camera intact within each shot.
async function record({ fps, shots, seconds }) {
  const { game: g, view, controls, hud, sound } = window.inspectGame()
  const audio = sound.ctx
  const target = document.createElement('canvas')
  target.width = innerWidth
  target.height = innerHeight
  const c = target.getContext('2d', { alpha: false })
  const drive = { forward: 1, strafe: 0, boost: true }
  controls.poll = () => drive
  view.reset()
  view.resize()
  let rendered,
    frame = 0
  const places = []
  for (const [d, cabin] of shots) {
    while (g.strip.distance < d) g.tick(1 / 90, drive)
    g.events.length = 0
    g.cockpit = !!cabin
    const region = g.strip.route.at(Math.floor(g.strip.distance / 100)).zone
    places.push(region)
    console.log('Filming ' + region + ' at ' + Math.round(g.strip.distance) + 'm')
    for (let i = 0; i < (fps * seconds) / shots.length; i++, frame++) {
      window.frame(1 / fps)
      sound.engine(g.vehicle, g)
      c.drawImage(view.renderer.domElement, 0, 0, innerWidth, innerHeight)
      c.drawImage(hud.canvas, 0, 0, innerWidth, innerHeight)
      const fade = Math.min(1, frame / 8, (fps * seconds - 1 - frame) / 15)
      if (fade < 1) {
        c.fillStyle = 'rgba(0,0,0,' + (1 - fade) + ')'
        c.fillRect(0, 0, innerWidth, innerHeight)
      }
      const next = frame + 1 < fps * seconds ? audio.suspend((frame + 1) / fps) : null
      if (!rendered) rendered = audio.startRendering()
      else await audio.resume()
      await window.appendFrame(target.toDataURL('image/jpeg', 0.947))
      if (next) await next
    }
  }
  return { pcm: window.readPCM(await rendered), places }
}

export async function routePreview(page) {
  const shots = [
    [15],
    [392],
    [730, true],
    [1020],
    [1438],
    [1801],
    [2034],
    [2323, true],
    [2704],
    [3114],
    [3501],
    [3810],
  ]
  const fps = 30,
    seconds = 30
  await page.setViewportSize({ width: 1280, height: 720 })
  await startOffline(page, seconds)
  await page.evaluate(() => (window.inspectGame().prefs.quality = 2))
  await page.locator('[data-action=track]').click()
  await page.locator('[data-action=club-course][data-index="2"]').click()
  await page.locator('[data-action=club-run][data-index="2"]').click()
  await freeze(page)
  const capture = await film(page, '.test/route-tour', record, { fps, shots, seconds })
  assert.equal(new Set(capture.places).size, 12)
}
export async function film(page, file, draw, options) {
  const { fps, seconds } = options
  const encoder = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-c:v',
      'mjpeg',
      '-i',
      'pipe:0',
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '19',
      '-maxrate',
      '7600k',
      '-bufsize',
      '11200k',
      '-pix_fmt',
      'yuv420p',
      file + '-silent.mp4',
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  )
  const done = once(encoder, 'exit')
  await page.exposeFunction('appendFrame', async (data) => {
    if (!encoder.stdin.write(Buffer.from(data.split(',')[1], 'base64'))) await once(encoder.stdin, 'drain')
  })
  let capture
  try {
    capture = await page.evaluate(draw, options)
  } finally {
    encoder.stdin.end()
    assert.equal((await done)[0], 0)
  }
  await writeFile(file + '.raw', Buffer.from(capture.pcm, 'base64'))
  const mux = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-i',
      file + '-silent.mp4',
      '-f',
      's16le',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-i',
      file + '.raw',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-af',
      'afade=t=in:d=0.25,afade=t=out:st=' + (seconds - 0.6) + ':d=0.6',
      '-movflags',
      '+faststart',
      file + '.mp4',
    ],
    { stdio: 'inherit' },
  )
  assert.equal((await once(mux, 'exit'))[0], 0)
  return capture
}
