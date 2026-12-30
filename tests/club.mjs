import assert from 'node:assert/strict'
export async function club(page, visual = false) {
  const snap = async (n) => {
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
    await page.screenshot({ path: '.test/club-' + n + '.jpg', quality: 95 })
  }
  const button = (name, i) =>
    page.locator('[data-action="' + name + '"]' + (i == null ? '' : '[data-index="' + i + '"]'))
  const pick = async (name, i) => button(name, i).first().click({ timeout: 7000 })
  await page.evaluate(() => document.fonts.ready)
  await snap('home')
  await pick('dealer')
  await snap('dealer')
  assert(await button('club-buy').isDisabled())
  if (visual) {
    const total = await button('club-pick').count()
    assert.equal(total, 17)
    for (let i = 0; i < total; i++) {
      await pick('club-pick', i)
      await snap('car' + i)
      for (const [name, yaw] of [
        ['nose', 0.21],
        ['tail', 2.76],
      ]) {
        await page.evaluate((yaw) => {
          const s = window.inspectGame().club.stage
          s.yaw = yaw
          s.still = 10
          s.lift = 0.14
        }, yaw)
        await snap(name + i)
      }
    }
    await page.evaluate(() => window.inspectGame().club.stage.orbit(-45, 0))
    await snap('rear')
    await page.evaluate(() => window.inspectGame().club.stage.orbit(-300, 0))
    for (const [width, height] of [
      [1440, 810],
      [1024, 640],
      [390, 844],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height })
      for (const i of [0, 1, 2]) {
        await pick('club-tab', i)
        await snap(width + '-' + i)
      }
    }
    assert.equal(
      await page.evaluate(() => window.inspectGame().view.renderer.getContext().isContextLost()),
      false,
    )
    return
  }
  const key = (k) => page.keyboard.press(k)
  const info = () =>
    page.evaluate(() => {
      const { career: c, game: g, mode, club } = window.inspectGame()
      return {
        credits: c.credits,
        garage: c.owned,
        active: c.active,
        jobs: c.jobs,
        mode,
        id: club.id,
        x: g?.player.x,
        car: g?.vehicle?.kind,
        tune: g?.vehicle?.tune,
        job: g?.world?.job?.kind,
        result: g?.world?.result,
        bay: g?.atGarage,
        speed: g?.vehicle?.speed,
      }
    })
  assert.equal((await info()).credits, 100)
  await pick('club-tab', 2)
  await pick('club-start')
  await page.waitForFunction(() => !!window.inspectGame().game?.world?.job)
  await snap('grid')
  const drive = async (target = -1) =>
    page.evaluate((d) => {
      const { game: g } = window.inspectGame()
      for (let i = 0; i < 3200 && g.world.job && (d < 0 || g.world.job.meters < d); i++) {
        g.tick(1 / 90, { forward: 1, strafe: window.roadInput(g.vehicle, window.previewTools), boost: true })
        g.events.length = 0
      }
    }, target)
  await drive(115)
  await snap('gates')
  await drive(300)
  await snap('traffic')
  await drive(587)
  await snap('finish')
  await drive()
  await snap('prize')
  let state = await info()
  console.log('Sprint result', state)
  assert.equal(state.jobs, 1)
  assert.equal(state.result.title, '1st place')
  assert.ok(state.credits >= 305)
  await key('g')
  await pick('club-tab', 1)
  await page.getByRole('button', { name: 'Nissan GT-R Nismo', exact: true }).click()
  await pick('club-paint', 5)
  await pick('club-buy')
  const cost = state.credits - 245
  assert.equal((await info()).credits, cost)
  await pick('club-kit', 3)
  await pick('club-setup', 3)
  assert.equal(await button('club-setup', 3).getAttribute('aria-pressed'), 'true')
  await snap('owned')
  assert.equal((await info()).credits, cost - 45)
  await page.reload()
  await page.waitForFunction(() => !!window.inspectGame)
  state = await info()
  assert.equal(state.credits, cost - 45)
  assert.deepEqual(state.garage, ['car', 'gtr'])
  await pick('world')
  await page.waitForFunction(() => window.inspectGame().game.time > 0)
  await snap('start')
  await key('e')
  await page.waitForFunction(() => !!window.inspectGame().game?.vehicle)
  state = await info()
  console.log('Reloaded', state)
  assert.equal(state.tune.paint, 5)
  assert.equal(state.tune.armor, 1)
  assert.equal(state.tune.setup, 3)
  await snap('combat')
  await key('g')
  await pick('club-setup', 0)
  assert.equal((await info()).tune.setup, 0)
  await pick('club-pick', 0)
  await pick('club-route')
  const park = async (target) =>
    page.evaluate((x) => {
      const { game: g } = window.inspectGame()
      for (let i = 0; i < 800 && g.player.x > x; i++)
        g.tick(1 / 90, { forward: g.vehicle.speed < 10 ? 1 : 0, strafe: 0, brake: g.player.x < -64 })
    }, target)
  await park(-30)
  await snap('approach')
  await park(-77)
  await snap('parked')
  state = await info()
  console.log('Dock', state)
  assert.equal(state.bay, true)
  assert.equal(state.speed, 0)
  await key('g')
  await snap('garage')
  assert.equal((await info()).id, 'car')
  await pick('club-park')
  await page.waitForFunction(() => !window.inspectGame().game.vehicle)
  await snap('foot')
  await key('g')
  await pick('club-drive')
  assert.equal((await info()).car, 'car')
  await snap('exit')
  await key('j')
  await pick('club-pick', 3)
  await pick('club-start')
  assert.equal((await info()).job, 'delivery')
  await page.evaluate(() => {
    const { game: g } = window.inspectGame(),
      q = g.world.job.target
    for (const ob of [g.vehicle, g.player])
      Object.assign(ob, { x: q.x, z: q.z + Math.sign(q.z - 10) * -23, yaw: q.z > 10 ? Math.PI : 0 })
  })
  await snap('delivery')
  await key('j')
  await pick('club-cancel')
  assert.equal((await info()).job, undefined)
  await pick('club-pick', 4)
  await pick('club-start')
  assert.equal((await info()).job, 'hunt')
  await snap('hunt')
}

export async function clubTouch(page) {
  await page.setViewportSize({ width: 390, height: 844 })
  const act = async (a, k) =>
    page
      .locator('[data-action="' + a + '"]' + (k === undefined ? '' : '[data-index="' + k + '"]'))
      .first()
      .tap({ timeout: 7500 })
  const ctrl = (k) => page.locator('#touch .' + k).tap({ timeout: 6000 })
  const snap = async (n) => {
    await page.waitForTimeout(175)
    await page.screenshot({ path: '.test/phone-' + n + '.jpg', quality: 94 })
  }
  await page.evaluate(() => document.fonts.ready)
  await snap('home')
  await act('dealer')
  await snap('shop')
  await act('club-tab', 0)
  await act('club-kit', 2)
  await act('club-paint', 4)
  await snap('tune')
  await act('club-drive')
  await page.waitForFunction(() => window.inspectGame().game?.vehicle)
  await snap('drive')
  await ctrl('arsenal')
  await snap('atlas')
  await act('garage-pin')
  assert.ok(await page.evaluate(() => window.inspectGame().game.world.garagePin))
  await ctrl('club-open')
  await snap('bay')
  await act('club-tab', 2)
  await act('club-pick', 1)
  await snap('jobs')
  await act('club-start')
  await page.waitForFunction(() => window.inspectGame().game.world?.job?.index === 1)
  await snap('slalom')
  await page.setViewportSize({ width: 844, height: 390 })
  await snap('landscape')
  assert.ok(await page.locator('#touch .reload').isHidden())
  await ctrl('club-open')
  await act('club-tab', 2)
  await act('club-cancel')
  await act('club-tab', 0)
  await snap('garage')
  await act('club-tow')
  await page.waitForFunction(() => window.inspectGame().game.atGarage)
  await snap('towed')
  await ctrl('club-open')
  await act('club-park')
  await snap('foot')
  const result = await page.evaluate(() => {
    const { game: g, career } = window.inspectGame()
    return [g.atGarage, !!g.vehicle, career.credits, career.tune('car').nitro]
  })
  assert.deepEqual(result, [true, false, 40, 1])
  await ctrl('pause')
  await act('home')
  await snap('wide')
}

export async function fleet(page) {
  await page.setViewportSize({ width: 1100, height: 620 })
  await page.evaluate(async () => {
    await document.fonts.ready
    window.inspectGame().career.credits = 50000
  })
  await page.locator('[data-action=world]').click()
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  await page.keyboard.press('e')
  await page.waitForFunction(() => !!window.inspectGame().game.vehicle)
  await page.evaluate(async () => {
    await new Promise((resolve) => {
      requestAnimationFrame(resolve)
      window.requestAnimationFrame = () => 0
    })
    const { game: g, career } = window.inspectGame()
    for (const car of g.cars) career.claim(car.kind)
    if (!g.tow()) throw new Error('Tow failed')
    window.frame(0)
  })
  await page.keyboard.press('g')
  await page.evaluate(() => {
    const { club, career } = window.inspectGame()
    club.change('club-tab', 1)
    for (const id of club.list) career.buy(id)
    club.change('club-tab', 0)
    if (career.owned.length !== 24) throw new Error('Missing fleet models')
  })
  const captures = []
  for (let pass = 0; pass < 3; pass++) {
    for (let index = 0; index < 24; index++) {
      const data = await page.evaluate(
        ({ index, pass }) => {
          const { club, game: g, career, view } = window.inspectGame()
          const id = career.owned[index]
          if (!g.driveFromGarage(id)) throw new Error('Cannot swap to ' + id)
          club.change('club-pick', index)
          if (!pass) club.change('club-kit', 3)
          const paint = pass === 0 ? 0 : pass === 1 ? 4 : 6
          club.change('club-paint', paint)
          if (g.vehicle.kind !== id || g.vehicle.tune.paint !== paint || g.vehicle.tune.armor !== 1)
            throw new Error('Missing paint or ram kit on ' + id)
          window.frame(0)
          club.draw(view.renderer, 0, false)
          const mesh = club.stage.selected.group
          return [id, mesh.visible, g.cars.filter((car) => car.occupied).length]
        },
        { index, pass },
      )
      assert.equal(data[1], true)
      assert.equal(data[2], 1)
      if (index <= 6 && pass < 2)
        await page.screenshot({ path: '.test/fleet-' + data[0] + pass + '.jpg', quality: 94 })
    }
    const memory = await page.evaluate(() => {
      const { club, view } = window.inspectGame()
      return {
        ...view.renderer.info.memory,
        programs: view.renderer.info.programs.length,
        models: club.stage.cache.size,
      }
    })
    captures.push(memory)
  }
  console.log('72 swaps, repairs and resprays', captures)
  assert.equal(captures.at(-1).models, 24)
  assert.deepEqual(captures[2], captures[1])
}
