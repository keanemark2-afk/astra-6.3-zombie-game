import assert from 'node:assert/strict'
export async function deathRace(page, mobile) {
  const click = async (name, i) => {
    const locator = page
      .locator('[data-action="' + name + '"]' + (i === undefined ? '' : '[data-index="' + i + '"]'))
      .first()
    if (mobile) await locator.tap({ timeout: 4000 })
    else await locator.click({ timeout: 4000 })
  }
  const press = async (key, id) =>
    mobile ? page.locator('#touch .' + id).tap({ timeout: 3500 }) : page.keyboard.press(key)
  const snap = async (name) => {
    await page.waitForTimeout(200)
    await page.screenshot({ path: '.test/lab-' + (mobile ? 'm-' : '') + 'death-' + name + '.jpg', quality: 94 })
  }
  const step = async (n, fire = false) =>
    page.evaluate(
      ({ n, fire }) => {
        const { game: g } = window.inspectGame()
        for (let i = 0; i < n; i++) g.tick(1 / 90, { forward: 1, strafe: 0, fire, boost: fire })
      },
      { n, fire },
    )
  const mount = () => page.evaluate(() => window.inspectGame().game.vehicle.tune.mount)
  if (mobile) await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => document.fonts.ready)
  await snap('home')
  await click('death')
  await snap('track')
  await click('club-run', 3)
  await snap('start')
  await press('q', 'switch')
  assert.equal(await mount(), 2)
  await step(460)
  await snap('attack')
  await step(1900)
  await snap('loss')
  assert.equal(await page.evaluate(() => window.inspectGame().game.strip.death.result), 'wrecked')
  await press('r', 'reload')
  await page.waitForFunction(() => window.inspectGame().game.strip.elapsed === 0)
  if (mobile) await page.setViewportSize({ width: 844, height: 390 })
  await step(447, true)
  await snap('action')
  await step(6500, true)
  await snap('win')
  assert.equal(await page.evaluate(() => window.inspectGame().game.strip.death.result), 'victory')
  await press('g', 'club-open')
  assert.equal(await page.evaluate(() => window.inspectGame().career.tune('car').mount), 0)
  await click('club-bench', 2)
  for (let i = 0; i < 3; i++) {
    await click('club-gun', i)
    await click('club-power')
  }
  await click('club-gun', 0)
  await click('club-mount')
  await snap('fitted')
  await click('club-gun', 1)
  await click('club-detach')
  assert.equal(await page.evaluate(() => window.inspectGame().career.tune('car').fitted), 5)
  await click('club-mount')
  await click('club-workshop')
  await click('club-drive')
  await page.waitForFunction(() => window.inspectGame().game?.vehicle)
  assert.equal(await mount(), 2)
  await press('q', 'switch')
  assert.equal(await mount(), 3)
  await snap('world')
  if (!mobile) {
    await page.keyboard.press('1')
    assert.equal(await mount(), 1)
    await page.mouse.wheel(0, 160)
    await page.waitForFunction(() => window.inspectGame().game.vehicle.tune.mount === 2)
  }
  await page.reload()
  const save = await page.evaluate(() => {
    const c = window.inspectGame().career
    return { t: c.tune('car'), best: c.personalBest('car', 5), wallet: c.credits }
  })
  assert.equal(save.t.fitted, 7)
  assert.equal(save.t.mount, mobile ? 3 : 2)
  assert(save.best > 0 && save.wallet === 180)
}
