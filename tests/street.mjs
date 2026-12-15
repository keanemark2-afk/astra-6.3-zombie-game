import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'

export async function street(page) {
  const act = (name) =>
    page
      .locator('[data-action=' + name + ']')
      .first()
      .click()
  const snap = (name) => page.screenshot({ path: '.test/' + name + '.jpg', quality: 94 })
  const pose = async (x, z, yaw, pitch) => {
    await page.evaluate(
      ([x, z, yaw, pitch]) => {
        const { game: g } = window.inspectGame()
        Object.assign(g.player, { x, z, yaw, pitch, vx: 0, vz: 0 })
      },
      [x, z, yaw, pitch],
    )
    await page.waitForTimeout(240)
  }
  await page.evaluate(() => document.fonts.ready)
  for (const [i, place] of ['palm', 'moonlight'].entries()) {
    if (i) await act('map')
    await act('start')
    await page.waitForFunction(() => window.inspectGame().game.time > 0)
    const info = await page.evaluate(() => {
      const { game: g, hud } = window.inspectGame()
      hud.reset(false)
      g.enemies = []
      g.queue = []
      g.phase = 'cleared'
      g.clearTime = 0
      return { street: g.arena.buildings, n: g.caches.length, credits: g.shop.credits }
    })
    assert.equal(info.n, i ? 29 : 35)
    await pose(0, 8, Math.PI, 0.12)
    await snap(place + '-shop')
    await pose(-13.5, 16.7, Math.PI, 0.1)
    await snap(place)
    for (const [j, b] of info.street.entries()) {
      const c = b.counters[0]
      await pose(b.x, b.z - b.d - 1.8, Math.PI, 0.005)
      await page.keyboard.down('w')
      await page.waitForFunction((z) => window.inspectGame().game.player.z > z, b.z - 1.7)
      await page.keyboard.up('w')
      await pose(b.x, b.z - 0.1, Math.atan2(b.x - c.x, b.z - c.z), -0.09)
      await snap(place + '-interior' + j)
      await pose(c.x, c.z + 1.88, 0, -0.19)
      await page.waitForFunction(() => !!window.inspectGame().game.nearbyCase)
      if (j === 1) await snap(place + '-search')
      await page.keyboard.press('e')
      await page.waitForFunction((j) => window.inspectGame().game.caches[2 * j].openedAt !== undefined, j)
      await page.waitForTimeout(430)
      if (j === 1) await snap(place + '-opened')
      await page.keyboard.press('e')
    }
    await page.keyboard.press('Tab')
    await page.waitForSelector('.cache-count')
    assert.match(await page.locator('.cache-count').innerText(), new RegExp(info.n - 4 + ' / ' + info.n))
    await page.waitForTimeout(310)
    await snap(place + '-map')
    const stats = await page.evaluate(() => {
      const { game: g } = window.inspectGame()
      return { searched: g.caches.filter((c) => c.openedAt !== undefined).length, credits: g.shop.credits }
    })
    assert.equal(stats.searched, 4)
    assert.ok(stats.credits > info.credits)
    console.log(place, stats)
    await page.keyboard.press('Escape')
    await page.keyboard.press('p')
    await page.waitForSelector('body[data-mode=pause]')
    const lineup = await page.evaluate(() => {
      const { game: g, hud, view } = window.inspectGame()
      g.wave = 3
      g.waveTime = 10
      g.phase = 'fight'
      Object.assign(g.player, { x: -16.64, z: 17.62, yaw: Math.PI, pitch: -0.087 })
      for (const [j, kind] of ['medic', g.arena.multi ? 'keeper' : 'headliner', 'shell', 'skater'].entries()) {
        const position = { x: -16.64 + (j - 1.5) * 1.43, z: 21.78 }
        if (!g.arena.free(position, 0.52)) throw Error('Blocked position for ' + kind)
        g.spawn(kind, position)
      }
      hud.reset(false)
      view.draw(g, 0, [])
      hud.draw(g, view.cam, [], 0, false, false)
      const frame = document.createElement('canvas')
      frame.width = innerWidth
      frame.height = innerHeight
      const c = frame.getContext('2d')
      for (const node of ['world', 'hud'])
        c.drawImage(document.getElementById(node), 0, 0, innerWidth, innerHeight)
      return frame.toDataURL('image/jpeg', 0.95).split(',')[1]
    })
    await writeFile('.test/' + place + '-boss.jpg', Buffer.from(lineup, 'base64'))
    await act('home')
  }
}
