import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
export async function visual(page) {
  await page.setViewportSize({ width: 1040, height: 585 })
  await page.waitForFunction(() => !!window.inspectGame)
  await page.evaluate(() => document.fonts.ready)
  if (process.argv.includes('--cinema')) {
    await page.locator('[data-action=map]').click()
    await page.waitForTimeout(240)
    await page.screenshot({ path: '.test/cinematitle.jpg', quality: 95 })
  }
  await page.locator('[data-action=start]').click()
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  if (process.argv.includes('--cinema')) {
    await page.waitForTimeout(330)
    await page.screenshot({ path: '.test/cinemaplay.jpg', quality: 95 })
  }
  await page.keyboard.press('p')
  await page.waitForSelector('body[data-mode=pause]')
  const sheets = await page.evaluate(() => {
    const { game: g, view, hud } = window.inspectGame()
    const world = document.querySelector('#world')
    const panel = document.querySelector('#hud')
    const sheet = document.createElement('canvas')
    sheet.width = 1600
    sheet.height = 1350
    const ctx = sheet.getContext('2d')
    const out = []
    const shot = (i, x, y) => {
      view.draw(g, 0, [])
      hud.draw(g, view.cam, [], 0, false, false)
      ctx.drawImage(world, x, y, 400, 225)
      ctx.drawImage(panel, x, y, 400, 225)
    }
    g.enemies = g.enemies.slice(0, 1)
    g.enemies[0].z = 5.38
    g.player.pitch = 0
    for (let i = 0; i < 12; i++) {
      const x = (i % 2) * 800,
        y = Math.floor(i / 2) * 225
      g.equip(i)
      g.swapLeft = 0
      g.player.aim = 0
      shot(i, x, y)
      g.player.aim = 1
      shot(i, x + 400, y)
    }
    out.push(sheet.toDataURL('image/jpeg', 0.94))
    g.slot = 0
    g.player.aim = 0
    const z = g.enemies[0]
    const types = ['drifter', 'sprinter', 'bloater', 'brute', g.arena.theme === 'cinema' ? 'usher' : 'manager']
    const group = [1, 0.94, 1.02, 1.28, 1.58]
    g.enemies = types.map((kind, i) => ({
      ...z,
      kind,
      id: 1000 + i,
      size: group[i],
      x: (i - 2) * 1.89,
      z: 4.68,
      yaw: Math.atan2(-(i - 2) * 1.89, 4.82),
      phase: 2.37 * i,
    }))
    g.wave = 6
    g.waveTime = 8
    view.crowd.reset()
    view.draw(g, 0, [])
    hud.draw(g, view.cam, [], 0, false, false)
    sheet.width = 1040
    sheet.height = 585
    ctx.drawImage(world, 0, 0, 1040, 585)
    ctx.drawImage(panel, 0, 0, 1040, 585)
    out.push(sheet.toDataURL('image/jpeg', 0.95))
    for (const w of [3, 5, 6]) {
      g.wave = w
      g.player.yaw = w === 3 ? 0 : 2.78
      g.player.z = 0
      view.draw(g, 0, [])
      hud.draw(g, view.cam, [], 0, false, false)
      ctx.drawImage(world, 0, 0, 1040, 585)
      ctx.drawImage(panel, 0, 0, 1040, 585)
      out.push(sheet.toDataURL('image/jpeg', 0.94))
    }
    return out
  })
  for (let i = 0; i < sheets.length; i++)
    await writeFile(
      '.test/' + ['weapons', 'lineup', 'wave3', 'wave5', 'wave6'][i] + '.jpg',
      Buffer.from(sheets[i].split(',')[1], 'base64'),
    )
}
export async function mobile(page) {
  const snap = async (label) => {
    await page.waitForTimeout(265)
    await page.screenshot({ path: '.test/' + label + '.jpg', quality: 94 })
  }
  const act = (label) =>
    page
      .locator('[data-action=' + label + ']')
      .first()
      .tap()
  await page.waitForFunction(() => !!window.inspectGame)
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1180, 820],
  ]) {
    await page.setViewportSize({ width, height })
    await snap('title' + width)
    await act('arsenal')
    await snap('arsenal' + width)
    const data = await page.locator('.panelscroll').evaluate((e) => ({
      overflow: e.scrollHeight > e.clientHeight + 5,
      width: e.clientWidth,
      height: e.clientHeight,
    }))
    console.log('Layout', width, JSON.stringify(data))
    await act('back')
    await act('settings')
    await snap('config' + width)
    await act('back')
  }
  await page.setViewportSize({ width: 844, height: 390 })
  await act('start')
  await page.waitForSelector('body[data-mode=play]')
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  await snap('touch')
  const input = (name) => page.locator('button[data-input=' + name + ']')
  await input('switch').tap()
  await input('zoom').tap()
  await page.waitForFunction(() => window.inspectGame().game?.player.aim > 0.7)
  await input('fire').tap()
  await page.waitForFunction(() => window.inspectGame().game?.ammo.rounds < 8)
  await input('zoom').tap()
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('touchPortrait')
  await input('pause').tap()
  await page.waitForSelector('body[data-mode=pause]')
  assert.equal(await page.evaluate(() => window.inspectGame().game.slot), 1)
  await act('home')
  await act('map')
  await snap('cinemaPortrait')
  await act('start')
  await page.evaluate(() => {
    const g = window.inspectGame().game
    g.wave = 5
    g.perks = ['power', 'speed', 'vitality', 'reload', 'heart', 'haste', 'dash', 'crit', 'pulse']
    g.phase = 'won'
    g.continueRun()
  })
  await page.waitForSelector('body[data-mode=draft]')
  const fits = async (selector) => {
    const visible = await page.locator(selector).evaluateAll((nodes) =>
      nodes.every((n) => {
        const r = n.getBoundingClientRect()
        return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1
      }),
    )
    assert.ok(visible, selector + ' extends outside the viewport')
  }
  await snap('draftPortrait')
  await fits('.perks button,.loadout li,.centred .caption')
  await page.setViewportSize({ width: 844, height: 390 })
  await snap('draftMobile')
  await fits('.perks button,.loadout li,.centred .caption')
  await act('perk')
  await page.waitForSelector('body[data-mode=play]')
  await snap('bossMobile')
  await input('pause').tap()
  await snap('pauseMobile')
  await fits('.stack button,.loadout li,.status h1')
  await page.setViewportSize({ width: 390, height: 844 })
  await act('resume')
  await snap('bossPortrait')
  await input('pause').tap()
  await fits('.stack button,.loadout li,.status h1')
  console.log('Touch verified in portrait and landscape including all nine active perks and boss controls')
}
