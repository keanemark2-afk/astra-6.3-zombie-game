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
  await page.route(/^https?:/, (route) => route.abort())
  page.on('console', (msg) => {
    if (msg.text().includes('GL Driver Message')) return
    if (msg.type() === 'error') errors.push(msg.text())
    console.log(msg.type(), msg.text().slice(0, 1200))
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push('Network request: ' + req.url())
  })
  await page.goto(pathToFileURL(entry).href)
  if (preview) {
    await page.waitForFunction(() => !!window.see, null, { timeout: 12000 })
    const views = [[], [0, 0.4, 0, -0.23, 6], [-4, -0.4, 0.06, -0.24, 1]]
    for (let i = 0; i < views.length; i++) {
      await page.evaluate((args) => window.see(...args), views[i])
      await page.screenshot({ path: '.test/view' + i + '.jpg', quality: 94 })
    }
  } else if (prod) await production(page)
  else if (flag('motel')) await motel(page)
  else if (flag('heights')) await heights(page)
  else if (flag('street')) await street(page)
  else if (flag('west')) await west(page)
  else if (flag('survival')) await survival(page)
  else if (flag('shortcuts')) await shortcuts(page)
  else if (flag('controller')) await controller(page)
  else if (flag('stability')) await stability(page)
  else if (flag('record')) await recordPreview(page)
  else if (flag('visual')) await visual(page)
  else if (flag('mobile')) await mobile(page)
  else await exercise(page)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (sandbox) await rm(sandbox, { recursive: true })
}
