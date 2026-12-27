import assert from 'node:assert/strict'
export async function crashes(page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    const c = window.inspectGame().career
    c.credits = 770
    c.buy('f40')
    c.upgrade('f40', 0)
  })
  await page.locator('[data-action=world]').click()
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  await page.keyboard.press('e')
  await page.waitForFunction(() => !!window.inspectGame().game.vehicle)
  await page.evaluate(async () => {
    window.originalFrame = window.requestAnimationFrame
    await new Promise((resolve) => {
      window.requestAnimationFrame(resolve)
      window.requestAnimationFrame = () => 0
    })
  })
  for (const name of ['corner', 'side', 'glass', 'head']) {
    await page.evaluate((name) => {
      const { game: g, hud, view, prefs } = window.inspectGame()
      const car = g.vehicle,
        b = g.cars.find((q) => q.kind === 'cab')
      g.enemies = []
      g.events = []
      view.reset()
      hud.reset(false)
      car.park()
      b.park()
      car.damage.reset()
      b.damage.reset()
      prefs.motion = name !== 'side'
      g.cockpit = name === 'glass'
      Object.assign(car, { occupied: true, x: -118, z: 10.05, yaw: Math.PI / 2, speed: 42 })
      Object.assign(b, { x: -123.1, z: 10.05 + (name === 'corner' ? 1.16 : 0), yaw: -Math.PI / 2, speed: -0 })
      if (name === 'side') Object.assign(b, { z: 10.05 + 2.47, yaw: 0, x: -122 })
      if (name === 'head') b.speed = 18
      Object.assign(g.player, { x: car.x, z: car.z, yaw: car.yaw, pitch: 0, shake: 0 })
    }, name)
    let step = 0
    for (const i of name === 'side' ? [2, 5, 10, 18, 30, 48, 64] : [2, 5, 10, 18, 30, 48]) {
      const state = await page.evaluate((count) => {
        const { game: g, view } = window.inspectGame()
        const c = g.vehicle,
          b = g.cars.find((q) => q.kind === 'cab')
        for (let i = 0; i < count; i++) window.frame(1 / 30)
        return {
          speed: c.speed,
          x: c.x,
          z: c.z,
          cab: [b.x, b.z, b.yaw],
          wear: c.damage.wear,
          other: b.damage.wear,
          spin: c.damage.spin,
          air: b.air,
          pieces: view.fx.debris.length,
          clouds: view.fx.smoke.length,
          ok: g.canTow,
        }
      }, i - step)
      step = i
      if (i === 5) {
        console.log(name, state)
        assert.ok(state.wear > 0 && state.other > 0)
        assert.ok(state.pieces > 10 && state.clouds > 1)
        if (name === 'corner') assert.ok(Math.abs(state.spin) > 0.5)
      }
      if (name === 'side' && i === 18) assert.ok(state.air > 2)
      if (name === 'side' && i === 64) assert.equal(state.air, 0)
      assert.ok(Number.isFinite(state.x + state.z + state.speed))
      await page.screenshot({ path: '.test/crash-' + name + i + '.jpg', quality: 96 })
    }
  }
  await page.evaluate(() => {
    window.requestAnimationFrame = window.originalFrame
    requestAnimationFrame(() => window.frame(0))
  })
  await page.keyboard.press('g')
  await page.evaluate(() => {
    const { club, view } = window.inspectGame()
    club.draw(view.renderer, 0, false)
  })
  assert.match(await page.locator('.club-tag').innerText(), /body 43%/i)
  await page.screenshot({ path: '.test/crash-recover.jpg', quality: 94 })
  await page.locator('[data-action=club-tow]').click()
  const repaired = await page.evaluate(() => {
    window.frame(1 / 30)
    const { game: g } = window.inspectGame()
    return [g.atGarage, g.vehicle.damage.condition, g.vehicle.kind, g.shop.credits, g.vehicle.tune.engine]
  })
  console.log('Recovered', repaired)
  assert.deepEqual(repaired, [true, 100, 'f40', 80, 1])
  await page.screenshot({ path: '.test/crash-repaired.jpg', quality: 94 })
}
