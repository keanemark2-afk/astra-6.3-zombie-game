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
    sheet.height = 225 * Math.ceil(g.weapons.length / 2)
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
    g.shop.credits = 20000
    for (let i = 0; i < g.weapons.length; i++) {
      g.shop.buy(i)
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
    const types = [
      'drifter',
      'sprinter',
      'leaper',
      'siren',
      'bloater',
      'brute',
      g.arena.theme === 'cinema' ? 'usher' : 'manager',
    ]
    const group = [1, 0.94, 0.98, 1.09, 1.02, 1.28, 1.58]
    g.enemies = types.map((kind, i) => ({
      ...z,
      kind,
      id: 1000 + i,
      size: group[i],
      x: (i - 3) * 1.43,
      z: 4.68,
      yaw: Math.atan2(-(i - 3) * 1.43, 4.82),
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
    g.player.z = 9.5
    g.player.yaw = 0
    g.player.pitch = -0.14
    g.wave = 4
    const capture = () => {
      view.draw(g, 0, [])
      ctx.drawImage(world, 0, 0, 1040, 585)
      out.push(sheet.toDataURL('image/jpeg', 0.95))
    }
    g.enemies = g.enemies.slice(2, 4)
    for (const [i, actor] of g.enemies.entries()) {
      const x = i ? 1.03 : -1.03
      const yaw = Math.atan2(-x, 3.54)
      Object.assign(actor, {
        x,
        z: 5.96,
        yaw,
        dx: Math.sin(yaw),
        dz: Math.cos(yaw),
        phase: 0.45,
        moving: 0,
        action: i ? 'howl' : 'leap',
        reach: Math.hypot(3.54, x),
        delay: 1,
        wind: 0.22,
      })
    }
    view.crowd.reset()
    capture()
    g.enemies = ['head', 'chest', 'gut', 'leg'].map((zone, i) => ({
      ...z,
      zone,
      hit: 0.27,
      hits: 1,
      side: i % 2 ? 1 : -1,
      x: (i - 1.5) * 1.65,
      z: 5.95,
      yaw: 0,
      id: 108 + i,
      moving: 0,
    }))
    view.crowd.reset()
    capture()
    for (const t of [0.29, 0.73]) {
      g.enemies.forEach((a) => Object.assign(a, { hp: 0, hit: Math.max(0, 0.34 - t), death: t }))
      capture()
    }
    return out
  })
  for (let i = 0; i < sheets.length; i++)
    await writeFile(
      '.test/' +
        ['weapons', 'lineup', 'wave3', 'wave5', 'wave6', 'specials', 'flinch', 'falling', 'fallen'][i] +
        '.jpg',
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
  await page.setViewportSize({ width: 390, height: 844 })
  assert.equal(await page.evaluate(() => !!window.inspectGame().view), false)
  await act('world')
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  await page.locator('#touch .arsenal').tap()
  assert.equal(await page.locator('.map-stop').count(), 6)
  await snap('portrait-atlas')
  await page.locator('.map-stop').last().tap()
  await page.waitForFunction(() => window.inspectGame().game.world.pin === 3)
  await page.locator('#touch .jump').tap()
  await page.waitForFunction(() => !!window.inspectGame().game.vehicle)
  await snap('portrait-world')
  await page.locator('#touch .reload').tap()
  await page.waitForFunction(() => Math.sin(window.inspectGame().game.vehicle.yaw) < 0)
  await page.setViewportSize({ width: 844, height: 390 })
  await page.locator('#touch .reload').tap()
  await page.waitForFunction(() => Math.sin(window.inspectGame().game.vehicle.yaw) > 0)
  await snap('touch-world')
  await page.locator('#touch .arsenal').tap()
  await snap('touch-atlas')
  await page.locator('.map-stop').first().tap()
  await page.waitForFunction(() => window.inspectGame().game.world.pin === 0)
  await page.locator('#touch .pause').tap()
  await act('home')
  await act('overdrive')
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  await snap('touch-race')
  await page.locator('#touch .pause').tap()
  await act('resume')
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('portrait-race')
  await page.locator('#touch .pause').tap()
  await act('home')
  await page.setViewportSize({ width: 844, height: 390 })
  await act('start')
  await page.waitForSelector('body[data-mode=play]')
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  await snap('touch')
  const input = (name) => page.locator('button[data-input=' + name + ']')
  await input('arsenal').tap()
  await snap('mobileInventory')
  assert.equal(await page.locator('.weapon:not(.melee)').count(), 1)
  assert.equal(await page.locator('.weapon.melee').count(), 2)
  await act('back')
  await input('jump').tap()
  await page.waitForFunction(() => !!window.inspectGame().game.vehicle)
  assert.equal(await input('zoom').getAttribute('aria-label'), 'Look back')
  await snap('mobile-drive')
  await input('camera').tap()
  await page.waitForFunction(() => window.inspectGame().game.cockpit)
  await snap('mobile-cabin')
  await input('camera').tap()
  await input('horn').tap()
  await page.waitForFunction(() => window.inspectGame().game.hornReady > 0)
  assert.ok(await input('boost').isVisible())
  await input('jump').tap()
  await page.waitForFunction(() => !window.inspectGame().game.vehicle)
  await input('melee').tap()
  await page.waitForFunction(() => window.inspectGame().game.melee?.kind === 'bat')
  await page.locator('button[data-input=zoom][aria-label="Heavy swing"]').waitFor()
  await input('zoom').tap()
  await page.waitForFunction(() => window.inspectGame().game.heavy && window.inspectGame().game.swing > 0)
  await page.waitForFunction(() => !window.inspectGame().game.swing)
  await snap('mobile-bat')
  assert.equal(await page.evaluate(() => window.inspectGame().game.swing), 0)
  await input('melee').tap()
  await page.waitForFunction(() => window.inspectGame().game.melee?.kind === 'axe')
  await input('switch').tap()
  await input('zoom').tap()
  await page.waitForFunction(() => window.inspectGame().game?.player.aim > 0.7)
  await input('fire').tap()
  await page.waitForFunction(() => window.inspectGame().game?.ammo.rounds < 12)
  await input('zoom').tap()
  await page.evaluate(() => {
    const g = window.inspectGame().game
    const box = g.caches[0]
    Object.assign(g.player, { x: box.x, z: box.z + 1.88 })
  })
  await input('jump').tap()
  await page.waitForFunction(() => window.inspectGame().game.caches[0].openedAt !== undefined)
  assert.equal(await page.evaluate(() => window.inspectGame().game.player.dashCD), 0)
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('touchPortrait')
  await input('arsenal').tap()
  await snap('portraitInventory')
  await act('back')
  await input('pause').tap()
  await page.waitForSelector('body[data-mode=pause]')
  assert.equal(await page.evaluate(() => window.inspectGame().game.slot), 12)
  await act('home')
  await act('map')
  await snap('cinemaPortrait')
  await act('start')
  await page.evaluate(() => {
    const g = window.inspectGame().game
    g.wave = 5
    g.perks = ['power', 'speed', 'vitality', 'reload', 'heart', 'haste', 'dash', 'crit', 'pulse']
    g.enemies = []
    g.queue = []
    g.player.z = 15
  })
  await page.waitForFunction(() => window.inspectGame().game.onBreak)
  await input('arsenal').tap()
  await snap('mobileShop')
  await page.locator('.weapon[data-index="2"]').tap()
  await act('equip')
  await snap('mobileSell')
  assert.equal(await page.evaluate(() => window.inspectGame().game.slot), 2)
  await act('back')
  await input('ready').tap()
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
