import { roadInput } from './roadInput.mjs'
import { police } from './police.mjs'
import { neighbours, walkingTour } from './neighbours.mjs'
import { routePreview } from './routePreview.mjs'
import { scenery } from './scenery.mjs'
import { routeArt } from './routeArt.mjs'
import { routes } from './routes.mjs'
import { updatePreview } from './updatePreview.mjs'
import { foley } from './foley.mjs'
import { challenges } from './challenges.mjs'
import { infected } from './infected.mjs'
import { crashes } from './crashes.mjs'
import { impact } from './impact.mjs'
import { deathRace } from './deathRace.mjs'
import { roadLab, brawl } from './roadLab.mjs'
import { workshop } from './workshop.mjs'
import { club, clubTouch, fleet } from './club.mjs'
import { world } from './world.mjs'
import { overdrive } from './overdrive.mjs'
import { drivePreview } from './drivePreview.mjs'
import { freeway, cabin } from './freeway.mjs'
import { driving } from './driving.mjs'
import { heights } from './heights.mjs'
import { street } from './street.mjs'
import { motel } from './motel.mjs'
import { west } from './west.mjs'
import { survival } from './survival.mjs'
import { visual, mobile } from './visual.mjs'
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { bundle } from '../scripts/bundle.mjs'
import { pathToFileURL } from 'node:url'
import { copyFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { exercise } from './exercise.mjs'
import { production } from './production.mjs'
import { shortcuts } from './shortcuts.mjs'
import { controller } from './controller.mjs'
import { stability } from './stability.mjs'
import { limitGraphics, recovery } from './recovery.mjs'
import { preview as recordPreview } from './preview.mjs'
const flag = (s) => process.argv.includes('--' + s)
const preview = flag('scene'),
  prod = flag('production')
const name = preview ? 'scene' : 'main'
const outfile = prod ? 'Dead Shift.html' : '.test/' + name + '.html'
if (!prod) await bundle(preview ? 'tests/scene.ts' : 'src/main.ts', outfile, true)
const browser = flag('webkit')
  ? await webkit.launch({ headless: !flag('headed') })
  : await chromium.launch({
      headless: !flag('headed'),
      channel: flag('chrome') ? 'chrome' : undefined,
      args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-background-timer-throttling'],
    })
const errors = []
let sandbox
try {
  let entry = outfile
  if (prod && flag('index')) entry = 'index.html'
  else if (prod) {
    sandbox = await mkdtemp(join(tmpdir(), 'Dead Shift Test '))
    entry = join(sandbox, 'Offline Game.html')
    await copyFile(outfile, entry)
  }
  // WebKit applies Playwright's offline flag to file: navigation too. Block
  // network protocols explicitly there so the local HTML can still be read.
  const page = await browser.newPage({
    viewport: { width: 1440, height: 810 },
    hasTouch: flag('mobile'),
    offline: !flag('webkit'),
  })
  // Chromium can run its normal real-time mixer without a physical audio
  // device. All decoding, gains, timing and analyser checks are unchanged.
  if (flag('no-speakers') && flag('webkit')) {
    // Keep the WebKit audio graph running, routing the test's final mix
    // to an unplayed media stream instead of the physical output.
    await page.addInitScript(() => {
      const NativeAudio = window.AudioContext
      window.AudioContext = class extends NativeAudio {
        constructor(options) {
          super(options)
          Object.defineProperty(this, 'destination', { value: this.createMediaStreamDestination() })
        }
      }
    })
  } else if (flag('no-speakers')) {
    await page.addInitScript(() => {
      const NativeAudio = window.AudioContext
      window.AudioContext = class extends NativeAudio {
        constructor(options) {
          super({ ...options, sinkId: { type: 'none' } })
          if (this.sinkId?.type !== 'none') throw new Error('Silent audio output unavailable')
        }
      }
    })
  }
  await page.route(/^https?:/, (route) => route.abort())
  page.on('console', (msg) => {
    if (msg.text().includes('GL Driver Message')) return
    // ANGLE reports some fatal allocation failures as console warnings.
    // A later successful action must not hide a dropped graphics context.
    if (
      msg.type() === 'error' ||
      /OUT_OF_MEMORY|failed to allocate host memory|WebGL: INVALID_OPERATION/i.test(msg.text())
    )
      errors.push(msg.text())
    console.log(msg.type(), msg.text().slice(0, 1200))
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push('Network request: ' + req.url())
  })
  if (flag('recovery')) await page.addInitScript(limitGraphics)
  if (!prod) await page.addInitScript({ content: 'window.roadInput = ' + roadInput.toString() })
  await page.goto(pathToFileURL(entry).href)
  if (preview) {
    await page.waitForFunction(() => !!window.see, null, { timeout: 12000 })
    const views = [[], [0, 0.4, 0, -0.23, 6], [-4, -0.4, 0.06, -0.24, 1]]
    for (let i = 0; i < views.length; i++) {
      await page.evaluate((args) => window.see(...args), views[i])
      await page.screenshot({ path: '.test/view' + i + '.jpg', quality: 94 })
    }
  } else if (prod) await production(page)
  else if (flag('walking-tour')) await walkingTour(page)
  else if (flag('police')) await police(page, flag('mobile'))
  else if (flag('neighbours')) await neighbours(page, flag('mobile'))
  else if (flag('scenery')) await scenery(page, flag('mobile'))
  else if (flag('route-preview')) await routePreview(page)
  else if (flag('route-art')) await routeArt(page)
  else if (flag('routes')) await routes(page, flag('mobile'))
  else if (flag('death')) await deathRace(page, flag('mobile'))
  else if (flag('brawl')) await brawl(page, flag('mobile'))
  else if (flag('roadlab')) await roadLab(page, flag('mobile'))
  else if (flag('workshop')) await workshop(page, flag('mobile'))
  else if (flag('club-touch')) await clubTouch(page)
  else if (flag('fleet')) await fleet(page)
  else if (flag('crash')) await crashes(page)
  else if (flag('update-preview')) await updatePreview(page)
  else if (flag('foley')) await foley(page)
  else if (flag('challenges')) await challenges(page, flag('mobile'))
  else if (flag('infected')) await infected(page)
  else if (flag('impact')) await impact(page)
  else if (flag('club') || flag('club-art')) await club(page, flag('club-art'))
  else if (flag('club-preview')) await drivePreview(page, false, true, true)
  else if (flag('world-preview')) await drivePreview(page, false, true)
  else if (flag('race-preview')) await drivePreview(page, true)
  else if (flag('drive-preview')) await drivePreview(page)
  else if (flag('world')) await world(page)
  else if (flag('overdrive')) await overdrive(page)
  else if (flag('cabin')) await cabin(page)
  else if (flag('freeway')) await freeway(page)
  else if (flag('driving')) await driving(page)
  else if (flag('motel')) await motel(page)
  else if (flag('heights')) await heights(page)
  else if (flag('street')) await street(page)
  else if (flag('west')) await west(page)
  else if (flag('survival')) await survival(page)
  else if (flag('shortcuts')) await shortcuts(page)
  else if (flag('controller')) await controller(page)
  else if (flag('recovery')) await recovery(page)
  else if (flag('stability')) await stability(page)
  else if (flag('record')) await recordPreview(page)
  else if (flag('visual')) await visual(page)
  else if (flag('mobile')) await mobile(page)
  else await exercise(page)
  assert.deepEqual(errors, [])
} finally {
  // Stop the animation loop, WebGL and audio before closing the browser process.
  try {
    await Promise.all(browser.contexts().map((context) => context.close()))
  } finally {
    await browser.close()
    if (sandbox) await rm(sandbox, { recursive: true })
  }
}
