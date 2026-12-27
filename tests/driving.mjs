import assert from 'node:assert/strict'

export async function driving(page) {
  page.setDefaultTimeout(30000)
  const press = (key) => page.keyboard.press(key)
  const snap = async (name) => {
    await page.waitForTimeout(350)
    await page.screenshot({ path: '.test/' + name + '.jpg', quality: 94 })
  }
  const wait = (fn) => page.waitForFunction(fn)
  for (const name of ['sunset', 'midnight']) {
    if (name === 'midnight') await page.locator('[data-action=map]').click()
    await page.locator('[data-action=start]').click()
    await wait(() => window.inspectGame().game.time > 0.1)
    await page.evaluate(() => {
      const g = window.inspectGame().game
      g.queue = ['drifter']
      g.nextSpawn = 400
      g.enemies = []
    })
    await snap(name + '-entry')
    await press('e')
    await wait(() => !!window.inspectGame().game.vehicle)
    await snap(name + '-coupe')
    await page.keyboard.down('w')
    await wait(() => window.inspectGame().game.player.x < -42)
    await page.keyboard.up('w')
    await page.keyboard.down('Space')
    await wait(() => Math.abs(window.inspectGame().game.vehicle.speed) < 0.04)
    await page.keyboard.up('Space')
    await snap(name + '-circuit')
    await page.keyboard.down('z')
    await wait(() => window.inspectGame().game.rearView)
    await page.keyboard.down('s')
    await wait(() => window.inspectGame().game.vehicle.gear === -1)
    await snap(name + '-reverse')
    await page.keyboard.up('z')
    await wait(() => !window.inspectGame().game.rearView)
    await page.keyboard.up('s')
    await page.keyboard.down('Space')
    await wait(() => Math.abs(window.inspectGame().game.vehicle.speed) < 0.04)
    await page.keyboard.up('Space')
    await page.evaluate(() => {
      const g = window.inspectGame().game
      Object.assign(g.vehicle, { x: -49, z: 4, yaw: Math.PI })
      g.player.yaw = Math.PI
      g.spawn('drifter', { x: -49, z: 28 })
      g.spawn('drifter', { x: -46.4, z: 33 })
      g.spawn('drifter', { x: -52, z: 35 })
    })
    await page.keyboard.down('w')
    await wait(() => window.inspectGame().game.player.z >= 12)
    await page.screenshot({ path: '.test/' + name + '-gate.jpg', quality: 94 })
    await wait(() => window.inspectGame().game.gates.size === 1)
    assert.ok(await page.evaluate(() => window.inspectGame().game.kills >= 1))
    await page.evaluate(() => {
      window.inspectGame().game.enemies = []
    })
    await page.keyboard.down('d')
    await wait(() => window.inspectGame().game.vehicle.steer > 0.66)
    await page.keyboard.up('d')
    await page.keyboard.up('w')
    await press('e')
    await wait(() => !window.inspectGame().game.vehicle)
    await press('c')
    await wait(() => window.inspectGame().game.melee?.kind === 'bat' && !window.inspectGame().game.swapLeft)
    await snap(name + '-bat')
    await page.mouse.down()
    await wait(() => !!window.inspectGame().game.swing)
    await page.mouse.up()
    await wait(() => !window.inspectGame().game.swing)
    await press('c')
    await wait(() => window.inspectGame().game.melee?.kind === 'axe' && !window.inspectGame().game.swapLeft)
    const kills = await page.evaluate(() => {
      const g = window.inspectGame().game,
        p = g.player
      g.spawn('drifter', { x: p.x - 2.35 * Math.sin(p.yaw), z: p.z - 2.35 * Math.cos(p.yaw) })
      return g.kills
    })
    await snap(name + '-axe')
    await page.mouse.click(720, 405, { button: 'right' })
    await wait(() => window.inspectGame().game.swing && window.inspectGame().game.heavy)
    await wait(() => !window.inspectGame().game.swing)
    assert.equal(await page.evaluate(() => window.inspectGame().game.kills), kills + 1)
    await press('q')
    assert.equal(await page.evaluate(() => !!window.inspectGame().game.melee), false)
    await press('Tab')
    await page.waitForSelector('.route-map')
    await snap(name + '-circuit-map')
    await page.locator('.weapon[aria-label="Fire Axe"]').click()
    await page.locator('[data-action=equip]').click()
    await wait(() => window.inspectGame().game.melee?.kind === 'axe')
    await press('p')
    await page.locator('[data-action=home]').click()
    console.log(
      name,
      'driving, reversing, steering, braking, ramming, gates, parking, melee kills and inventory passed',
    )
  }
}
