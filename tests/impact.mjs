import assert from 'node:assert/strict'
export async function impact(page) {
  await page.locator('[data-action=world]').click()
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  await page.keyboard.press('e')
  await page.waitForFunction(() => !!window.inspectGame().game.vehicle)
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((resolve) => {
      window.requestAnimationFrame(resolve)
      window.requestAnimationFrame = () => 0
    })
  })
  for (const [n, gore, cockpit] of [
    ['hit', true, false],
    ['dry', false, false],
    ['hood', true, true],
  ]) {
    const before = await page.evaluate(
      ([gore, cockpit]) => {
        const { game: g, view, hud, prefs } = window.inspectGame()
        prefs.gore = gore
        g.cockpit = cockpit
        g.enemies = []
        g.events = []
        g.world.income = undefined
        g.chain = 0
        view.reset()
        hud.reset(false)
        g.vehicle.park()
        g.vehicle.occupied = true
        g.vehicle.blood = 0
        Object.assign(g.vehicle, { x: -148, z: 10.05, yaw: Math.PI / 2, speed: 21 })
        Object.assign(g.player, { x: -148, z: 10.05, yaw: Math.PI / 2, pitch: 0 })
        g.spawn('drifter', { x: -150.95, z: 9.84 })
        g.spawn('sprinter', { x: -151.15, z: 10.96 })
        return g.shop.credits
      },
      [gore, cockpit],
    )
    for (const i of [1, 3, 7, 11, 19, 31]) {
      const result = await page.evaluate((i) => {
        const { game: g, view, hud } = window.inspectGame()
        const frame = window.frame
        const prev = [0, 1, 3, 7, 11, 19][[1, 3, 7, 11, 19, 31].indexOf(i)]
        for (let j = prev; j < i; j++) frame(1 / 30)
        return {
          balance: g.shop.credits,
          tracked: g.enemies.filter((e) => e.tumble).length,
          tracks: view.fx.tracks.length,
          marks: view.fx.stains.count,
          spray: !!hud.spray,
          speed: g.vehicle.speed,
        }
      }, i)
      if (i === 7) {
        console.log('Vehicle impact', n, result)
        assert.ok(result.balance >= before + 36 && result.tracked === 2)
        assert.equal(result.spray, gore)
        assert.equal(result.marks > 0, gore)
        assert.equal(result.tracks > 0, gore)
      }
      await page.screenshot({ path: '.test/club-' + n + i + '.jpg', quality: 95 })
    }
  }
}
