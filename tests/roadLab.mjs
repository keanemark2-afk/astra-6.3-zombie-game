import assert from 'node:assert/strict'
export async function roadLab(page, mobile) {
  const button = (name, i) =>
    page.locator('[data-action="' + name + '"]' + (i === undefined ? '' : '[data-index="' + i + '"]')).first()
  const click = (name, i) =>
    mobile ? button(name, i).tap({ timeout: 5000 }) : button(name, i).click({ timeout: 5000 })
  const snap = async (name) => {
    await page.waitForTimeout(230)
    await page.screenshot({ path: '.test/lab-' + (mobile ? 'm-' : '') + name + '.jpg', quality: 94 })
  }
  if (mobile) await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => document.fonts.ready)
  await snap('home')
  await click('track')
  await snap('menu')
  await click('club-bench', 1)
  await click('club-adjust', 1)
  await snap('tune')
  await click('club-bench', 2)
  await click('club-power')
  await snap('mount')
  await click('club-bench', 3)
  await click('club-run', 0)
  await snap('grid')
  const step = async (n) =>
    page.evaluate((n) => {
      const g = window.inspectGame().game
      for (let i = 0; i < n; i++) g.tick(1 / 90, { forward: 1, strafe: 0, boost: i > 240 })
    }, n)
  await step(492)
  await snap('drag')
  await step(1800)
  await snap('finish')
  assert(await page.evaluate(() => window.inspectGame().game.strip.finish > 0))
  await page.keyboard.press('g')
  await click('club-course', 2)
  await click('club-run', 2)
  await step(1300)
  await snap('highway')
  await page.keyboard.press('v')
  await snap('cabin')
  await page.keyboard.press('r')
  await page.waitForFunction(() => window.inspectGame().game.strip.elapsed === 0)
  await page.keyboard.press('g')
  await click('club-workshop')
  await click('club-drive')
  await page.waitForFunction(() => window.inspectGame().game?.vehicle?.personal)
  await snap('armed')
  if (mobile) await page.locator('#touch .fire').tap()
  else await page.keyboard.press('f')
  await page.waitForFunction(() => window.inspectGame().game.vehicle.turret.heat > 0, null, { timeout: 4500 })
  await page.keyboard.press('g')
  await click('club-track')
  await click('club-run', 0)
  await page.keyboard.press('g')
  await click('club-workshop')
  await click('club-return')
  assert(await page.evaluate(() => !!window.inspectGame().game.world))
  await page.reload()
  await click('track')
  const saved = await page.evaluate(() => {
    const c = window.inspectGame().career
    return [c.tune('car').mount, c.tune('car').final, c.personalBest('car', 0), c.personalBest('car', 2)]
  })
  if (await page.evaluate(() => window.inspectGame().career.saved)) {
    assert.equal(saved[0], 1)
    assert.equal(saved[1], 11)
    assert(saved[2] > 0 && saved[3] > 0)
  }
}
export async function brawl(page, mobile) {
  const snap = async (name) => {
    await page.waitForTimeout(160)
    await page.screenshot({ path: '.test/lab-' + (mobile ? 'm-' : '') + name + '.jpg', quality: 94 })
  }
  if (mobile) await page.setViewportSize({ width: 844, height: 390 })
  if (mobile) await page.locator('[data-action=world]').tap()
  else await page.locator('[data-action=world]').click()
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  const press = (action, key) =>
    mobile
      ? page.locator('#touch [data-input=' + action + ']').tap({ timeout: 3500 })
      : page.keyboard.press(key)
  await press('camera', 't')
  assert(await page.evaluate(() => window.inspectGame().game.thirdPerson))
  await snap('third')
  await press('fists', 'u')
  await snap('guard')
  assert(await page.evaluate(() => window.inspectGame().game.unarmed))
  await press('fire', 'x')
  await press('zoom', 'k')
  await page.evaluate(async () => {
    await new Promise((r) => {
      requestAnimationFrame(r)
      window.requestAnimationFrame = () => 0
    })
    const g = window.inspectGame().game
    g.enemies = []
    for (const x of [-1.6, 0, 1.5]) {
      const p = g.player
      g.spawn('drifter', { x: p.x + x, z: p.z - 2.9 })
    }
  })
  for (const [move, third] of [
    ['jab', true],
    ['roundhouse', true],
    ['jab', false],
    ['kick', false],
  ]) {
    await page.evaluate(
      ([move, third]) => {
        const g = window.inspectGame().game
        g.brawl.move = move
        g.brawl.phase = 0.42
        g.thirdPerson = third
        window.frame(0)
      },
      [move, third],
    )
    await snap(move + '-' + third)
  }
  const camera = await page.evaluate(() => {
    const { game: g, view } = window.inspectGame()
    g.thirdPerson = true
    const p = g.player
    p.yaw = p.pitch = 0
    g.brawl.reset()
    window.frame(0)
    const target = g.focusPoint()
    const aim = view.cam.position.clone().set(target.x, target.y, target.z).project(view.cam)
    const open = view.cam.position.distanceTo(g.eye)
    // Find a solid wall behind the player and stand just in front of it.
    const back = { x: 0, y: 0, z: 1 }
    const hit = g.arena.trace(g.eye, back, 50)
    if (hit.axis === -1) throw new Error('Expected solid scenery behind spawn')
    p.z += hit.t - 0.39
    window.frame(0)
    return { open, near: view.cam.position.distanceTo(g.eye), error: Math.hypot(aim.x, aim.y) }
  })
  assert.ok(camera.open > 1.5 && camera.near < 1 && camera.error < 0.001, JSON.stringify(camera))
}
