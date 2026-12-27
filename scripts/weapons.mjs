import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { writeFile } from 'node:fs/promises'
import { bundle } from './bundle.mjs'

const entry = '.test/weaponArt.html'
await bundle('scripts/weaponArt.ts', entry)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ offline: true })
  page.on('console', (log) => console.log(log.text().slice(0, 160)))
  await page.goto(pathToFileURL(entry).href)
  const icons = await page.evaluate(() => window.renderWeapons())
  const entries = Object.values(icons)
  if (
    entries.length !== new Set(entries).size ||
    entries.some((icon) => !icon.startsWith('data:image/webp;base64,'))
  ) {
    const groups = Object.entries(icons).map(([name, data]) => [
      name,
      data.slice(0, 16),
      data.length,
      entries.indexOf(data),
    ])
    throw new Error('Incomplete weapon art ' + JSON.stringify(groups))
  }
  await writeFile('art/weapons.json', JSON.stringify(icons, null, 2) + '\n')
  console.log(entries.length, 'unique weapon thumbnails saved to art/weapons.json')
} finally {
  await browser.close()
}
