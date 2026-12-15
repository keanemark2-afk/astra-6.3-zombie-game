import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
export async function heights(page) {
  page.setDefaultTimeout(18000)
  const press = (k) => page.keyboard.press(k)
  const act = (a) =>
    page
      .locator('[data-action=' + a + ']')
      .first()
      .click()
  const snap = async (name) => {
    await page.waitForTimeout(300)
    await page.screenshot({ path: '.test/' + name + '.jpg', quality: 92 })
  }
  const pose = async (x, y, z, yaw, pitch) =>
    page.evaluate(
      ([x, y, z, yaw, pitch]) =>
        Object.assign(window.inspectGame().game.player, { x, y, z, yaw, pitch, vx: 0, vz: 0 }),
      [x, y, z, yaw, pitch],
    )
  await page.evaluate(() => document.fonts.ready)
  for (const [i, key] of ['oasis', 'apollo'].entries()) {
    if (i) await act('map')
    await act('start')
    await page.waitForFunction(() => window.inspectGame().game.time > 0)
    await page.evaluate(() => {
      const { game: g, hud } = window.inspectGame()
      hud.reset(false)
      Object.assign(g, { enemies: [], queue: [], phase: 'cleared', clearTime: 0 })
    })
    await pose(-22.8, 0, 42.9, Math.PI + 0.35, 0.31)
    await snap(key)
    await pose(-36.1, 0, 53.25, Math.PI, 0.06)
    await snap(key + '-lobby')
    await pose(-34.75, 0, 54.6, Math.PI, -0.4)
    await page.keyboard.down('w')
    await page.waitForFunction(() => window.inspectGame().game.player.y === -3.4)
    await page.keyboard.up('w')
    await pose(-30, -3.4, 60.1, 1.93, -0.12)
    await snap(key + '-basement')
    await pose(-32.26, -3.4, 58.8, Math.PI, -0.18)
    await press('e')
    await page.waitForFunction(() => window.inspectGame().game.relays[0] === 1)
    await pose(-37, -3.4, 63.75, -Math.PI / 2, -0.06)
    await snap(key + '-tunnel')
    for (const [j, x] of [-34.75, -37.25, -34.75, -37.25].entries()) {
      const reverse = j % 2 === 0
      await pose(x, (j - 1) * 3.4, reverse ? 63.3 : 54.7, reverse ? 0 : Math.PI, 0.21)
      await page.keyboard.down('w')
      await page.waitForFunction((y) => Math.abs(window.inspectGame().game.player.y - y) < 0.001, j * 3.4)
      await page.keyboard.up('w')
    }
    await pose(-32.26, 10.2, 58.8, Math.PI, -0.21)
    await press('e')
    await page.waitForFunction(() => window.inspectGame().game.relays[0] === 2)
    assert.equal(await page.evaluate(() => window.inspectGame().game.shop.credits), 145)
    await pose(-31, 10.2, 64, -1.47, -0.22)
    await snap(key + '-roof')
    await pose(-27.96, 10.2, 63.74, -Math.PI / 2, -0.21)
    await press('Space')
    await page.waitForFunction(() => window.inspectGame().game.player.y > 11)
    await snap(key + '-jump')
    await page.waitForFunction(() => !window.inspectGame().game.trip)
    assert.ok(await page.evaluate(() => window.inspectGame().game.player.x > -23))
    await press('Tab')
    await snap(key + '-map')
    await press('Escape')
    await press('p')
    const group = await page.evaluate(() => {
      const { game: g, view, hud } = window.inspectGame()
      Object.assign(g, { phase: 'fight', wave: 5, waveTime: 10 })
      Object.assign(g.player, { x: -13, z: 44.4, y: 0, yaw: Math.PI, pitch: -0.047 })
      for (const [j, name] of ['shade', g.arena.multi ? 'warden' : 'conductor', 'cinder', 'siphon'].entries())
        g.spawn(name, { x: -13 + 1.42 * (j - 1.5), z: 48.73 })
      hud.reset(false)
      view.draw(g, 0, [])
      hud.draw(g, view.cam, [], 0, false, false)
      const c = document.createElement('canvas')
      c.width = innerWidth
      c.height = innerHeight
      for (const id of ['world', 'hud'])
        c.getContext('2d').drawImage(document.getElementById(id), 0, 0, innerWidth, innerHeight)
      return c.toDataURL('image/jpeg', 0.93).split(',')[1]
    })
    await writeFile('.test/' + key + '-boss.jpg', Buffer.from(group, 'base64'))
    await act('resume')
    await page.evaluate(() => {
      const g = window.inspectGame().game
      g.enemies = []
      g.queue = []
      g.wave = 1
      g.player.z = 15
      g.player.x = 0
    })
    await page.waitForFunction(() => window.inspectGame().game.onBreak)
    await press(i ? 'n' : 'e')
    await page.waitForSelector('.wave-clock')
    await snap(key + '-break')
    if (i) await page.evaluate(() => (window.inspectGame().game.breakLeft = 0.35))
    await page.waitForFunction(
      () => window.inspectGame().mode === 'play' && window.inspectGame().game.wave === 2,
      null,
      { timeout: 20000 },
    )
    assert.equal(await page.evaluate(() => window.inspectGame().game.perks.length), 1)
    console.log(key, 'Stairs, relay, roof, jump, timer & perk OK')
    await press('p')
    await act('home')
  }
}
