import assert from 'node:assert/strict'

export async function west(page) {
  const tap = (action) =>
    page
      .locator('[data-action=' + action + ']')
      .first()
      .click()
  const snap = (name) => page.screenshot({ path: '.test/' + name + '.jpg', quality: 95 })
  await page.evaluate(() => document.fonts.ready)
  for (const [i, place] of ['diner', 'arcade'].entries()) {
    if (i) await tap('map')
    await tap('start')
    await page.waitForFunction(() => window.inspectGame().game.time > 0)
    await page.evaluate(
      (slot) => {
        const { game: g, hud } = window.inspectGame()
        hud.reset(false)
        Object.assign(g.player, { x: -18.5, z: -0.9, yaw: Math.PI / 2, pitch: 0.085 })
        g.shop.credits = slot === 24 ? 220 : 490
        g.shop.buy(slot)
        g.equip(slot)
      },
      i ? 27 : 24,
    )
    await page.waitForFunction(() => !window.inspectGame().game.swapLeft)
    await snap(place)
    await page.keyboard.down('w')
    await page.waitForFunction(() => window.inspectGame().game.player.x < -26.4)
    await page.keyboard.up('w')
    await page.evaluate(() => {
      const p = window.inspectGame().game.player
      Object.assign(p, { pitch: -0.17, yaw: Math.PI / 2 + 0.24 })
    })
    await page.waitForTimeout(200)
    await snap(place + '-inside')
    await page.evaluate(() => (window.inspectGame().game.player.yaw = Math.PI / 2))
    await page.keyboard.down('w')
    await page.waitForFunction(() => window.inspectGame().game.player.x < -30.65)
    await page.keyboard.up('w')
    await page.evaluate(() => {
      const p = window.inspectGame().game.player
      Object.assign(p, { yaw: 0.68, pitch: -0.1 })
    })
    await page.waitForFunction(() => window.inspectGame().game.vaultTime > 1.2)
    await snap(place + '-hold')
    await page.waitForFunction(() => !window.inspectGame().game.vaultActive)
    const stats = await page.evaluate(() => {
      const { game: g } = window.inspectGame()
      return [g.earned, g.shop.credits, g.phase, g.gun.name]
    })
    assert.deepEqual(stats, [35, 135, 'fight', i ? 'Whiteout' : 'Pump Shotgun'])
    console.log(place, stats)
    await page.evaluate(() => {
      const g = window.inspectGame().game
      Object.assign(g.player, { x: 0, z: 15, vx: 0, vz: 0 })
    })
    await page.keyboard.press('e')
    const slot = i ? 27 : 24
    await page.locator('.weapon[data-index="' + slot + '"]').click()
    await page.waitForTimeout(260)
    await snap(place + '-sell')
    if (i) await tap('sell')
    else await page.keyboard.press('x')
    assert.equal(await page.locator('.wallet').innerText(), i ? '330 CR' : '195 CR')
    assert.equal(await page.evaluate(() => window.inspectGame().game.gun.name), 'Service')
    await page.keyboard.press('Escape')
    await page.keyboard.press('p')
    await tap('home')
  }
}
