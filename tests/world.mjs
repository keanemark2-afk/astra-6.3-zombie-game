import assert from 'node:assert/strict'
export async function world(page) {
  page.setDefaultTimeout(30000)
  const snap = async (name) => {
    await page.waitForTimeout(200)
    await page.screenshot({ path: '.test/world-' + name + '.jpg', quality: 94 })
  }
  const act = (id) => page.locator('[data-action="' + id + '"]').click()
  const key = (id) => page.keyboard.press(id)
  const wait = (fn) => page.waitForFunction(fn)
  await page.evaluate(() => document.fonts.ready)
  await snap('menu')
  await act('world')
  await wait(() => window.inspectGame().game.time > 0)
  const townsReady = () =>
    page.evaluate(
      () => [...window.inspectGame().view.stages.values()].filter((s) => s.environment.ground.loaded).length,
    )
  assert.equal(await townsReady(), 2)
  await snap('start')
  await key('Tab')
  await wait(() => window.inspectGame().mode === 'arsenal')
  assert.equal(await page.locator('.map-stop').count(), 6)
  assert.equal(await page.evaluate(() => window.inspectGame().view.arms.models.size), 1)
  assert.deepEqual(
    await page.locator('.weapon img').evaluateAll(async (images) => {
      await Promise.all(images.map((icon) => icon.decode()))
      return images.map((icon) => icon.naturalWidth)
    }),
    [520, 520, 520],
  )
  await snap('atlas')
  await page.locator('.map-stop').first().click()
  await wait(() => window.inspectGame().game.world.pin === 0)
  await key('e')
  await wait(() => !!window.inspectGame().game.vehicle)
  // Fast-forward between landmarks with the same fixed ticks as ordinary driving.
  const drive = async (d, name) => {
    const state = await page.evaluate((d) => {
      const { game: g } = window.inspectGame()
      for (let i = 0; i < 8500 && g.world.distance(g.player) < d; i++) {
        g.tick(1 / 90, { forward: 1, strafe: window.roadInput(g.vehicle, window.previewTools), boost: true })
        g.events.length = 0
      }
      return [g.layout.theme, g.world.distance(g.player), g.vehicle.kind]
    }, d)
    console.log(name, state)
    assert.ok(state[1] >= d)
    await snap(name)
  }
  await drive(31, 'out')
  await drive(135, 'first')
  await drive(621, 'fields')
  await drive(761, 'station')
  await drive(1423, 'mouth')
  await drive(1510, 'pass')
  await drive(1593, 'crossed')
  await drive(2300, 'night')
  await drive(3000, 'return')
  await drive(3072, 'arrival')
  assert.equal(await page.evaluate(() => window.inspectGame().game.layout.theme), 'cinema')
  assert.equal(await townsReady(), 2)
  await page.evaluate(() => {
    const { game: g } = window.inspectGame()
    for (let i = 0; i < 450 && g.player.x < -22; i++) {
      g.tick(1 / 90, { forward: 1, strafe: 0 })
      g.events.length = 0
    }
  })
  assert.ok(await page.evaluate(() => window.inspectGame().game.player.x >= -22))
  await snap('courtyard')
  await key('e')
  await wait(() => !window.inspectGame().game.vehicle)
  await page.evaluate(() => {
    const { game: g } = window.inspectGame()
    g.enemies = []
    g.world.pin = undefined
  })
  for (let i = 0; i < 3; i++) {
    await page.evaluate((i) => {
      const { game: g } = window.inspectGame(),
        s = g.world.here.plan.sites[i]
      Object.assign(g.player, { x: s.x, z: s.z - s.side * 33, pitch: 0.065, yaw: s.side === 1 ? Math.PI : 0 })
      g.enemies = []
    }, i)
    await snap('stop' + i)
    await page.evaluate((i) => {
      const { game: g } = window.inspectGame(),
        s = g.world.here.plan.sites[i]
      Object.assign(g.player, {
        x: s.x + 2.6,
        z: s.z + s.side * 3.5,
        pitch: -0.16,
        yaw: s.side === 1 ? -2.52 : -0.62,
      })
      g.enemies = []
    }, i)
    await snap('case' + i)
    await key('e')
    await page.waitForFunction((i) => window.inspectGame().game.world.looted.size === i + 1, i)
    await page.waitForTimeout(330)
    await snap('gun' + i)
    await page.evaluate((i) => {
      const { game: g } = window.inspectGame(),
        s = g.world.here.plan.sites[i]
      const car = g.cars.find((car) => car.kind === s.make && Math.abs(car.x - s.x) < 10)
      Object.assign(g.player, car.point(car.w + 0.55, 0), { yaw: car.yaw, pitch: 0 })
    }, i)
    await key('e')
    await wait(() => !!window.inspectGame().game.vehicle)
    await snap('vehicle' + i)
    await key('e')
    await wait(() => !window.inspectGame().game.vehicle)
  }
  await key('Tab')
  await snap('atlas2')
  await key('Escape')
  await key('p')
  await act('home')
  await act('start')
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  assert.ok(await page.evaluate(() => !window.inspectGame().game.world))
  await snap('survival')
}
